import { PDFDocument } from 'pdf-lib';
import { describe, expect, it } from 'vitest';
import {
  buildDocxFromPages,
  extractWordBlocksFromPageItems,
  pagesToPlainMarkdown,
  parseMammothHtmlToBlocks,
  partitionTwoColumnStream,
  renderDocBlocksToPdf,
} from './wordPdfUtils';

describe('wordPdfUtils', () => {
  it('extracts headings, bullet items, and tables cleanly from positioned PDF runs', async () => {
    const blocks = extractWordBlocksFromPageItems(
      [
        { str: 'Quarterly Summary', x: 50, right: 200, baselineY: 80, fontPt: 18, bold: true },
        { str: '• Revenue grew 24% year over year.', x: 60, right: 240, baselineY: 115, fontPt: 11 },
        { str: 'Metric', x: 50, right: 100, baselineY: 150, fontPt: 11, bold: true },
        { str: 'Value', x: 250, right: 295, baselineY: 150, fontPt: 11, bold: true },
        { str: 'MRR', x: 50, right: 85, baselineY: 170, fontPt: 11 },
        { str: '$42,000', x: 250, right: 300, baselineY: 170, fontPt: 11 },
      ],
      11,
    );

    expect(blocks[0].kind).toBe('heading');
    expect(blocks[1].kind).toBe('list-item');
    expect(blocks[2].kind).toBe('table');

    const md = pagesToPlainMarkdown([{ pageNumber: 1, blocks, isLikelyScanned: false }]);
    expect(md).toContain('# Quarterly Summary');

    const docxBytes = await buildDocxFromPages([
      { pageNumber: 1, blocks, isLikelyScanned: false },
    ]);
    expect(docxBytes[0]).toBe(0x50);
    expect(docxBytes[1]).toBe(0x4b);
    expect(docxBytes.byteLength).toBeGreaterThan(2000);
  });

  it('partitions 2-column resumes/papers sequentially instead of scrambling rows', () => {
    const items = [
      // Left column (6 lines)
      ...[0, 1, 2, 3, 4, 5].map((i) => ({
        str: `Left line ${i}`,
        x: 40,
        right: 220,
        baselineY: 100 + i * 20,
        fontPt: 11,
      })),
      // Right column (6 lines)
      ...[0, 1, 2, 3, 4, 5].map((i) => ({
        str: `Right line ${i}`,
        x: 340,
        right: 540,
        baselineY: 100 + i * 20,
        fontPt: 11,
      })),
    ];

    const streams = partitionTwoColumnStream(items, 595);
    expect(streams).toHaveLength(2);
    expect(streams[0][0].str).toBe('Left line 0');
    expect(streams[1][0].str).toBe('Right line 0');
  });

  it('parses mammoth HTML including blockquotes and code into structured PDF', async () => {
    const sampleHtml = `
      <h1>Project Proposal</h1>
      <p>Prepared by <strong>BitsFlow</strong> &amp; <em>Grawity</em>.</p>
      <blockquote>Privacy-first architecture note.</blockquote>
      <pre>npm run build</pre>
      <ul><li>First milestone</li><li>Second milestone</li></ul>
      <table><tr><th>#</th><th>Detailed Deliverable Description</th></tr><tr><td>1</td><td>Full browser engine verification</td></tr></table>
    `;

    const blocks = parseMammothHtmlToBlocks(sampleHtml);
    expect(blocks.map((b) => b.kind)).toEqual([
      'heading',
      'paragraph',
      'blockquote',
      'code',
      'list-item',
      'list-item',
      'table',
    ]);

    const pdfBytes = await renderDocBlocksToPdf(blocks, {
      paperSize: 'A4',
      marginPt: 40,
      baseFontPt: 11,
      showPageNumbers: true,
    });

    const doc = await PDFDocument.load(pdfBytes);
    expect(doc.getPageCount()).toBe(1);
  });
});
