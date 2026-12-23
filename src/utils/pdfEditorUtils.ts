import { PDFDocument, StandardFonts, rgb } from 'pdf-lib';
import { toPdfWinAnsiSafe } from './rangeUtils';

export type PdfEditorToolMode =
  | 'select'
  | 'edit-text'
  | 'add-text'
  | 'whiteout'
  | 'highlight'
  | 'draw'
  | 'rect'
  | 'ellipse'
  | 'check'
  | 'cross'
  | 'image';

export type PdfFontFamily = 'helvetica' | 'times' | 'courier';

export interface DetectedTextRun {
  id: string;
  str: string;
  /** Visual normalized coordinates [0..1] top-left origin */
  nx: number;
  ny: number;
  nw: number;
  nh: number;
  /** Font size in visual points (1 pt = 1/72 in) */
  fontPt: number;
  bold: boolean;
  italic: boolean;
}

export interface EditorTextAnnotation {
  id: string;
  kind: 'text';
  pageIndex: number;
  nx: number;
  ny: number;
  nw: number;
  nh: number;
  text: string;
  fontPt: number;
  fontFamily: PdfFontFamily;
  bold: boolean;
  italic: boolean;
  color: string;
  /** Optional background cover box (used when replacing existing PDF text) */
  coverBgColor?: string;
}

export interface EditorBoxAnnotation {
  id: string;
  kind: 'whiteout' | 'highlight' | 'rect' | 'ellipse' | 'check' | 'cross';
  pageIndex: number;
  nx: number;
  ny: number;
  nw: number;
  nh: number;
  color: string;
  strokeWidthPt?: number;
  opacity?: number;
}

export interface EditorDrawAnnotation {
  id: string;
  kind: 'draw';
  pageIndex: number;
  /** Normalized [0..1] polyline points in visual page space */
  points: { nx: number; ny: number }[];
  color: string;
  strokeWidthPt: number;
}

export interface EditorImageAnnotation {
  id: string;
  kind: 'image';
  pageIndex: number;
  nx: number;
  ny: number;
  nw: number;
  nh: number;
  dataUrl: string;
  mimeType: 'image/png' | 'image/jpeg';
}

export type PdfEditorAnnotation =
  | EditorTextAnnotation
  | EditorBoxAnnotation
  | EditorDrawAnnotation
  | EditorImageAnnotation;

export function parseHexRgb(hex: string): { r: number; g: number; b: number } {
  const clean = hex.replace('#', '').trim();
  const full =
    clean.length === 3
      ? clean
          .split('')
          .map((c) => c + c)
          .join('')
      : clean.padEnd(6, '0').slice(0, 6);
  const intVal = parseInt(full, 16);
  if (!Number.isFinite(intVal)) return { r: 0.07, g: 0.09, b: 0.15 };
  return {
    r: ((intVal >> 16) & 255) / 255,
    g: ((intVal >> 8) & 255) / 255,
    b: (intVal & 255) / 255,
  };
}

/**
 * Samples pixels along the outer edge of a normalized box from an RGBA buffer
 * and returns the bright-median backdrop hex color so replacement text covers match colored cells cleanly.
 */
export function sampleBackdropHexFromRgba(
  rgba: Uint8ClampedArray,
  imgW: number,
  imgH: number,
  nx: number,
  ny: number,
  nw: number,
  nh: number,
): string {
  if (!imgW || !imgH || rgba.length < imgW * imgH * 4) return '#FFFFFF';

  const left = Math.max(0, Math.min(imgW - 1, Math.floor(nx * imgW) - 1));
  const right = Math.max(0, Math.min(imgW - 1, Math.ceil((nx + nw) * imgW) + 1));
  const top = Math.max(0, Math.min(imgH - 1, Math.floor(ny * imgH) - 1));
  const bottom = Math.max(0, Math.min(imgH - 1, Math.ceil((ny + nh) * imgH) + 1));

  const rs: number[] = [];
  const gs: number[] = [];
  const bs: number[] = [];

  const sampleAt = (px: number, py: number) => {
    const idx = (py * imgW + px) * 4;
    if (idx < 0 || idx + 2 >= rgba.length) return;
    rs.push(rgba[idx]);
    gs.push(rgba[idx + 1]);
    bs.push(rgba[idx + 2]);
  };

  const stepX = Math.max(1, Math.floor((right - left) / 10));
  for (let x = left; x <= right; x += stepX) {
    sampleAt(x, top);
    sampleAt(x, bottom);
  }
  const midY = Math.floor((top + bottom) / 2);
  sampleAt(left, midY);
  sampleAt(right, midY);

  if (rs.length === 0) return '#FFFFFF';
  rs.sort((a, b) => a - b);
  gs.sort((a, b) => a - b);
  bs.sort((a, b) => a - b);
  const hi = Math.min(rs.length - 1, Math.floor(rs.length * 0.65));
  const toHex = (n: number) =>
    Math.max(0, Math.min(255, n)).toString(16).padStart(2, '0').toUpperCase();
  return `#${toHex(rs[hi])}${toHex(gs[hi])}${toHex(bs[hi])}`;
}

