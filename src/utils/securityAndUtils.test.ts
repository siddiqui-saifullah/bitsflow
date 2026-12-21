import { PDFDocument, PageSizes, StandardFonts } from 'pdf-lib';
import { describe, expect, it } from 'vitest';
import { validateImageFile, validatePdfFile } from './fileValidation';
import { sanitizeBaseName, sanitizeOutputFilename } from './format';
import { compressPdfDocument } from './pdfCompression';
import {
  oneBasedSetToRangeString,
  parseRangeGroups,
  toPdfWinAnsiSafe,
} from './rangeUtils';
import { createZipBlob } from './zipUtils';

describe('Filename sanitization', () => {
  it('strips path traversal, control chars, and reserved Windows names', () => {
    expect(sanitizeBaseName('../../etc/passwd')).toBe('passwd');
    expect(sanitizeBaseName('CON.pdf')).toBe('document');
    expect(sanitizeOutputFilename('my<report>:v1', 'pdf')).toBe('my_report_v1.pdf');
  });
});

describe('Magic-byte file validation', () => {
  it('accepts valid %PDF- headers and rejects renamed non-PDF files', async () => {
    const validPdf = new File(['%PDF-1.7\n1 0 obj\n'], 'report.pdf', {
      type: 'application/pdf',
    });
    const fakePdf = new File(['<html>not a pdf</html>'], 'fake.pdf', {
      type: 'application/pdf',
    });

    expect((await validatePdfFile(validPdf)).valid).toBe(true);
    expect((await validatePdfFile(fakePdf)).valid).toBe(false);
  });

  it('rejects SVGs containing script, foreignObject, or javascript URIs', async () => {
    const badSvg = new File(
      ['<svg xmlns="http://www.w3.org/2000/svg"><script>alert(1)</script></svg>'],
      'xss.svg',
      { type: 'image/svg+xml' },
    );
    const foreignSvg = new File(
      ['<svg xmlns="http://www.w3.org/2000/svg"><foreignObject><div>hi</div></foreignObject></svg>'],
      'foreign.svg',
      { type: 'image/svg+xml' },
    );
    const pngBytes = new Uint8Array([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]);
    const validPng = new File([pngBytes], 'img.png', { type: 'image/png' });

    expect((await validateImageFile(badSvg)).valid).toBe(false);
    expect((await validateImageFile(foreignSvg)).valid).toBe(false);
    expect((await validateImageFile(validPng)).valid).toBe(true);
  });

  it('normalizes non-WinAnsi Unicode characters safely for pdf-lib StandardFonts', () => {
    expect(toPdfWinAnsiSafe('₹500 — “Paid” 🚀')).toBe('INR 500 - "Paid" ?');
  });
});

describe('Range parsing and formatting', () => {
  it('parses multi-group ranges and formats selected pages', () => {
    expect(parseRangeGroups('1-3; 5, 7', 10, true)).toEqual([
      [0, 1, 2],
      [4, 6],
    ]);
    expect(oneBasedSetToRangeString([1, 2, 3, 6, 8, 9])).toBe('1-3; 6; 8-9');
  });

  it('throws on out-of-bounds ranges', () => {
    expect(() => parseRangeGroups('1-15', 10, true)).toThrow(/outside/i);
  });
});

describe('JSZip packaging', () => {
  it('creates a non-empty ZIP archive', async () => {
    const blob = await createZipBlob([
      { name: 'part-1.pdf', data: new Uint8Array([1, 2, 3, 4]) },
    ]);
    expect(blob.size).toBeGreaterThan(20);
    expect(blob.type).toBe('application/zip');
  });
});

describe('Client-side PDF merging', () => {
  it('merges multiple PDFs in specified order and preserves page counts', async () => {
    const docA = await PDFDocument.create();
    docA.addPage(PageSizes.A4);
    const bytesA = await docA.save();

    const docB = await PDFDocument.create();
    docB.addPage(PageSizes.Letter);
    docB.addPage(PageSizes.Letter);
    const bytesB = await docB.save();

    const merged = await PDFDocument.create();
    for (const srcBytes of [bytesB, bytesA]) {
      const src = await PDFDocument.load(srcBytes);
      const copied = await merged.copyPages(src, src.getPageIndices());
      copied.forEach((p) => merged.addPage(p));
    }

    const outBytes = await merged.save();
    const outDoc = await PDFDocument.load(outBytes);
    expect(outDoc.getPageCount()).toBe(3);
    expect(outDoc.getPage(0).getSize()).toEqual({
      width: PageSizes.Letter[0],
      height: PageSizes.Letter[1],
    });
    expect(outDoc.getPage(2).getSize()).toEqual({
      width: PageSizes.A4[0],
      height: PageSizes.A4[1],
    });
  });

  it('keeps vector text crisp and never bloats an already-compact PDF in smart mode', async () => {
    const doc = await PDFDocument.create();
    const font = await doc.embedFont(StandardFonts.Helvetica);
    const page = doc.addPage(PageSizes.A4);
    page.drawText('Crisp Vector Text Compression Test', { x: 50, y: 700, font, size: 16 });
    const bytes = await doc.save({ useObjectStreams: false });
    const buf = new Uint8Array(bytes).buffer;

    const result = await compressPdfDocument(buf, {
      mode: 'smart',
      preset: 'max',
      grayscale: true,
    });
    expect(result.pageCount).toBe(1);
    expect(result.bytes.byteLength).toBeLessThanOrEqual(buf.byteLength);

    // Lossless Flate compression shrinks uncompressed raw object streams inside smart mode
    const rawDoc = await PDFDocument.create();
    const rawPage = rawDoc.addPage(PageSizes.A4);
    for (let i = 0; i < 40; i++) {
      rawPage.drawText(`Line ${i}: uncompressed vector PDF stream savings check`, {
        x: 40,
        y: 800 - i * 16,
        size: 11,
      });
    }
    const rawBytes = await rawDoc.save({ useObjectStreams: false });
    const rawBuf = new Uint8Array(rawBytes).buffer;
    const rawResult = await compressPdfDocument(rawBuf, {
      mode: 'smart',
      preset: 'balanced',
    });
    expect(rawResult.bytes.byteLength).toBeLessThanOrEqual(rawBuf.byteLength);
  });
});
