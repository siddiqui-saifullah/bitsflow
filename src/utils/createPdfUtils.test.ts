import { describe, expect, it } from 'vitest';
import {
  parseMarkdownToDocBlocks,
  wrapTextToWidth,
} from './createPdfUtils';

describe('createPdfUtils Markdown & line wrapping', () => {
  it('parses headings, paragraphs, bullets, callouts, tables, and dividers into blocks', () => {
    const md = `# Report Title
Some intro text.

- First bullet
- Second bullet

> Note block

Metric | Score
Speed | 98

---`;

    const blocks = parseMarkdownToDocBlocks(md);
    expect(blocks.map((b) => b.kind)).toEqual([
      'heading',
      'paragraph',
      'bullets',
      'callout',
      'table',
      'divider',
    ]);
    expect(blocks[0].level).toBe(1);
    expect(blocks[0].text).toBe('Report Title');
    expect(blocks[2].text).toContain('First bullet');
    expect(blocks[4].text).toContain('Metric | Score');
  });

  it('wraps long text strictly within maxWidth using font metrics', () => {
    const fakeFont = {
      widthOfTextAtSize: (text: string, size: number) => text.length * size * 0.5,
    };
    const lines = wrapTextToWidth(
      'One two three four five six seven',
      fakeFont,
      10,
      55,
    );
    expect(lines.length).toBeGreaterThan(2);
    for (const line of lines) {
      expect(fakeFont.widthOfTextAtSize(line, 10)).toBeLessThanOrEqual(55);
    }
  });
});
