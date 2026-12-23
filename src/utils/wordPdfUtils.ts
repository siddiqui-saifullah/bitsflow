import {
  AlignmentType,
  BorderStyle,
  Document,
  HeadingLevel,
  ImageRun,
  Packer,
  PageBreak,
  Paragraph,
  Table,
  TableCell,
  TableRow,
  TextRun,
  WidthType,
} from 'docx';
import { PDFDocument, PDFFont, StandardFonts, rgb } from 'pdf-lib';
import { extractStructuredRowsFromItems, PdfPositionedText } from './excelPdfUtils';
import { toPdfWinAnsiSafe } from './rangeUtils';

export interface StyledTextSegment {
  text: string;
  bold?: boolean;
  italic?: boolean;
  underline?: boolean;
  fontPt?: number;
}

export type StructuredDocBlock =
  | { kind: 'heading'; level: 1 | 2 | 3; runs: StyledTextSegment[] }
  | { kind: 'paragraph'; runs: StyledTextSegment[] }
  | { kind: 'blockquote'; runs: StyledTextSegment[] }
  | { kind: 'code'; text: string }
  | { kind: 'list-item'; ordered: boolean; index: number; runs: StyledTextSegment[] }
  | { kind: 'table'; rows: { text: string; isHeader?: boolean }[][] }
  | {
      kind: 'image';
      dataUrl: string;
      mimeType: 'image/png' | 'image/jpeg';
      widthPx?: number;
      heightPx?: number;
    };

export interface PdfWordPageExtraction {
  pageNumber: number;
  blocks: StructuredDocBlock[];
  isLikelyScanned: boolean;
  pagePngDataUrl?: string;
  pageWidthPt?: number;
  pageHeightPt?: number;
}

export interface WordToPdfOptions {
  paperSize: 'A4' | 'LETTER';
  marginPt: number;
  baseFontPt: number;
  showPageNumbers: boolean;
}

export interface PdfPositionedStyledItem extends PdfPositionedText {
  fontName?: string;
  italic?: boolean;
}

function isBoldFontName(fontName?: string): boolean {
  return /bold|black|heavy|semibold|demi/i.test(fontName || '');
}

function isItalicFontName(fontName?: string): boolean {
  return /italic|oblique/i.test(fontName || '');
}

/**
 * Detects if a PDF page uses a clean 2-column prose layout (resumes, academic papers, newsletters)
 * and partitions items into [topFullWidth, leftColumn, rightColumn, bottomFullWidth] streams
 * so text reads sequentially down each column rather than merging left+right horizontally.
 */
export function partitionTwoColumnStream(
  items: PdfPositionedStyledItem[],
  pageWidthPt: number,
): PdfPositionedStyledItem[][] {
  if (items.length < 12 || pageWidthPt <= 0) return [items];

  const minX = pageWidthPt * 0.34;
  const maxX = pageWidthPt * 0.66;
  const step = Math.max(4, pageWidthPt * 0.015);

  // Search for a clean vertical gutter between x=34% and x=66%
  let bestGutterX = -1;
  let minCrossings = Infinity;

  for (let gx = minX; gx <= maxX; gx += step) {
    let crossings = 0;
    let leftCount = 0;
    let rightCount = 0;
    for (const it of items) {
      if (it.x < gx - 4 && it.right > gx + 4) {
        crossings++;
      } else if (it.right <= gx + 4) {
        leftCount++;
      } else {
        rightCount++;
      }
    }
    // Require substantial content on both sides of the gutter and very few wide banner items crossing it
    if (leftCount >= 5 && rightCount >= 5 && crossings < minCrossings) {
      minCrossings = crossings;
      bestGutterX = gx;
    }
  }

  if (bestGutterX < 0 || minCrossings > Math.max(4, items.length * 0.14)) {
    return [items];
  }

  // Separate full-width banners crossing the gutter from left/right column blocks cleanly
  const spanning = items.filter((it) => it.x < bestGutterX - 4 && it.right > bestGutterX + 4);
  const colItems = items.filter((it) => !(it.x < bestGutterX - 4 && it.right > bestGutterX + 4));

  const avgColY = colItems.reduce((s, i) => s + i.baselineY, 0) / Math.max(1, colItems.length);
  const topBanners = spanning.filter((i) => i.baselineY <= avgColY);
  const bottomBanners = spanning.filter((i) => i.baselineY > avgColY);
  const leftCol = colItems.filter((i) => i.right <= bestGutterX + 4);
  const rightCol = colItems.filter((i) => i.right > bestGutterX + 4);

  return [topBanners, leftCol, rightCol, bottomBanners].filter((g) => g.length > 0);
}