/**
 * Converts a point in visual top-left normalized page coordinates [0..1]
 * into PDF user-space bottom-left coordinates accounting for MediaBox origin & page /Rotate.
 */
export function visualNormToPdfPoint(
  nx: number,
  ny: number,
  mediaBox: { x: number; y: number; width: number; height: number },
  rotationDeg: number,
): { x: number; y: number } {
  const rot = ((rotationDeg % 360) + 360) % 360;
  let u = nx;
  let v = 1 - ny;
  if (rot === 90) {
    u = 1 - ny;
    v = 1 - nx;
  } else if (rot === 180) {
    u = 1 - nx;
    v = ny;
  } else if (rot === 270) {
    u = ny;
    v = nx;
  }
  return {
    x: mediaBox.x + u * mediaBox.width,
    y: mediaBox.y + v * mediaBox.height,
  };
}

/**
 * Converts a visual normalized rectangle (top-left origin) into PDF user-space
 * bounding box (bottom-left x, y plus positive width, height).
 */
export function visualNormToPdfRect(
  nx: number,
  ny: number,
  nw: number,
  nh: number,
  mediaBox: { x: number; y: number; width: number; height: number },
  rotationDeg: number,
): { x: number; y: number; width: number; height: number } {
  const p1 = visualNormToPdfPoint(nx, ny, mediaBox, rotationDeg);
  const p2 = visualNormToPdfPoint(nx + nw, ny + nh, mediaBox, rotationDeg);
  const x = Math.min(p1.x, p2.x);
  const y = Math.min(p1.y, p2.y);
  return {
    x,
    y,
    width: Math.abs(p2.x - p1.x),
    height: Math.abs(p2.y - p1.y),
  };
}

/**
 * Merges raw PDF.js text items on a page into clean editable line-level text runs
 * in normalized [0..1] visual coordinates.
 */
export function buildDetectedTextRuns(
  rawRuns: {
    str: string;
    x: number;
    baselineY: number;
    width: number;
    fontPt: number;
    fontName?: string;
  }[],
  viewportWidth: number,
  viewportHeight: number,
): DetectedTextRun[] {
  if (!viewportWidth || !viewportHeight) return [];
  const filtered = rawRuns
    .filter((r) => r.str.trim().length > 0 && r.fontPt > 2)
    .sort((a, b) => a.baselineY - b.baselineY || a.x - b.x);

  const merged: typeof rawRuns = [];
  for (const item of filtered) {
    const prev = merged[merged.length - 1];
    if (
      prev &&
      Math.abs(prev.baselineY - item.baselineY) <= Math.max(3, prev.fontPt * 0.35) &&
      item.x - (prev.x + prev.width) >= -prev.fontPt * 0.4 &&
      item.x - (prev.x + prev.width) <= prev.fontPt * 1.15 &&
      Math.abs(prev.fontPt - item.fontPt) <= Math.max(2, prev.fontPt * 0.25)
    ) {
      const gap = item.x - (prev.x + prev.width);
      const joiner =
        gap > prev.fontPt * 0.16 && !prev.str.endsWith(' ') && !item.str.startsWith(' ')
          ? ' '
          : '';
      prev.str += joiner + item.str;
      prev.width = Math.max(prev.width, item.x + item.width - prev.x);
      continue;
    }
    merged.push({ ...item });
  }

  return merged.map((item, idx) => {
    const padX = Math.max(2, item.fontPt * 0.12);
    const topY = Math.max(0, item.baselineY - item.fontPt * 0.92);
    const height = Math.max(item.fontPt * 1.24, 10);
    const nx = Math.max(0, (item.x - padX) / viewportWidth);
    const ny = Math.max(0, topY / viewportHeight);
    const nw = Math.min(1 - nx, Math.max(item.width + padX * 2, item.fontPt * 1.4) / viewportWidth);
    const nh = Math.min(1 - ny, height / viewportHeight);
    const fontLower = (item.fontName || '').toLowerCase();
    return {
      id: `run-${idx}-${Math.round(item.x)}-${Math.round(item.baselineY)}`,
      str: item.str,
      nx,
      ny,
      nw,
      nh,
      fontPt: Math.max(7, Math.min(72, Math.round(item.fontPt * 10) / 10)),
      bold: /bold|black|heavy|semibold|demi/.test(fontLower),
      italic: /italic|oblique/.test(fontLower),
    };
  });
}

