import ExcelJS from 'exceljs';
import { PDFDocument, PDFFont, StandardFonts, rgb } from 'pdf-lib';
import { toPdfWinAnsiSafe } from './rangeUtils';

export interface PdfPositionedText {
  str: string;
  x: number;
  right: number;
  baselineY: number;
  fontPt: number;
  bold?: boolean;
}

export interface DetectedPdfTablePage {
  pageNumber: number;
  sheetName: string;
  rows: string[][];
  colCount: number;
  isLikelyScanned: boolean;
}

export interface SpreadsheetCellData {
  text: string;
  bold?: boolean;
  italic?: boolean;
  align?: 'left' | 'center' | 'right';
  isNumeric?: boolean;
  bgHex?: string;
  textHex?: string;
  colSpan?: number;
  coveredByMerge?: boolean;
}

export interface ParsedSpreadsheetSheet {
  name: string;
  rows: SpreadsheetCellData[][];
  colWidths: number[];
  selected: boolean;
}

export interface ExcelToPdfOptions {
  paperSize: 'A4' | 'LETTER';
  orientation: 'landscape' | 'portrait';
  marginPt: number;
  fontSizePt: number;
  repeatHeader: boolean;
  showGridlines: boolean;
  showPageNumbers: boolean;
  preserveWorkbookColors: boolean;
  autoFitWideTables: boolean;
  headerTheme: 'indigo' | 'slate' | 'light';
}

export function coerceExcelCellValue(raw: string): string | number {
  const trimmed = raw.trim();
  if (!trimmed) return '';

  const acctMatch =
    /^\(([0-9]{1,3}(?:,[0-9]{3})*(?:\.[0-9]+)?|[0-9]+(?:\.[0-9]+)?)\)$/.exec(trimmed);
  if (acctMatch) {
    const num = Number(acctMatch[1].replace(/,/g, ''));
    if (Number.isFinite(num)) return -num;
  }

  const plain = /^[-+]?(?:[0-9]{1,3}(?:,[0-9]{3})+|[0-9]+)(?:\.[0-9]+)?$/;
  if (plain.test(trimmed)) {
    const unsigned = trimmed.replace(/^[-+]/, '').replace(/,/g, '');
    if (unsigned.length > 1 && unsigned.startsWith('0') && !unsigned.startsWith('0.')) {
      return trimmed;
    }
    const num = Number(trimmed.replace(/,/g, ''));
    if (Number.isFinite(num) && Math.abs(num) < 1e15) {
      return num;
    }
  }

  return trimmed;
}

/**
 * Removes completely empty columns and trailing blank rows from a table matrix.
 */
export function pruneTableMatrix(rows: string[][]): { rows: string[][]; colCount: number } {
  if (rows.length === 0) return { rows: [], colCount: 0 };
  const maxCols = rows.reduce((m, r) => Math.max(m, r.length), 0);
  const keepColIdx: number[] = [];
  for (let c = 0; c < maxCols; c++) {
    if (rows.some((r) => (r[c] || '').trim().length > 0)) {
      keepColIdx.push(c);
    }
  }
  if (keepColIdx.length === 0) return { rows: [], colCount: 0 };
  const pruned = rows
    .map((r) => keepColIdx.map((c) => r[c] ?? ''))
    .filter((r) => r.some((cell) => cell.trim().length > 0));
  return { rows: pruned, colCount: keepColIdx.length };
}

/**
 * High-precision PDF table reconstruction using Y-baseline row grouping,
 * contiguous table-band awareness, and global X-interval column anchor clustering.
 */