function extractBlocksSingleStream(
  rawItems: PdfPositionedStyledItem[],
  bodyPt: number,
): StructuredDocBlock[] {
  const items = rawItems
    .filter((i) => i.str.trim().length > 0)
    .sort((a, b) => a.baselineY - b.baselineY || a.x - b.x);

  if (items.length === 0) return [];

  const rowTol = Math.max(3, bodyPt * 0.42);
  const tableColGap = Math.max(14, bodyPt * 1.45);

  interface VisualLine {
    baselineY: number;
    leftX: number;
    rightX: number;
    maxFontPt: number;
    items: PdfPositionedStyledItem[];
    cellSegmentCount: number;
  }

  const lines: VisualLine[] = [];
  for (const it of items) {
    const last = lines[lines.length - 1];
    if (!last || Math.abs(it.baselineY - last.baselineY) > rowTol) {
      lines.push({
        baselineY: it.baselineY,
        leftX: it.x,
        rightX: it.right,
        maxFontPt: it.fontPt,
        items: [it],
        cellSegmentCount: 1,
      });
    } else {
      last.baselineY = last.baselineY * 0.7 + it.baselineY * 0.3;
      last.leftX = Math.min(last.leftX, it.x);
      last.rightX = Math.max(last.rightX, it.right);
      last.maxFontPt = Math.max(last.maxFontPt, it.fontPt);
      last.items.push(it);
    }
  }

  for (const line of lines) {
    line.items.sort((a, b) => a.x - b.x);
    let segments = 1;
    for (let i = 1; i < line.items.length; i++) {
      const gap = line.items[i].x - line.items[i - 1].right;
      if (gap >= tableColGap) segments++;
    }
    line.cellSegmentCount = segments;
  }

  const blocks: StructuredDocBlock[] = [];
  let idx = 0;

  while (idx < lines.length) {
    if (
      lines[idx].cellSegmentCount >= 2 &&
      idx + 1 < lines.length &&
      lines[idx + 1].cellSegmentCount >= 2
    ) {
      const tableItems: PdfPositionedStyledItem[] = [];
      let endIdx = idx;
      while (endIdx < lines.length && lines[endIdx].cellSegmentCount >= 2) {
        tableItems.push(...lines[endIdx].items);
        endIdx++;
      }

      const { rows } = extractStructuredRowsFromItems(tableItems, {
        rowTolerancePx: rowTol,
        minColumnGapPx: tableColGap,
      });
      if (rows.length > 0 && rows[0].length >= 2) {
        blocks.push({
          kind: 'table',
          rows: rows.map((r, rIdx) =>
            r.map((cellText) => ({ text: cellText, isHeader: rIdx === 0 })),
          ),
        });
        idx = endIdx;
        continue;
      }
    }

    const line = lines[idx];
    const lineToRuns = (l: VisualLine): StyledTextSegment[] => {
      const out: StyledTextSegment[] = [];
      for (let i = 0; i < l.items.length; i++) {
        const it = l.items[i];
        const prev = i > 0 ? l.items[i - 1] : null;
        const needsSpace =
          prev !== null &&
          it.x - prev.right > Math.max(1.2, it.fontPt * 0.14) &&
          !prev.str.endsWith(' ') &&
          !it.str.startsWith(' ');
        const text = (needsSpace ? ' ' : '') + it.str;
        const b = it.bold ?? isBoldFontName(it.fontName);
        const itl = it.italic ?? isItalicFontName(it.fontName);
        const tail = out[out.length - 1];
        if (tail && tail.bold === b && tail.italic === itl) {
          tail.text += text;
        } else {
          out.push({ text, bold: b, italic: itl, fontPt: it.fontPt });
        }
      }
      return out;
    };

    const fullText = line.items.map((i) => i.str).join(' ').trim();
    const allBold = line.items.every((i) => i.bold ?? isBoldFontName(i.fontName));

    if (line.maxFontPt >= bodyPt * 1.44 && fullText.length <= 160) {
      blocks.push({ kind: 'heading', level: 1, runs: lineToRuns(line) });
      idx++;
      continue;
    }
    if (line.maxFontPt >= bodyPt * 1.2 && fullText.length <= 180) {
      blocks.push({ kind: 'heading', level: 2, runs: lineToRuns(line) });
      idx++;
      continue;
    }
    if (
      (line.maxFontPt >= bodyPt * 1.08 && allBold && fullText.length <= 120) ||
      (allBold && fullText.length <= 75 && !/[.,;]$/.test(fullText) && line.items.length <= 6)
    ) {
      blocks.push({ kind: 'heading', level: 3, runs: lineToRuns(line) });
      idx++;
      continue;
    }

    const bulletMatch = /^([•●◦▪▸–-]|\d+[.)]|\([a-z0-9]+\))\s+(.+)/i.exec(fullText);
    if (bulletMatch) {
      const marker = bulletMatch[1];
      const ordered = /\d/.test(marker);
      const runs = lineToRuns(line);
      if (runs.length > 0) {
        runs[0] = {
          ...runs[0],
          text: runs[0].text.replace(/^\s*([•●◦▪▸–-]|\d+[.)]|\([a-z0-9]+\))\s*/i, ''),
        };
      }
      blocks.push({
        kind: 'list-item',
        ordered,
        index: ordered ? parseInt(marker, 10) || 1 : 1,
        runs,
      });
      idx++;
      continue;
    }

    const paraRuns: StyledTextSegment[] = [...lineToRuns(line)];
    let endIdx = idx + 1;
    while (endIdx < lines.length) {
      const prevLine = lines[endIdx - 1];
      const nextLine = lines[endIdx];
      const vGap = nextLine.baselineY - prevLine.baselineY;
      const nextText = nextLine.items.map((i) => i.str).join(' ').trim();
      const nextStartsBullet = /^([•●◦▪▸–-]|\d+[.)])\s+/.test(nextText);
      const nextIsHeading =
        nextLine.maxFontPt >= bodyPt * 1.18 ||
        (nextLine.items.every((i) => i.bold ?? isBoldFontName(i.fontName)) &&
          nextText.length <= 75);

      if (
        nextLine.cellSegmentCount >= 2 ||
        nextStartsBullet ||
        nextIsHeading ||
        vGap > bodyPt * 1.85 ||
        Math.abs(nextLine.leftX - prevLine.leftX) > bodyPt * 3.5
      ) {
        break;
      }

      const nextRuns = lineToRuns(nextLine);
      if (nextRuns.length > 0) {
        paraRuns.push({ ...nextRuns[0], text: ' ' + nextRuns[0].text }, ...nextRuns.slice(1));
      }
      endIdx++;
    }

    blocks.push({ kind: 'paragraph', runs: paraRuns });
    idx = endIdx;
  }

  return blocks;
}

