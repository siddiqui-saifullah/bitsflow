import type { PDFFont } from 'pdf-lib';

export type DocBlockKind =
  | 'heading'
  | 'paragraph'
  | 'bullets'
  | 'callout'
  | 'table'
  | 'divider'
  | 'image';

export interface DocBlock {
  id: string;
  kind: DocBlockKind;
  text: string;
  level?: 1 | 2;
  imageDataUrl?: string;
  imageName?: string;
}

function makeId(): string {
  return `blk-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 6)}`;
}

/**
 * Wraps a single paragraph line against an actual pdf-lib font width measurement.
 */
export function wrapTextToWidth(
  text: string,
  font: Pick<PDFFont, 'widthOfTextAtSize'>,
  fontSize: number,
  maxWidth: number,
): string[] {
  const words = text.split(/\s+/).filter(Boolean);
  if (words.length === 0) return [''];

  const lines: string[] = [];
  let current = '';

  for (const word of words) {
    const candidate = current ? `${current} ${word}` : word;
    if (font.widthOfTextAtSize(candidate, fontSize) <= maxWidth) {
      current = candidate;
    } else {
      if (current) lines.push(current);
      // Split single oversized token cleanly if wider than line
      if (font.widthOfTextAtSize(word, fontSize) > maxWidth) {
        let chunk = '';
        for (const ch of word) {
          const nextChunk = chunk + ch;
          if (font.widthOfTextAtSize(nextChunk, fontSize) > maxWidth && chunk) {
            lines.push(chunk);
            chunk = ch;
          } else {
            chunk = nextChunk;
          }
        }
        current = chunk;
      } else {
        current = word;
      }
    }
  }
  if (current) lines.push(current);
  return lines;
}

/**
 * Converts pasted Markdown / plain notes cleanly into editable Create PDF blocks.
 */
export function parseMarkdownToDocBlocks(raw: string): DocBlock[] {
  const lines = raw.replace(/\r\n/g, '\n').split('\n');
  const blocks: DocBlock[] = [];
  let paraBuf: string[] = [];
  let bulletBuf: string[] = [];
  let tableBuf: string[] = [];

  const flushPara = () => {
    if (!paraBuf.length) return;
    blocks.push({ id: makeId(), kind: 'paragraph', text: paraBuf.join('\n') });
    paraBuf = [];
  };
  const flushBullets = () => {
    if (!bulletBuf.length) return;
    blocks.push({ id: makeId(), kind: 'bullets', text: bulletBuf.join('\n') });
    bulletBuf = [];
  };
  const flushTable = () => {
    if (!tableBuf.length) return;
    blocks.push({ id: makeId(), kind: 'table', text: tableBuf.join('\n') });
    tableBuf = [];
  };

  for (const rawLine of lines) {
    const line = rawLine.trimEnd();
    const trimmed = line.trim();

    if (!trimmed) {
      flushPara();
      flushBullets();
      flushTable();
      continue;
    }

    if (/^---+$/.test(trimmed) || /^\*\*\*+$/.test(trimmed)) {
      flushPara();
      flushBullets();
      flushTable();
      blocks.push({ id: makeId(), kind: 'divider', text: '' });
      continue;
    }

    const headingMatch = trimmed.match(/^(#{1,3})\s+(.+)$/);
    if (headingMatch) {
      flushPara();
      flushBullets();
      flushTable();
      blocks.push({
        id: makeId(),
        kind: 'heading',
        level: headingMatch[1].length === 1 ? 1 : 2,
        text: headingMatch[2].trim(),
      });
      continue;
    }

    if (trimmed.startsWith('> ')) {
      flushPara();
      flushBullets();
      flushTable();
      blocks.push({
        id: makeId(),
        kind: 'callout',
        text: trimmed.slice(2).trim(),
      });
      continue;
    }

    const bulletMatch = trimmed.match(/^[-*+•]\s+(.+)$/);
    if (bulletMatch) {
      flushPara();
      flushTable();
      bulletBuf.push(bulletMatch[1].trim());
      continue;
    }

    if (trimmed.includes('|')) {
      // Skip pure markdown divider row |---|---|
      if (/^\|?[\s:-]+\|[\s|:-]*$/.test(trimmed)) continue;
      flushPara();
      flushBullets();
      const cleanedRow = trimmed
        .replace(/^\|/, '')
        .replace(/\|$/, '')
        .split('|')
        .map((c) => c.trim())
        .join(' | ');
      tableBuf.push(cleanedRow);
      continue;
    }

    flushBullets();
    flushTable();
    paraBuf.push(trimmed);
  }

  flushPara();
  flushBullets();
  flushTable();

  return blocks.length
    ? blocks
    : [{ id: makeId(), kind: 'paragraph', text: '' }];
}