export function extractStructuredRowsFromItems(
  rawItems: PdfPositionedText[],
  options?: { rowTolerancePx?: number; minColumnGapPx?: number },
): { rows: string[][]; colCount: number } {
  const items = rawItems
    .filter((it) => it.str.trim().length > 0 && Number.isFinite(it.x) && Number.isFinite(it.baselineY))
    .sort((a, b) => a.baselineY - b.baselineY || a.x - b.x);

  if (items.length === 0) return { rows: [], colCount: 0 };

  const fontSizes = items.map((i) => i.fontPt || 10).sort((a, b) => a - b);
  const medianFont = fontSizes[Math.floor(fontSizes.length / 2)] || 10;
  const rowTol = options?.rowTolerancePx ?? Math.max(3, medianFont * 0.44);
  const inlineGapTol = options?.minColumnGapPx ?? Math.max(7, medianFont * 0.9);

  interface CellSpan {
    x: number;
    right: number;
    text: string;
  }
  const lineRows: { baselineY: number; spans: CellSpan[] }[] = [];

  for (const item of items) {
    const lastRow = lineRows[lineRows.length - 1];
    if (!lastRow || Math.abs(item.baselineY - lastRow.baselineY) > rowTol) {
      lineRows.push({
        baselineY: item.baselineY,
        spans: [{ x: item.x, right: Math.max(item.x + 2, item.right), text: item.str.trim() }],
      });
    } else {
      lastRow.baselineY = lastRow.baselineY * 0.7 + item.baselineY * 0.3;
      lastRow.spans.push({
        x: item.x,
        right: Math.max(item.x + 2, item.right),
        text: item.str.trim(),
      });
    }
  }

  const mergedRows = lineRows.map((row) => {
    const sorted = [...row.spans].sort((a, b) => a.x - b.x);
    const merged: CellSpan[] = [];
    for (const sp of sorted) {
      const prev = merged[merged.length - 1];
      if (prev && sp.x - prev.right <= inlineGapTol) {
        const joiner = sp.x - prev.right > medianFont * 0.14 ? ' ' : '';
        prev.text = `${prev.text}${joiner}${sp.text}`;
        prev.right = Math.max(prev.right, sp.right);
      } else {
        merged.push({ ...sp });
      }
    }
    return merged;
  });

  const multiCellSpans = mergedRows.filter((r) => r.length >= 2).flatMap((r) => r);
  const anchorSource = multiCellSpans.length >= 2 ? multiCellSpans : mergedRows.flat();

  const intervals = anchorSource
    .map((s) => ({ start: s.x, end: s.right }))
    .sort((a, b) => a.start - b.start || a.end - b.end);

  const colBuckets: { start: number; end: number }[] = [];
  const mergePad = Math.max(2, medianFont * 0.28);

  for (const iv of intervals) {
    let matchedIdx = -1;
    let bestOverlap = -1;
    for (let c = 0; c < colBuckets.length; c++) {
      const b = colBuckets[c];
      const overlap = Math.min(b.end + mergePad, iv.end) - Math.max(b.start - mergePad, iv.start);
      if (overlap > 0 && overlap > bestOverlap) {
        bestOverlap = overlap;
        matchedIdx = c;
      }
    }
    if (matchedIdx >= 0) {
      const b = colBuckets[matchedIdx];
      b.start = Math.min(b.start, iv.start);
      b.end = Math.max(b.end, iv.end);
    } else {
      colBuckets.push({ start: iv.start, end: iv.end });
    }
  }

  colBuckets.sort((a, b) => a.start - b.start);
  const colCount = Math.max(1, colBuckets.length);

  const rawMatrix: string[][] = mergedRows.map((rowSpans) => {
    const out = new Array<string>(colCount).fill('');
    for (const sp of rowSpans) {
      let bestCol = 0;
      let bestScore = -Infinity;
      const spMid = (sp.x + sp.right) / 2;

      for (let c = 0; c < colBuckets.length; c++) {
        const b = colBuckets[c];
        const overlap = Math.min(b.end, sp.right) - Math.max(b.start, sp.x);
        const bMid = (b.start + b.end) / 2;
        const score = overlap > 0 ? 10000 + overlap : -Math.abs(spMid - bMid);
        if (score > bestScore) {
          bestScore = score;
          bestCol = c;
        }
      }

      out[bestCol] = out[bestCol] ? `${out[bestCol]} ${sp.text}` : sp.text;
    }
    return out;
  });

  return pruneTableMatrix(rawMatrix);
}

/**
 * Merges multi-page PDF tables cleanly, skipping duplicate repeated header rows on continuation pages.
 */
export function mergeExtractedPagesWithDeduplicatedHeaders(
  pages: DetectedPdfTablePage[],
  deduplicateHeaders = true,
): string[][] {
  const nonEmpty = pages.filter((p) => p.rows.length > 0);
  if (nonEmpty.length === 0) return [];
  if (nonEmpty.length === 1) return nonEmpty[0].rows;

  const firstSig = nonEmpty[0].rows[0]?.map((c) => c.trim().toLowerCase()).join('|') || '';
  const merged: string[][] = [...nonEmpty[0].rows];

  for (let i = 1; i < nonEmpty.length; i++) {
    const rows = nonEmpty[i].rows;
    const curSig = rows[0]?.map((c) => c.trim().toLowerCase()).join('|') || '';
    const startIdx = deduplicateHeaders && firstSig && curSig === firstSig ? 1 : 0;
    merged.push(...rows.slice(startIdx));
  }

  return pruneTableMatrix(merged).rows;
}