/**
 * Converts positioned PDF glyph items from one page into Word blocks, optionally
 * reading multi-column prose layouts top-to-bottom column by column.
 */
export function extractWordBlocksFromPageItems(
  rawItems: PdfPositionedStyledItem[],
  pageMedianBodyPt?: number,
  options?: { detectTwoColumns?: boolean; pageWidthPt?: number },
): StructuredDocBlock[] {
  const valid = rawItems.filter((i) => i.str.trim().length > 0);
  if (valid.length === 0) return [];

  const sizes = valid.map((i) => i.fontPt || 11).sort((a, b) => a - b);
  const bodyPt = pageMedianBodyPt ?? sizes[Math.floor(sizes.length / 2)] ?? 11;

  if (options?.detectTwoColumns && options.pageWidthPt) {
    const streams = partitionTwoColumnStream(valid, options.pageWidthPt);
    return streams.flatMap((stream) => extractBlocksSingleStream(stream, bodyPt));
  }

  return extractBlocksSingleStream(valid, bodyPt);
}

/**
 * Flattens extracted Word pages into clean plain text / Markdown for instant clipboard copy.
 */
export function pagesToPlainMarkdown(pages: PdfWordPageExtraction[]): string {
  const parts: string[] = [];
  for (const p of pages) {
    for (const b of p.blocks) {
      if (b.kind === 'heading') {
        const prefix = '#'.repeat(b.level);
        parts.push(`${prefix} ${b.runs.map((r) => r.text).join('')}`);
      } else if (b.kind === 'list-item') {
        parts.push(`${b.ordered ? `${b.index}.` : '-'} ${b.runs.map((r) => r.text).join('')}`);
      } else if (b.kind === 'table') {
        for (const r of b.rows) {
          parts.push(`| ${r.map((c) => c.text).join(' | ')} |`);
        }
      } else if (b.kind === 'paragraph' || b.kind === 'blockquote') {
        parts.push(b.runs.map((r) => r.text).join(''));
      }
    }
  }
  return parts.join('\n\n');
}

