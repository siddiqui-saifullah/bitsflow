import { PDFDocument } from 'pdf-lib';
import { describe, expect, it } from 'vitest';
import {
  buildCsvFromPages,
  buildExcelWorkbookFromPages,
  coerceExcelCellValue,
  convertSheetsToPdf,
  extractStructuredRowsFromItems,
  mergeExtractedPagesWithDeduplicatedHeaders,
  parseCsvText,
  parseSpreadsheetBuffer,
} from './excelPdfUtils';

describe('excelPdfUtils', () => {
  it('aligns PDF columns via X-interval projection even when middle columns are blank', () => {
    const { rows, colCount } = extractStructuredRowsFromItems([
      { str: 'Date', x: 40, right: 70, baselineY: 100, fontPt: 10 },
      { str: 'Description', x: 130, right: 200, baselineY: 100, fontPt: 10 },
      { str: 'Debit', x: 320, right: 350, baselineY: 100, fontPt: 10 },
      { str: 'Credit', x: 410, right: 445, baselineY: 100, fontPt: 10 },
      { str: '01-Jan', x: 40, right: 78, baselineY: 120, fontPt: 10 },
      { str: 'Salary', x: 130, right: 170, baselineY: 120, fontPt: 10 },
      { str: '50,000.00', x: 405, right: 452, baselineY: 120, fontPt: 10 },
      { str: '02-Jan', x: 40, right: 78, baselineY: 140, fontPt: 10 },
      { str: 'Rent', x: 130, right: 158, baselineY: 140, fontPt: 10 },
      { str: '12,000.00', x: 315, right: 362, baselineY: 140, fontPt: 10 },
    ]);

    expect(colCount).toBe(4);
    expect(rows[0]).toEqual(['Date', 'Description', 'Debit', 'Credit']);
    expect(rows[1]).toEqual(['01-Jan', 'Salary', '', '50,000.00']);
    expect(rows[2]).toEqual(['02-Jan', 'Rent', '12,000.00', '']);
  });

  it('deduplicates repeated table headers across continuation pages', () => {
    const merged = mergeExtractedPagesWithDeduplicatedHeaders([
      {
        pageNumber: 1,
        sheetName: 'P1',
        colCount: 2,
        isLikelyScanned: false,
        rows: [
          ['Item', 'Amount'],
          ['A', '10'],
        ],
      },
      {
        pageNumber: 2,
        sheetName: 'P2',
        colCount: 2,
        isLikelyScanned: false,
        rows: [
          ['Item', 'Amount'],
          ['B', '20'],
        ],
      },
    ]);

    expect(merged).toEqual([
      ['Item', 'Amount'],
      ['A', '10'],
      ['B', '20'],
    ]);
  });

  it('coerces financial numbers while preserving leading-zero identifiers', () => {
    expect(coerceExcelCellValue('12,450.75')).toBe(12450.75);
    expect(coerceExcelCellValue('(500.25)')).toBe(-500.25);
    expect(coerceExcelCellValue('00412')).toBe('00412');
    expect(coerceExcelCellValue('HDFC Bank')).toBe('HDFC Bank');
  });

  it('builds a valid XLSX workbook, reloads styling, and exports a paginated PDF', async () => {
    const pages = [
      {
        pageNumber: 1,
        sheetName: 'Transactions',
        colCount: 3,
        isLikelyScanned: false,
        rows: [
          ['Date', 'Particulars', 'Amount'],
          ['2026-01-01', 'Cloud Hosting', '1,450.00'],
          ['2026-01-02', 'Client Invoice', '25,000.00'],
        ],
      },
    ];

    const xlsxBytes = await buildExcelWorkbookFromPages(pages);
    expect(xlsxBytes.byteLength).toBeGreaterThan(1000);

    const csv = buildCsvFromPages(pages);
    expect(parseCsvText(csv)).toEqual(pages[0].rows);

    const parsedSheets = await parseSpreadsheetBuffer(xlsxBytes.slice().buffer, 'report.xlsx');
    expect(parsedSheets).toHaveLength(1);
    expect(parsedSheets[0].rows[1][2].isNumeric).toBe(true);
    expect(parsedSheets[0].rows[0][0].bgHex).toBe('#EEF2FF');

    const pdfBytes = await convertSheetsToPdf(parsedSheets, {
      paperSize: 'A4',
      orientation: 'landscape',
      marginPt: 28,
      fontSizePt: 9,
      repeatHeader: true,
      showGridlines: true,
      showPageNumbers: true,
      preserveWorkbookColors: true,
      autoFitWideTables: true,
      headerTheme: 'indigo',
    });

    const loaded = await PDFDocument.load(pdfBytes);
    expect(loaded.getPageCount()).toBe(1);
  });
});