function resolveStandardFontName(
  family: PdfFontFamily,
  bold: boolean,
  italic: boolean,
): StandardFonts {
  if (family === 'times') {
    if (bold && italic) return StandardFonts.TimesRomanBoldItalic;
    if (bold) return StandardFonts.TimesRomanBold;
    if (italic) return StandardFonts.TimesRomanItalic;
    return StandardFonts.TimesRoman;
  }
  if (family === 'courier') {
    if (bold && italic) return StandardFonts.CourierBoldOblique;
    if (bold) return StandardFonts.CourierBold;
    if (italic) return StandardFonts.CourierOblique;
    return StandardFonts.Courier;
  }
  if (bold && italic) return StandardFonts.HelveticaBoldOblique;
  if (bold) return StandardFonts.HelveticaBold;
  if (italic) return StandardFonts.HelveticaOblique;
  return StandardFonts.Helvetica;
}

async function dataUrlToBytes(dataUrl: string): Promise<Uint8Array> {
  const base64Part = dataUrl.split(',')[1] || '';
  const bin = atob(base64Part);
  const bytes = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) {
    bytes[i] = bin.charCodeAt(i);
  }
  return bytes;
}

/**
 * Applies all editor annotations onto a copy of the source PDF using pdf-lib
 * and returns the finalized binary Uint8Array.
 */
