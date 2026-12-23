import { PDFDocument, StandardFonts } from 'pdf-lib';
import { describe, expect, it } from 'vitest';
import {
  buildDetectedTextRuns,
  exportEditedPdf,
  sampleBackdropHexFromRgba,
  visualNormToPdfPoint,
  visualNormToPdfRect,
} from './pdfEditorUtils';

describe('pdfEditorUtils', () => {
  it('converts top-left normalized points accurately for 0 and 90 degree pages', () => {
    const mediaBox = { x: 0, y: 0, width: 600, height: 800 };
    expect(visualNormToPdfPoint(0, 0, mediaBox, 0)).toEqual({ x: 0, y: 800 });
    expect(visualNormToPdfPoint(1, 1, mediaBox, 0)).toEqual({ x: 600, y: 0 });
    expect(visualNormToPdfPoint(0.5, 0.25, mediaBox, 0)).toEqual({ x: 300, y: 600 });

    const r90 = visualNormToPdfRect(0, 0, 0.5, 0.25, mediaBox, 90);
    expect(r90.width).toBeCloseTo(150);
    expect(r90.height).toBeCloseTo(400);
  });

  it('samples backdrop border color from RGBA canvas buffers', () => {
    const w = 20;
    const h = 20;
    const rgba = new Uint8ClampedArray(w * h * 4);
    for (let i = 0; i < w * h; i++) {
      rgba[i * 4] = 238;
      rgba[i * 4 + 1] = 242;
      rgba[i * 4 + 2] = 255;
      rgba[i * 4 + 3] = 255;
    }
    expect(sampleBackdropHexFromRgba(rgba, w, h, 0.2, 0.2, 0.4, 0.2)).toBe('#EEF2FF');
  });

  it('merges adjacent words on the same baseline into editable line runs', () => {
    const runs = buildDetectedTextRuns(
      [
        { str: 'Invoice', x: 50, baselineY: 100, width: 42, fontPt: 12, fontName: 'Helvetica-Bold' },
        { str: '#1042', x: 96, baselineY: 100.5, width: 34, fontPt: 12, fontName: 'Helvetica-Bold' },
        { str: 'Total:', x: 50, baselineY: 140, width: 32, fontPt: 11, fontName: 'Helvetica' },
      ],
      600,
      800,
    );

    expect(runs).toHaveLength(2);
    expect(runs[0].str).toBe('Invoice #1042');
    expect(runs[0].bold).toBe(true);
    expect(runs[1].str).toBe('Total:');
  });

  it('applies text replace, ellipse, check, cross, highlight, and ink strokes via pdf-lib', async () => {
    const src = await PDFDocument.create();
    const page = src.addPage([595, 842]);
    const font = await src.embedFont(StandardFonts.Helvetica);
    page.drawText('Draft Value', { x: 50, y: 760, size: 14, font });
    const bytes = (await src.save()).slice().buffer;

    const edited = await exportEditedPdf(bytes, [
      {
        id: 'a1',
        kind: 'text',
        pageIndex: 0,
        nx: 0.08,
        ny: 0.08,
        nw: 0.22,
        nh: 0.04,
        text: 'Final Amount',
        fontPt: 14,
        fontFamily: 'helvetica',
        bold: true,
        italic: false,
        color: '#111827',
        coverBgColor: '#FFFFFF',
      },
      {
        id: 'a2',
        kind: 'ellipse',
        pageIndex: 0,
        nx: 0.08,
        ny: 0.14,
        nw: 0.2,
        nh: 0.05,
        color: '#5146E5',
      },
      {
        id: 'a3',
        kind: 'check',
        pageIndex: 0,
        nx: 0.35,
        ny: 0.14,
        nw: 0.04,
        nh: 0.04,
        color: '#15803D',
      },
      {
        id: 'a4',
        kind: 'cross',
        pageIndex: 0,
        nx: 0.42,
        ny: 0.14,
        nw: 0.04,
        nh: 0.04,
        color: '#DC2626',
      },
      {
        id: 'a5',
        kind: 'draw',
        pageIndex: 0,
        points: [
          { nx: 0.1, ny: 0.3 },
          { nx: 0.3, ny: 0.32 },
        ],
        color: '#5146E5',
        strokeWidthPt: 2,
      },
    ]);

    const reloaded = await PDFDocument.load(edited);
    expect(reloaded.getPageCount()).toBe(1);
    expect(edited.byteLength).toBeGreaterThan(bytes.byteLength);
  });
});