function sanitizeSheetName(raw: string, usedNames: Set<string>): string {
  const cleaned = (raw || 'Sheet')
    .replace(/[\\/?*[\]:]/g, ' ')
    .trim()
    .slice(0, 28) || 'Sheet';
  let candidate = cleaned;
  let n = 2;
  while (usedNames.has(candidate.toLowerCase())) {
    const suffix = ` (${n++})`;
    candidate = cleaned.slice(0, 31 - suffix.length) + suffix;
  }
  usedNames.add(candidate.toLowerCase());
  return candidate;
}

/**
 * Exports extracted PDF table pages into a styled multi-sheet or combined Excel (.xlsx) binary.
 */
export async function buildExcelWorkbookFromPages(
  pages: DetectedPdfTablePage[],
  options?: {
    combineIntoSingleSheet?: boolean;
    deduplicateHeaders?: boolean;
    coerceNumbers?: boolean;
  },
): Promise<Uint8Array> {
  const wb = new ExcelJS.Workbook();
  wb.creator = 'BitsFlow PDF to Excel';
  wb.created = new Date();
  const usedNames = new Set<string>();
  const coerce = options?.coerceNumbers ?? true;

  const populateSheet = (ws: ExcelJS.Worksheet, rows: string[][]) => {
    let maxCols = 1;
    for (const r of rows) maxCols = Math.max(maxCols, r.length);
    const colWidths = new Array<number>(maxCols).fill(10);

    rows.forEach((rawRow, rIdx) => {
      const values = new Array<string | number>(maxCols).fill('');
      for (let c = 0; c < maxCols; c++) {
        const text = rawRow[c] ?? '';
        const val = coerce && rIdx > 0 ? coerceExcelCellValue(text) : text;
        values[c] = val;
        colWidths[c] = Math.min(48, Math.max(colWidths[c], String(val).length + 3));
      }

      const rowLabel = String(rawRow[0] || '').toLowerCase();
      const isTotalRow =
        rIdx > 0 && /\b(total|subtotal|grand total|net balance|closing balance)\b/.test(rowLabel);

      const excelRow = ws.addRow(values);
      excelRow.eachCell((cell) => {
        if (rIdx === 0) {
          cell.font = { bold: true, color: { argb: 'FF1E293B' }, size: 11 };
          cell.fill = {
            type: 'pattern',
            pattern: 'solid',
            fgColor: { argb: 'FFEEF2FF' },
          };
        } else if (isTotalRow) {
          cell.font = { bold: true, color: { argb: 'FF111827' }, size: 10.5 };
          cell.fill = {
            type: 'pattern',
            pattern: 'solid',
            fgColor: { argb: 'FFF8FAFC' },
          };
        }
        if (rIdx > 0 && typeof cell.value === 'number') {
          cell.alignment = { horizontal: 'right', vertical: 'middle' };
        }
        cell.border = {
          top: { style: 'thin', color: { argb: 'FFE2E8F0' } },
          left: { style: 'thin', color: { argb: 'FFE2E8F0' } },
          bottom: { style: 'thin', color: { argb: 'FFE2E8F0' } },
          right: { style: 'thin', color: { argb: 'FFE2E8F0' } },
        };
      });
    });

    ws.columns = colWidths.map((w) => ({ width: w }));
    if (rows.length > 1) {
      ws.views = [{ state: 'frozen', ySplit: 1 }];
    }
  };

  if (options?.combineIntoSingleSheet) {
    const ws = wb.addWorksheet(sanitizeSheetName('Extracted Tables', usedNames));
    const merged = mergeExtractedPagesWithDeduplicatedHeaders(
      pages,
      options.deduplicateHeaders ?? true,
    );
    populateSheet(ws, merged.length > 0 ? merged : [['No selectable text tables detected']]);
  } else {
    const nonEmpty = pages.filter((p) => p.rows.length > 0);
    const list = nonEmpty.length > 0 ? nonEmpty : pages.slice(0, 1);
    for (const p of list) {
      const ws = wb.addWorksheet(sanitizeSheetName(p.sheetName || `Page ${p.pageNumber}`, usedNames));
      populateSheet(ws, p.rows.length > 0 ? p.rows : [['No selectable text detected on this page']]);
    }
  }

  const out = await wb.xlsx.writeBuffer();
  return new Uint8Array(out);
}