function base64DataUrlToUint8Array(dataUrl: string): Uint8Array {
  const b64 = dataUrl.split(',')[1] || '';
  const bin = atob(b64);
  const bytes = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) {
    bytes[i] = bin.charCodeAt(i);
  }
  return bytes;
}

export async function buildDocxFromPages(
  pages: PdfWordPageExtraction[],
  options?: { includeVisualSnapshots?: boolean; insertPageBreaks?: boolean },
): Promise<Uint8Array> {
  const children: (Paragraph | Table)[] = [];

  for (let pIdx = 0; pIdx < pages.length; pIdx++) {
    const page = pages[pIdx];
    if (pIdx > 0 && options?.insertPageBreaks && children.length > 0) {
      children.push(new Paragraph({ children: [new PageBreak()] }));
    }

    for (const block of page.blocks) {
      if (block.kind === 'heading') {
        children.push(
          new Paragraph({
            heading:
              block.level === 1
                ? HeadingLevel.HEADING_1
                : block.level === 2
                  ? HeadingLevel.HEADING_2
                  : HeadingLevel.HEADING_3,
            spacing: { before: block.level === 1 ? 260 : 180, after: 100 },
            children: block.runs.map(
              (r) =>
                new TextRun({
                  text: r.text,
                  bold: true,
                  italics: r.italic,
                  font: 'Calibri',
                }),
            ),
          }),
        );
      } else if (block.kind === 'list-item') {
        children.push(
          new Paragraph({
            bullet: block.ordered ? undefined : { level: 0 },
            spacing: { before: 40, after: 60 },
            children: [
              ...(block.ordered
                ? [new TextRun({ text: `${block.index}. `, bold: true, font: 'Calibri', size: 22 })]
                : []),
              ...block.runs.map(
                (r) =>
                  new TextRun({
                    text: r.text,
                    bold: r.bold,
                    italics: r.italic,
                    font: 'Calibri',
                    size: 22,
                  }),
              ),
            ],
          }),
        );
      } else if (block.kind === 'table') {
        const colCount = Math.max(1, block.rows[0]?.length || 1);
        const tableRows = block.rows.map(
          (row, rIdx) =>
            new TableRow({
              children: Array.from({ length: colCount }, (_, cIdx) => {
                const cell = row[cIdx] || { text: '' };
                return new TableCell({
                  width: { size: Math.floor(100 / colCount), type: WidthType.PERCENTAGE },
                  shading: rIdx === 0 ? { fill: 'EEF2FF' } : undefined,
                  borders: {
                    top: { style: BorderStyle.SINGLE, size: 4, color: 'CBD5E1' },
                    bottom: { style: BorderStyle.SINGLE, size: 4, color: 'CBD5E1' },
                    left: { style: BorderStyle.SINGLE, size: 4, color: 'CBD5E1' },
                    right: { style: BorderStyle.SINGLE, size: 4, color: 'CBD5E1' },
                  },
                  children: [
                    new Paragraph({
                      spacing: { before: 40, after: 40 },
                      children: [
                        new TextRun({
                          text: cell.text,
                          bold: rIdx === 0 || cell.isHeader,
                          font: 'Calibri',
                          size: 20,
                        }),
                      ],
                    }),
                  ],
                });
              }),
            }),
        );
        children.push(
          new Table({
            width: { size: 100, type: WidthType.PERCENTAGE },
            rows: tableRows,
          }),
        );
        children.push(new Paragraph({ text: '' }));
      } else if (block.kind === 'paragraph' || block.kind === 'blockquote') {
        children.push(
          new Paragraph({
            spacing: { before: 60, after: 110, line: 276 },
            children: block.runs.map(
              (r) =>
                new TextRun({
                  text: r.text,
                  bold: r.bold,
                  italics: r.italic,
                  font: 'Calibri',
                  size: 22,
                }),
            ),
          }),
        );
      }
    }

    if (
      page.pagePngDataUrl &&
      (page.isLikelyScanned || options?.includeVisualSnapshots)
    ) {
      const imgBytes = base64DataUrlToUint8Array(page.pagePngDataUrl);
      const targetW = 580;
      const aspect =
        page.pageWidthPt && page.pageHeightPt
          ? page.pageHeightPt / Math.max(1, page.pageWidthPt)
          : 1.414;
      children.push(
        new Paragraph({
          alignment: AlignmentType.CENTER,
          spacing: { before: 120, after: 120 },
          children: [
            new ImageRun({
              data: imgBytes,
              type: 'png',
              transformation: {
                width: targetW,
                height: Math.round(targetW * aspect),
              },
            }),
          ],
        }),
      );
    }
  }

  if (children.length === 0) {
    children.push(
      new Paragraph({
        children: [new TextRun({ text: 'No readable content detected in PDF.' })],
      }),
    );
  }

  const doc = new Document({
    creator: 'BitsFlow PDF to Word',
    description: 'Converted locally in browser by BitsFlow',
    sections: [
      {
        properties: {},
        children,
      },
    ],
  });

  const blob = await Packer.toBlob(doc);
  return new Uint8Array(await blob.arrayBuffer());
}