export async function exportEditedPdf(
  sourceBytes: ArrayBuffer,
  annotations: PdfEditorAnnotation[],
): Promise<Uint8Array> {
  const doc = await PDFDocument.load(sourceBytes.slice(0));
  const pages = doc.getPages();
  const fontCache = new Map<StandardFonts, Awaited<ReturnType<PDFDocument['embedFont']>>>();
  const imageCache = new Map<
    string,
    Awaited<ReturnType<PDFDocument['embedPng']>> | Awaited<ReturnType<PDFDocument['embedJpg']>>
  >();

  const getFont = async (family: PdfFontFamily, bold: boolean, italic: boolean) => {
    const key = resolveStandardFontName(family, bold, italic);
    let cached = fontCache.get(key);
    if (!cached) {
      cached = await doc.embedFont(key);
      fontCache.set(key, cached);
    }
    return cached;
  };

  for (const ann of annotations) {
    const page = pages[ann.pageIndex];
    if (!page) continue;
    const mediaBox = page.getMediaBox();
    const rotation = page.getRotation().angle;

    if (
      ann.kind === 'whiteout' ||
      ann.kind === 'highlight' ||
      ann.kind === 'rect' ||
      ann.kind === 'ellipse' ||
      ann.kind === 'check' ||
      ann.kind === 'cross'
    ) {
      const box = visualNormToPdfRect(ann.nx, ann.ny, ann.nw, ann.nh, mediaBox, rotation);
      const c = parseHexRgb(ann.color);
      const thick = ann.strokeWidthPt ?? 1.8;

      if (ann.kind === 'rect') {
        page.drawRectangle({
          x: box.x,
          y: box.y,
          width: box.width,
          height: box.height,
          borderColor: rgb(c.r, c.g, c.b),
          borderWidth: thick,
        });
      } else if (ann.kind === 'ellipse') {
        page.drawEllipse({
          x: box.x + box.width / 2,
          y: box.y + box.height / 2,
          xScale: Math.max(2, box.width / 2),
          yScale: Math.max(2, box.height / 2),
          borderColor: rgb(c.r, c.g, c.b),
          borderWidth: thick,
        });
      } else if (ann.kind === 'check') {
        const p1 = visualNormToPdfPoint(ann.nx + ann.nw * 0.16, ann.ny + ann.nh * 0.54, mediaBox, rotation);
        const p2 = visualNormToPdfPoint(ann.nx + ann.nw * 0.42, ann.ny + ann.nh * 0.82, mediaBox, rotation);
        const p3 = visualNormToPdfPoint(ann.nx + ann.nw * 0.86, ann.ny + ann.nh * 0.2, mediaBox, rotation);
        page.drawLine({ start: p1, end: p2, thickness: thick, color: rgb(c.r, c.g, c.b) });
        page.drawLine({ start: p2, end: p3, thickness: thick, color: rgb(c.r, c.g, c.b) });
      } else if (ann.kind === 'cross') {
        const tl = visualNormToPdfPoint(ann.nx + ann.nw * 0.18, ann.ny + ann.nh * 0.18, mediaBox, rotation);
        const br = visualNormToPdfPoint(ann.nx + ann.nw * 0.82, ann.ny + ann.nh * 0.82, mediaBox, rotation);
        const tr = visualNormToPdfPoint(ann.nx + ann.nw * 0.82, ann.ny + ann.nh * 0.18, mediaBox, rotation);
        const bl = visualNormToPdfPoint(ann.nx + ann.nw * 0.18, ann.ny + ann.nh * 0.82, mediaBox, rotation);
        page.drawLine({ start: tl, end: br, thickness: thick, color: rgb(c.r, c.g, c.b) });
        page.drawLine({ start: tr, end: bl, thickness: thick, color: rgb(c.r, c.g, c.b) });
      } else {
        page.drawRectangle({
          x: box.x,
          y: box.y,
          width: box.width,
          height: box.height,
          color: rgb(c.r, c.g, c.b),
          opacity: ann.kind === 'highlight' ? (ann.opacity ?? 0.34) : 1,
        });
      }
      continue;
    }

    if (ann.kind === 'draw') {
      if (ann.points.length < 2) continue;
      const c = parseHexRgb(ann.color);
      for (let i = 1; i < ann.points.length; i++) {
        const a = visualNormToPdfPoint(ann.points[i - 1].nx, ann.points[i - 1].ny, mediaBox, rotation);
        const b = visualNormToPdfPoint(ann.points[i].nx, ann.points[i].ny, mediaBox, rotation);
        page.drawLine({
          start: a,
          end: b,
          thickness: ann.strokeWidthPt,
          color: rgb(c.r, c.g, c.b),
        });
      }
      continue;
    }

    if (ann.kind === 'image') {
      let embedded = imageCache.get(ann.dataUrl);
      if (!embedded) {
        const imgBytes = await dataUrlToBytes(ann.dataUrl);
        embedded =
          ann.mimeType === 'image/png'
            ? await doc.embedPng(imgBytes)
            : await doc.embedJpg(imgBytes);
        imageCache.set(ann.dataUrl, embedded);
      }
      const box = visualNormToPdfRect(ann.nx, ann.ny, ann.nw, ann.nh, mediaBox, rotation);
      page.drawImage(embedded, {
        x: box.x,
        y: box.y,
        width: Math.max(4, box.width),
        height: Math.max(4, box.height),
      });
      continue;
    }

    if (ann.kind === 'text') {
      const box = visualNormToPdfRect(ann.nx, ann.ny, ann.nw, ann.nh, mediaBox, rotation);
      if (ann.coverBgColor) {
        const bg = parseHexRgb(ann.coverBgColor);
        page.drawRectangle({
          x: box.x,
          y: box.y,
          width: Math.max(8, box.width),
          height: Math.max(ann.fontPt * 1.15, box.height),
          color: rgb(bg.r, bg.g, bg.b),
        });
      }

      const font = await getFont(ann.fontFamily, ann.bold, ann.italic);
      const tc = parseHexRgb(ann.color);
      const lines = (ann.text || '').split(/\r?\n/);
      const lineStep = ann.fontPt * 1.2;

      for (let li = 0; li < lines.length; li++) {
        const safeLine = toPdfWinAnsiSafe(lines[li]);
        if (!safeLine) continue;
        const lineNy =
          ann.ny +
          (li * lineStep + ann.fontPt * 0.92) /
            (rotation % 180 === 90 ? mediaBox.width : mediaBox.height);
        const origin = visualNormToPdfPoint(ann.nx + 0.002, lineNy, mediaBox, rotation);
        page.drawText(safeLine, {
          x: origin.x,
          y: origin.y,
          size: ann.fontPt,
          font,
          color: rgb(tc.r, tc.g, tc.b),
        });
      }
    }
  }

  return doc.save({ useObjectStreams: true });
}