export function buildCsvFromPages(pages: DetectedPdfTablePage[], delimiter: ',' | '\t' = ','): string {
  const escapeCell = (v: string) => {
    if (delimiter === '\t') return v.replace(/[\t\r\n]+/g, ' ');
    if (/[",\r\n]/.test(v)) return `"${v.replace(/"/g, '""')}"`;
    return v;
  };
  const lines: string[] = [];
  for (const p of pages) {
    for (const r of p.rows) {
      lines.push(r.map(escapeCell).join(delimiter));
    }
  }
  return lines.join('\r\n');
}

export function parseCsvText(csvText: string, delimiter?: ',' | ';' | '\t'): string[][] {
  const cleaned = csvText.replace(/^\uFEFF/, '');
  const firstLine = cleaned.split(/\r?\n/, 1)[0] || '';
  const sep =
    delimiter ||
    (firstLine.split('\t').length > 2
      ? '\t'
      : firstLine.split(';').length > firstLine.split(',').length
        ? ';'
        : ',');

  const rows: string[][] = [];
  let row: string[] = [];
  let cell = '';
  let inQuotes = false;

  for (let i = 0; i < cleaned.length; i++) {
    const ch = cleaned[i];
    if (inQuotes) {
      if (ch === '"' && cleaned[i + 1] === '"') {
        cell += '"';
        i++;
      } else if (ch === '"') {
        inQuotes = false;
      } else {
        cell += ch;
      }
      continue;
    }

    if (ch === '"') {
      inQuotes = true;
    } else if (ch === sep) {
      row.push(cell);
      cell = '';
    } else if (ch === '\r' && cleaned[i + 1] === '\n') {
      row.push(cell);
      rows.push(row);
      row = [];
      cell = '';
      i++;
    } else if (ch === '\n' || ch === '\r') {
      row.push(cell);
      rows.push(row);
      row = [];
      cell = '';
    } else {
      cell += ch;
    }
  }

  if (cell.length > 0 || row.length > 0) {
    row.push(cell);
    rows.push(row);
  }
  return rows.filter((r) => r.some((c) => c.trim().length > 0));
}

function formatExcelJsCellValue(cell: ExcelJS.Cell): string {
  const v = cell.value;
  if (v === null || v === undefined) return '';
  if (v instanceof Date) {
    return v.toISOString().slice(0, 10);
  }
  if (typeof v === 'object') {
    if ('result' in v && v.result !== undefined && v.result !== null) {
      return String(v.result);
    }
    if ('richText' in v && Array.isArray(v.richText)) {
      return v.richText.map((part) => part.text).join('');
    }
    if ('text' in v && typeof v.text === 'string') {
      return v.text;
    }
    if ('hyperlink' in v && typeof v.hyperlink === 'string') {
      return v.hyperlink;
    }
  }
  return String(v);
}

function argbToHex(argb?: string): string | undefined {
  if (!argb || typeof argb !== 'string') return undefined;
  const clean = argb.replace('#', '').trim();
  if (clean.length === 8) return `#${clean.slice(2).toUpperCase()}`;
  if (clean.length === 6) return `#${clean.toUpperCase()}`;
  return undefined;
}

export async function parseSpreadsheetBuffer(
  buffer: ArrayBuffer,
  filename: string,
): Promise<ParsedSpreadsheetSheet[]> {
  const lower = filename.toLowerCase();
  if (lower.endsWith('.csv') || lower.endsWith('.tsv')) {
    const text = new TextDecoder('utf-8').decode(buffer);
    const parsed = parseCsvText(text, lower.endsWith('.tsv') ? '\t' : undefined);
    const maxCols = parsed.reduce((m, r) => Math.max(m, r.length), 1);
    const colWidths = new Array<number>(maxCols).fill(10);
    const rows: SpreadsheetCellData[][] = parsed.map((rawRow, rIdx) =>
      Array.from({ length: maxCols }, (_, c) => {
        const val = rawRow[c] ?? '';
        colWidths[c] = Math.min(44, Math.max(colWidths[c], val.length + 2));
        const numeric = /^[-+]?\d[\d,]*(\.\d+)?%?$/.test(val.trim());
        return {
          text: val,
          bold: rIdx === 0,
          align: numeric ? 'right' : 'left',
          isNumeric: numeric,
        };
      }),
    );
    return [{ name: filename.replace(/\.(csv|tsv)$/i, '') || 'CSV', rows, colWidths, selected: true }];
  }

  const wb = new ExcelJS.Workbook();
  await wb.xlsx.load(buffer.slice(0));
  const sheets: ParsedSpreadsheetSheet[] = [];

  wb.eachSheet((ws) => {
    const rowCount = ws.actualRowCount;
    const colCount = Math.max(1, ws.actualColumnCount);
    if (rowCount === 0) return;

    const colWidths = new Array<number>(colCount).fill(8);
    for (let c = 1; c <= colCount; c++) {
      const w = ws.getColumn(c).width;
      if (w && w > 0) colWidths[c - 1] = Math.min(48, Math.max(6, Math.round(w)));
    }

    // Track horizontal merged spans from worksheet merges (e.g., "A1:D1")
    const horizontalSpans = new Map<string, number>();
    const coveredCells = new Set<string>();
    const mergesList = (ws.model as { merges?: string[] })?.merges || [];
    for (const rangeRef of mergesList) {
      const parts = rangeRef.split(':');
      if (parts.length !== 2) continue;
      const startCell = ws.getCell(parts[0]);
      const endCell = ws.getCell(parts[1]);
      const r1 = Number(startCell.row);
      const c1 = Number(startCell.col);
      const r2 = Number(endCell.row);
      const c2 = Number(endCell.col);
      if (r1 === r2 && c2 > c1) {
        horizontalSpans.set(`${r1}:${c1}`, c2 - c1 + 1);
        for (let c = c1 + 1; c <= c2; c++) {
          coveredCells.add(`${r1}:${c}`);
        }
      }
    }

    const rows: SpreadsheetCellData[][] = [];
    ws.eachRow({ includeEmpty: false }, (row, rowIdx) => {
      const rowCells: SpreadsheetCellData[] = [];
      for (let c = 1; c <= colCount; c++) {
        const cell = row.getCell(c);
        const text = formatExcelJsCellValue(cell);
        const colSpan = horizontalSpans.get(`${rowIdx}:${c}`) || 1;
        const covered = coveredCells.has(`${rowIdx}:${c}`);
        if (colSpan === 1 && !covered) {
          colWidths[c - 1] = Math.min(48, Math.max(colWidths[c - 1], Math.min(34, text.length + 2)));
        }

        const isNumeric = typeof cell.value === 'number' || typeof cell.result === 'number';
        const hAlign = cell.alignment?.horizontal;
        const align: 'left' | 'center' | 'right' =
          hAlign === 'right' || hAlign === 'center' || hAlign === 'left'
            ? hAlign
            : isNumeric
              ? 'right'
              : 'left';

        const fill = cell.fill;
        const bgHex =
          fill && fill.type === 'pattern' && fill.pattern === 'solid'
            ? argbToHex(fill.fgColor?.argb)
            : undefined;
        const textHex = argbToHex(cell.font?.color?.argb);

        rowCells.push({
          text,
          bold: Boolean(cell.font?.bold) || (rowIdx === 1 && !bgHex),
          italic: Boolean(cell.font?.italic),
          align,
          isNumeric,
          bgHex: bgHex && bgHex !== '#000000' ? bgHex : undefined,
          textHex,
          colSpan,
          coveredByMerge: covered,
        });
      }
      rows.push(rowCells);
    });

    if (rows.length > 0) {
      sheets.push({
        name: ws.name,
        rows,
        colWidths,
        selected: true,
      });
    }
  });

  return sheets;
}

function hexToPdfRgb(hex: string) {
  const clean = hex.replace('#', '');
  const v = parseInt(clean, 16);
  if (!Number.isFinite(v)) return rgb(0.12, 0.15, 0.24);
  return rgb(((v >> 16) & 255) / 255, ((v >> 8) & 255) / 255, (v & 255) / 255);
}

function wrapCellLines(text: string, font: PDFFont, fontSize: number, maxWidth: number): string[] {
  const safe = toPdfWinAnsiSafe(text).replace(/\r?\n/g, ' ');
  if (!safe) return [''];
  if (maxWidth <= fontSize) return [safe.slice(0, 4)];

  const words = safe.split(/\s+/);
  const lines: string[] = [];
  let current = '';

  const pushWrappedToken = (token: string) => {
    let chunk = '';
    for (const ch of token) {
      if (font.widthOfTextAtSize(chunk + ch, fontSize) <= maxWidth) {
        chunk += ch;
      } else {
        if (chunk) lines.push(chunk);
        chunk = ch;
      }
    }
    if (chunk) current = chunk;
  };

  for (const word of words) {
    const candidate = current ? `${current} ${word}` : word;
    if (font.widthOfTextAtSize(candidate, fontSize) <= maxWidth) {
      current = candidate;
    } else if (font.widthOfTextAtSize(word, fontSize) > maxWidth) {
      if (current) lines.push(current);
      current = '';
      pushWrappedToken(word);
    } else {
      if (current) lines.push(current);
      current = word;
    }
  }
  if (current) lines.push(current);
  return lines.length > 0 ? lines : [''];
}

/**
 * Converts selected parsed worksheets into a paginated vector PDF preserving cell fills,
 * font styles, proportional column sizing, and horizontal merged banners.
 */
export async function convertSheetsToPdf(
  sheets: ParsedSpreadsheetSheet[],
  options: ExcelToPdfOptions,
): Promise<Uint8Array> {
  const activeSheets = sheets.filter((s) => s.selected && s.rows.length > 0);
  if (activeSheets.length === 0) {
    throw new Error('Select at least one non-empty worksheet to convert.');
  }

  const pdf = await PDFDocument.create();
  const regularFont = await pdf.embedFont(StandardFonts.Helvetica);
  const boldFont = await pdf.embedFont(StandardFonts.HelveticaBold);
  const italicFont = await pdf.embedFont(StandardFonts.HelveticaOblique);

  const baseDim = options.paperSize === 'LETTER' ? { w: 612, h: 792 } : { w: 595.28, h: 841.89 };
  const pageW = options.orientation === 'landscape' ? baseDim.h : baseDim.w;
  const pageH = options.orientation === 'landscape' ? baseDim.w : baseDim.h;
  const margin = Math.max(20, Math.min(64, options.marginPt));
  const contentW = pageW - margin * 2;
  const cellPadX = 4.5;
  const cellPadY = 4;

  const palette =
    options.headerTheme === 'indigo'
      ? { hdrBg: rgb(0.31, 0.27, 0.89), hdrText: rgb(1, 1, 1) }
      : options.headerTheme === 'slate'
        ? { hdrBg: rgb(0.11, 0.14, 0.22), hdrText: rgb(1, 1, 1) }
        : { hdrBg: rgb(0.93, 0.94, 0.98), hdrText: rgb(0.09, 0.12, 0.2) };

  const footerSpace = options.showPageNumbers ? 22 : 8;
  const createdPages: { page: ReturnType<PDFDocument['addPage']>; sheetName: string }[] = [];

  for (const sheet of activeSheets) {
    const colCount = Math.max(1, sheet.colWidths.length);
    const totalWeight = sheet.colWidths.reduce((s, w) => s + Math.max(6, w), 0) || colCount * 10;
    const colWidthsPt = sheet.colWidths.map((w) => (Math.max(6, w) / totalWeight) * contentW);

    const fontSize =
      options.autoFitWideTables && colCount >= 9
        ? Math.max(6.5, Math.min(options.fontSizePt, 7.5))
        : Math.max(6.5, Math.min(13, options.fontSizePt));
    const lineH = fontSize * 1.32;

    let page = pdf.addPage([pageW, pageH]);
    createdPages.push({ page, sheetName: sheet.name });

    let cursorY = pageH - margin;
    page.drawText(toPdfWinAnsiSafe(sheet.name), {
      x: margin,
      y: cursorY - 12,
      size: 12,
      font: boldFont,
      color: rgb(0.1, 0.13, 0.22),
    });
    cursorY -= 22;

    const headerRow = sheet.rows[0];

    const renderTableRow = (rowCells: SpreadsheetCellData[], rowIndex: number, isHeader: boolean) => {
      const cellLines: string[][] = new Array(colCount).fill(['']);
      let maxLines = 1;

      for (let c = 0; c < colCount; c++) {
        const cell = rowCells[c] || { text: '' };
        if (cell.coveredByMerge) continue;
        const span = Math.min(colCount - c, cell.colSpan || 1);
        let spanW = 0;
        for (let s = 0; s < span; s++) spanW += colWidthsPt[c + s];
        const usedFont = isHeader || cell.bold ? boldFont : cell.italic ? italicFont : regularFont;
        const innerW = Math.max(12, spanW - cellPadX * 2);
        const wrapped = wrapCellLines(cell.text, usedFont, fontSize, innerW);
        cellLines[c] = wrapped;
        maxLines = Math.max(maxLines, wrapped.length);
      }

      const rowH = maxLines * lineH + cellPadY * 2;
      if (cursorY - rowH < margin + footerSpace) {
        page = pdf.addPage([pageW, pageH]);
        createdPages.push({ page, sheetName: sheet.name });
        cursorY = pageH - margin;
        if (options.repeatHeader && !isHeader && headerRow) {
          renderTableRow(headerRow, 0, true);
        }
      }

      const rowBottomY = cursorY - rowH;
      let cellX = margin;

      for (let c = 0; c < colCount; c++) {
        const cell = rowCells[c] || { text: '' };
        if (cell.coveredByMerge) {
          cellX += colWidthsPt[c];
          continue;
        }
        const span = Math.min(colCount - c, cell.colSpan || 1);
        let spanW = 0;
        for (let s = 0; s < span; s++) spanW += colWidthsPt[c + s];
        const usedFont = isHeader || cell.bold ? boldFont : cell.italic ? italicFont : regularFont;

        if (options.preserveWorkbookColors && cell.bgHex) {
          page.drawRectangle({
            x: cellX,
            y: rowBottomY,
            width: spanW,
            height: rowH,
            color: hexToPdfRgb(cell.bgHex),
          });
        } else if (isHeader) {
          page.drawRectangle({
            x: cellX,
            y: rowBottomY,
            width: spanW,
            height: rowH,
            color: palette.hdrBg,
          });
        } else if (rowIndex % 2 === 0) {
          page.drawRectangle({
            x: cellX,
            y: rowBottomY,
            width: spanW,
            height: rowH,
            color: rgb(0.97, 0.98, 0.99),
          });
        }

        if (options.showGridlines) {
          page.drawRectangle({
            x: cellX,
            y: rowBottomY,
            width: spanW,
            height: rowH,
            borderColor: rgb(0.86, 0.88, 0.92),
            borderWidth: 0.5,
          });
        }

        const textColor =
          options.preserveWorkbookColors && cell.bgHex
            ? cell.textHex
              ? hexToPdfRgb(cell.textHex)
              : rgb(0.08, 0.1, 0.18)
            : isHeader
              ? palette.hdrText
              : options.preserveWorkbookColors && cell.textHex
                ? hexToPdfRgb(cell.textHex)
                : rgb(0.12, 0.15, 0.24);

        const lines = cellLines[c];
        for (let li = 0; li < lines.length; li++) {
          const line = lines[li];
          if (!line) continue;
          const tw = usedFont.widthOfTextAtSize(line, fontSize);
          let tx = cellX + cellPadX;
          if (cell.align === 'right') {
            tx = Math.max(cellX + cellPadX, cellX + spanW - cellPadX - tw);
          } else if (cell.align === 'center') {
            tx = Math.max(cellX + cellPadX, cellX + (spanW - tw) / 2);
          }
          const ty = cursorY - cellPadY - fontSize - li * lineH + fontSize * 0.15;
          page.drawText(line, {
            x: tx,
            y: ty,
            size: fontSize,
            font: usedFont,
            color: textColor,
          });
        }

        cellX += colWidthsPt[c];
      }

      cursorY = rowBottomY;
    };

    for (let r = 0; r < sheet.rows.length; r++) {
      renderTableRow(sheet.rows[r], r, r === 0);
    }
  }

  if (options.showPageNumbers) {
    const total = createdPages.length;
    createdPages.forEach((entry, idx) => {
      const label = toPdfWinAnsiSafe(`${entry.sheetName}  ·  Page ${idx + 1} of ${total}`);
      const tw = regularFont.widthOfTextAtSize(label, 8.5);
      entry.page.drawText(label, {
        x: Math.max(margin, (pageW - tw) / 2),
        y: Math.max(10, margin * 0.45),
        size: 8.5,
        font: regularFont,
        color: rgb(0.42, 0.46, 0.55),
      });
    });
  }

  return pdf.save({ useObjectStreams: true });
}