function decodeHtmlEntities(input: string): string {
  return input
    .replace(/&nbsp;/gi, ' ')
    .replace(/&amp;/gi, '&')
    .replace(/&lt;/gi, '<')
    .replace(/&gt;/gi, '>')
    .replace(/&quot;/gi, '"')
    .replace(/&#39;|&apos;/gi, "'")
    .replace(/&#(\d+);/g, (_, dec) => String.fromCodePoint(Number(dec) || 32))
    .replace(/&#x([0-9a-f]+);/gi, (_, hex) => String.fromCodePoint(parseInt(hex, 16) || 32));
}

function parseInlineHtmlRuns(
  htmlFragment: string,
  inherited: { bold?: boolean; italic?: boolean; underline?: boolean } = {},
): StyledTextSegment[] {
  const tokens = htmlFragment.split(/(<[^>]+>)/g).filter(Boolean);
  const runs: StyledTextSegment[] = [];
  let bold = Boolean(inherited.bold);
  let italic = Boolean(inherited.italic);
  let underline = Boolean(inherited.underline);
  const tagStack: string[] = [];

  const syncFlagsFromStack = () => {
    bold = Boolean(inherited.bold) || tagStack.includes('strong') || tagStack.includes('b');
    italic = Boolean(inherited.italic) || tagStack.includes('em') || tagStack.includes('i');
    underline = Boolean(inherited.underline) || tagStack.includes('u');
  };

  for (const tok of tokens) {
    if (tok.startsWith('<')) {
      const m = /^<\/?([a-z0-9]+)/i.exec(tok);
      const tag = m ? m[1].toLowerCase() : '';
      if (tok.startsWith('</')) {
        const lastIdx = tagStack.lastIndexOf(tag);
        if (lastIdx >= 0) tagStack.splice(lastIdx, 1);
      } else if (tag === 'br') {
        runs.push({ text: '\n', bold, italic, underline });
      } else if (!tok.endsWith('/>') && tag !== 'img') {
        tagStack.push(tag);
      }
      syncFlagsFromStack();
      continue;
    }

    const decoded = decodeHtmlEntities(tok).replace(/\s+/g, ' ');
    if (!decoded) continue;
    const prev = runs[runs.length - 1];
    if (prev && prev.bold === bold && prev.italic === italic && prev.underline === underline) {
      prev.text += decoded;
    } else {
      runs.push({ text: decoded, bold, italic, underline });
    }
  }

  return runs.filter((r) => r.text.length > 0);
}

/**
 * Dependency-free HTML-to-block parser for Mammoth `.docx` HTML output.
 * Extracts headings, styled paragraphs, blockquotes, preformatted code, lists, tables, and figures.
 */
export function parseMammothHtmlToBlocks(html: string): StructuredDocBlock[] {
  const blocks: StructuredDocBlock[] = [];
  const blockRegex =
    /<(h1|h2|h3|h4|p|blockquote|pre|ul|ol|table)\b[^>]*>([\s\S]*?)<\/\1>|<img\b[^>]*src=["'](data:image\/(?:png|jpeg|jpg);base64,[^"']+)["'][^>]*\/?>/gi;

  let match: RegExpExecArray | null;
  while ((match = blockRegex.exec(html)) !== null) {
    if (match[3]) {
      const src = match[3];
      blocks.push({
        kind: 'image',
        dataUrl: src,
        mimeType: src.startsWith('data:image/png') ? 'image/png' : 'image/jpeg',
      });
      continue;
    }

    const tag = (match[1] || '').toLowerCase();
    const inner = match[2] || '';

    const imgMatch =
      /<img\b[^>]*src=["'](data:image\/(?:png|jpeg|jpg);base64,[^"']+)["'][^>]*\/?>/i.exec(inner);
    if (imgMatch) {
      const src = imgMatch[1];
      blocks.push({
        kind: 'image',
        dataUrl: src,
        mimeType: src.startsWith('data:image/png') ? 'image/png' : 'image/jpeg',
      });
    }

    if (tag === 'h1' || tag === 'h2' || tag === 'h3' || tag === 'h4') {
      const runs = parseInlineHtmlRuns(inner, { bold: true });
      if (runs.some((r) => r.text.trim().length > 0)) {
        blocks.push({
          kind: 'heading',
          level: tag === 'h1' ? 1 : tag === 'h2' ? 2 : 3,
          runs,
        });
      }
    } else if (tag === 'p') {
      const runs = parseInlineHtmlRuns(inner);
      if (runs.some((r) => r.text.trim().length > 0)) {
        blocks.push({ kind: 'paragraph', runs });
      }
    } else if (tag === 'blockquote') {
      const runs = parseInlineHtmlRuns(inner, { italic: true });
      if (runs.some((r) => r.text.trim().length > 0)) {
        blocks.push({ kind: 'blockquote', runs });
      }
    } else if (tag === 'pre') {
      const rawCode = decodeHtmlEntities(inner.replace(/<[^>]+>/g, '')).trim();
      if (rawCode) {
        blocks.push({ kind: 'code', text: rawCode });
      }
    } else if (tag === 'ul' || tag === 'ol') {
      const ordered = tag === 'ol';
      const liRegex = /<li\b[^>]*>([\s\S]*?)<\/li>/gi;
      let liMatch: RegExpExecArray | null;
      let liIndex = 1;
      while ((liMatch = liRegex.exec(inner)) !== null) {
        const runs = parseInlineHtmlRuns(liMatch[1]);
        if (runs.some((r) => r.text.trim().length > 0)) {
          blocks.push({
            kind: 'list-item',
            ordered,
            index: liIndex++,
            runs,
          });
        }
      }
    } else if (tag === 'table') {
      const trRegex = /<tr\b[^>]*>([\s\S]*?)<\/tr>/gi;
      const tableRows: { text: string; isHeader?: boolean }[][] = [];
      let trMatch: RegExpExecArray | null;
      while ((trMatch = trRegex.exec(inner)) !== null) {
        const cellRegex = /<(th|td)\b[^>]*>([\s\S]*?)<\/\1>/gi;
        const rowCells: { text: string; isHeader?: boolean }[] = [];
        let cellMatch: RegExpExecArray | null;
        while ((cellMatch = cellRegex.exec(trMatch[1])) !== null) {
          const cellText = parseInlineHtmlRuns(cellMatch[2])
            .map((r) => r.text)
            .join('')
            .trim();
          rowCells.push({
            text: cellText,
            isHeader: cellMatch[1].toLowerCase() === 'th' || tableRows.length === 0,
          });
        }
        if (rowCells.length > 0) tableRows.push(rowCells);
      }
      if (tableRows.length > 0) {
        blocks.push({ kind: 'table', rows: tableRows });
      }
    }
  }

  return blocks;
}

/**
 * Renders structured Word blocks cleanly into a multi-page paginated vector PDF
 * with proportional table column weighting, blockquotes, and monospace code blocks.
 */
export async function renderDocBlocksToPdf(
  blocks: StructuredDocBlock[],
  options: WordToPdfOptions,
): Promise<Uint8Array> {
  const pdf = await PDFDocument.create();
  const fontRegular = await pdf.embedFont(StandardFonts.Helvetica);
  const fontBold = await pdf.embedFont(StandardFonts.HelveticaBold);
  const fontItalic = await pdf.embedFont(StandardFonts.HelveticaOblique);
  const fontBoldItalic = await pdf.embedFont(StandardFonts.HelveticaBoldOblique);
  const fontMono = await pdf.embedFont(StandardFonts.Courier);

  const pageDims: [number, number] =
    options.paperSize === 'LETTER' ? [612, 792] : [595.28, 841.89];
  const [pageW, pageH] = pageDims;
  const margin = Math.max(24, Math.min(72, options.marginPt));
  const contentW = pageW - margin * 2;
  const footerReserved = options.showPageNumbers ? 24 : 10;

  let page = pdf.addPage([pageW, pageH]);
  const pages = [page];
  let cursorY = pageH - margin;

  const ensureSpace = (neededH: number) => {
    if (cursorY - neededH < margin + footerReserved) {
      page = pdf.addPage([pageW, pageH]);
      pages.push(page);
      cursorY = pageH - margin;
    }
  };

  const pickFont = (bold?: boolean, italic?: boolean): PDFFont => {
    if (bold && italic) return fontBoldItalic;
    if (bold) return fontBold;
    if (italic) return fontItalic;
    return fontRegular;
  };

  const drawStyledRuns = (
    runs: StyledTextSegment[],
    fontSize: number,
    indentX: number,
    lineHeightRatio = 1.4,
    textColor = rgb(0.11, 0.14, 0.22),
  ) => {
    const availW = contentW - indentX;
    const lineH = fontSize * lineHeightRatio;

    interface WordPiece {
      word: string;
      font: PDFFont;
      width: number;
      underline?: boolean;
    }
    const pieces: WordPiece[] = [];
    for (const run of runs) {
      const f = pickFont(run.bold, run.italic);
      const safe = toPdfWinAnsiSafe(run.text);
      const splitLines = safe.split('\n');
      splitLines.forEach((seg, segIdx) => {
        if (segIdx > 0) pieces.push({ word: '\n', font: f, width: 0 });
        const parts = seg.split(/(\s+)/);
        for (const p of parts) {
          if (!p) continue;
          pieces.push({
            word: p,
            font: f,
            width: f.widthOfTextAtSize(p, fontSize),
            underline: run.underline,
          });
        }
      });
    }

    const lines: WordPiece[][] = [[]];
    let curLineW = 0;
    for (const piece of pieces) {
      if (piece.word === '\n') {
        lines.push([]);
        curLineW = 0;
        continue;
      }
      if (curLineW === 0 && /^\s+$/.test(piece.word)) continue;
      if (curLineW + piece.width > availW && lines[lines.length - 1].length > 0) {
        lines.push([]);
        curLineW = 0;
        if (/^\s+$/.test(piece.word)) continue;
      }
      lines[lines.length - 1].push(piece);
      curLineW += piece.width;
    }

    for (const linePieces of lines) {
      ensureSpace(lineH);
      let x = margin + indentX;
      const y = cursorY - fontSize;
      for (const wp of linePieces) {
        if (wp.word && !/^\s+$/.test(wp.word)) {
          page.drawText(wp.word, { x, y, size: fontSize, font: wp.font, color: textColor });
          if (wp.underline) {
            page.drawLine({
              start: { x, y: y - 1.5 },
              end: { x: x + wp.width, y: y - 1.5 },
              thickness: 0.65,
              color: textColor,
            });
          }
        }
        x += wp.width;
      }
      cursorY -= lineH;
    }
  };

  for (const block of blocks) {
    if (block.kind === 'heading') {
      const sz =
        block.level === 1
          ? options.baseFontPt * 1.75
          : block.level === 2
            ? options.baseFontPt * 1.38
            : options.baseFontPt * 1.15;
      ensureSpace(sz * 2);
      cursorY -= block.level === 1 ? 8 : 5;
      drawStyledRuns(block.runs, sz, 0, 1.3, rgb(0.08, 0.11, 0.19));
      cursorY -= 5;
    } else if (block.kind === 'paragraph') {
      drawStyledRuns(block.runs, options.baseFontPt, 0, 1.44);
      cursorY -= 6;
    } else if (block.kind === 'blockquote') {
      const startY = cursorY;
      drawStyledRuns(block.runs, options.baseFontPt, 14, 1.4, rgb(0.28, 0.34, 0.45));
      if (startY > cursorY) {
        page.drawRectangle({
          x: margin + 2,
          y: cursorY + 2,
          width: 3,
          height: Math.max(8, startY - cursorY - 2),
          color: rgb(0.31, 0.27, 0.89),
        });
      }
      cursorY -= 6;
    } else if (block.kind === 'code') {
      const codeLines = toPdfWinAnsiSafe(block.text).split(/\r?\n/);
      const codeSz = Math.max(8.5, options.baseFontPt - 1.5);
      const codeLineH = codeSz * 1.35;
      const boxH = codeLines.length * codeLineH + 12;
      ensureSpace(Math.min(boxH, 120));
      page.drawRectangle({
        x: margin,
        y: cursorY - boxH,
        width: contentW,
        height: boxH,
        color: rgb(0.96, 0.97, 0.99),
        borderColor: rgb(0.86, 0.88, 0.92),
        borderWidth: 0.5,
      });
      let cy = cursorY - 6 - codeSz;
      for (const ln of codeLines) {
        page.drawText(ln, {
          x: margin + 8,
          y: cy,
          size: codeSz,
          font: fontMono,
          color: rgb(0.12, 0.16, 0.25),
        });
        cy -= codeLineH;
      }
      cursorY -= boxH + 8;
    } else if (block.kind === 'list-item') {
      const marker = block.ordered ? `${block.index}.` : '•';
      ensureSpace(options.baseFontPt * 1.45);
      page.drawText(toPdfWinAnsiSafe(marker), {
        x: margin + 6,
        y: cursorY - options.baseFontPt,
        size: options.baseFontPt,
        font: fontBold,
        color: rgb(0.31, 0.27, 0.89),
      });
      drawStyledRuns(block.runs, options.baseFontPt, 20, 1.4);
      cursorY -= 3;
    } else if (block.kind === 'table') {
      const colCount = Math.max(1, block.rows[0]?.length || 1);
      // Proportional column width weighting by longest cell content
      const colWeights = new Array<number>(colCount).fill(8);
      for (const r of block.rows) {
        for (let c = 0; c < colCount; c++) {
          const len = (r[c]?.text || '').trim().length;
          colWeights[c] = Math.min(48, Math.max(colWeights[c], len + 2));
        }
      }
      const totalWeight = colWeights.reduce((s, w) => s + w, 0) || colCount * 10;
      const colWidths = colWeights.map((w) => (w / totalWeight) * contentW);

      const tblFontSz = Math.max(8.5, options.baseFontPt - 1);
      const tblLineH = tblFontSz * 1.3;

      for (let rIdx = 0; rIdx < block.rows.length; rIdx++) {
        const row = block.rows[rIdx];
        const wrappedCells: string[][] = [];
        let maxLines = 1;

        for (let c = 0; c < colCount; c++) {
          const colW = colWidths[c];
          const text = toPdfWinAnsiSafe(row[c]?.text || '');
          const f = rIdx === 0 || row[c]?.isHeader ? fontBold : fontRegular;
          const words = text.split(/\s+/);
          const lines: string[] = [];
          let cur = '';
          const innerW = Math.max(12, colW - 8);
          for (const w of words) {
            const cand = cur ? `${cur} ${w}` : w;
            if (f.widthOfTextAtSize(cand, tblFontSz) <= innerW) {
              cur = cand;
            } else {
              if (cur) lines.push(cur);
              cur = w;
            }
          }
          if (cur) lines.push(cur);
          if (lines.length === 0) lines.push('');
          wrappedCells.push(lines);
          maxLines = Math.max(maxLines, lines.length);
        }

        const rowH = maxLines * tblLineH + 8;
        ensureSpace(rowH);
        const bottomY = cursorY - rowH;

        let cx = margin;
        for (let c = 0; c < colCount; c++) {
          const colW = colWidths[c];
          page.drawRectangle({
            x: cx,
            y: bottomY,
            width: colW,
            height: rowH,
            color:
              rIdx === 0
                ? rgb(0.93, 0.94, 0.99)
                : rIdx % 2 === 0
                  ? rgb(0.98, 0.98, 1)
                  : rgb(1, 1, 1),
            borderColor: rgb(0.84, 0.86, 0.91),
            borderWidth: 0.5,
          });
          const f = rIdx === 0 || row[c]?.isHeader ? fontBold : fontRegular;
          wrappedCells[c].forEach((ln, li) => {
            if (!ln) return;
            page.drawText(ln, {
              x: cx + 4,
              y: cursorY - 4 - tblFontSz - li * tblLineH + 1,
              size: tblFontSz,
              font: f,
              color: rgb(0.11, 0.14, 0.22),
            });
          });
          cx += colW;
        }

        cursorY = bottomY;
      }
      cursorY -= 8;
    } else if (block.kind === 'image') {
      try {
        const imgBytes = base64DataUrlToUint8Array(block.dataUrl);
        const img =
          block.mimeType === 'image/png'
            ? await pdf.embedPng(imgBytes)
            : await pdf.embedJpg(imgBytes);
        const scale = Math.min(1, contentW / img.width, (pageH * 0.45) / img.height);
        const drawW = img.width * scale;
        const drawH = img.height * scale;
        ensureSpace(drawH + 10);
        page.drawImage(img, {
          x: margin,
          y: cursorY - drawH,
          width: drawW,
          height: drawH,
        });
        cursorY -= drawH + 10;
      } catch {
        // Skip unsupported image payload cleanly
      }
    }
  }

  if (options.showPageNumbers) {
    pages.forEach((pg, idx) => {
      const label = `Page ${idx + 1} of ${pages.length}`;
      const tw = fontRegular.widthOfTextAtSize(label, 8.5);
      pg.drawText(label, {
        x: Math.max(margin, (pageW - tw) / 2),
        y: Math.max(12, margin * 0.45),
        size: 8.5,
        font: fontRegular,
        color: rgb(0.45, 0.49, 0.58),
      });
    });
  }

  return pdf.save({ useObjectStreams: true });
}
