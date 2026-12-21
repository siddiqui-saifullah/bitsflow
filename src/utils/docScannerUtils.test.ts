import { describe, expect, it } from 'vitest';
import {
  detectDocumentQuadFromRgba,
  enhanceDocumentRgba,
  orderQuadCorners,
  warpPerspectiveRgba,
} from './docScannerUtils';

describe('docScannerUtils perspective warp & enhancement', () => {
  it('orders unordered quad corners cleanly into TL, TR, BR, BL', () => {
    const ordered = orderQuadCorners([
      { x: 0.9, y: 0.85 },
      { x: 0.12, y: 0.1 },
      { x: 0.1, y: 0.88 },
      { x: 0.88, y: 0.14 },
    ]);
    expect(ordered[0].x).toBeCloseTo(0.12, 2);
    expect(ordered[0].y).toBeCloseTo(0.1, 2);
    expect(ordered[1].x).toBeCloseTo(0.88, 2);
    expect(ordered[2].y).toBeCloseTo(0.85, 2);
    expect(ordered[3].x).toBeCloseTo(0.1, 2);
  });

  it('detects bright document sheet corners with internal dark text against darker desk', () => {
    const w = 140;
    const h = 180;
    const rgba = new Uint8ClampedArray(w * h * 4);
    for (let y = 0; y < h; y++) {
      for (let x = 0; x < w; x++) {
        const o = (y * w + x) * 4;
        const inSheet = x >= 20 && x <= 118 && y >= 22 && y <= 156;
        const isDarkPara = inSheet && x >= 35 && x <= 105 && y >= 65 && y <= 95;
        const val = !inSheet ? 38 : isDarkPara ? 52 : 244;
        rgba[o] = val;
        rgba[o + 1] = val;
        rgba[o + 2] = val;
        rgba[o + 3] = 255;
      }
    }

    const quad = detectDocumentQuadFromRgba(rgba, w, h);
    expect(quad[0].x).toBeGreaterThan(0.1);
    expect(quad[0].x).toBeLessThan(0.22);
    expect(quad[0].y).toBeGreaterThan(0.08);
    expect(quad[0].y).toBeLessThan(0.18);
    expect(quad[2].x).toBeGreaterThan(0.78);
    expect(quad[2].y).toBeGreaterThan(0.8);
  });

  it('rectifies skewed trapezoidal corners into clean rectangular RGBA buffer', () => {
    const w = 100;
    const h = 100;
    const rgba = new Uint8ClampedArray(w * h * 4);
    for (let y = 0; y < h; y++) {
      for (let x = 0; x < w; x++) {
        const o = (y * w + x) * 4;
        const t = (y - 10) / 80;
        const left = 20 - 10 * t;
        const right = 80 + 10 * t;
        const inside = y >= 10 && y <= 90 && x >= left && x <= right;
        const val = inside ? 235 : 15;
        rgba[o] = val;
        rgba[o + 1] = val;
        rgba[o + 2] = val;
        rgba[o + 3] = 255;
      }
    }

    const out = warpPerspectiveRgba(
      rgba,
      w,
      h,
      [
        { x: 0.22, y: 0.12 },
        { x: 0.78, y: 0.12 },
        { x: 0.88, y: 0.88 },
        { x: 0.12, y: 0.88 },
      ],
      400,
    );

    expect(out.width).toBeGreaterThan(40);
    expect(out.height).toBeGreaterThan(40);
    const centerIdx = (Math.floor(out.height / 2) * out.width + Math.floor(out.width / 2)) * 4;
    const topLeftCornerIdx = (2 * out.width + 2) * 4;
    expect(out.rgba[centerIdx]).toBeGreaterThan(210);
    expect(out.rgba[topLeftCornerIdx]).toBeGreaterThan(200);
  });

  it('produces crisp white paper and dark text in bw and magic filters under uneven lighting', () => {
    const w = 90;
    const h = 90;
    const makeShadedDoc = () => {
      const buf = new Uint8ClampedArray(w * h * 4);
      for (let y = 0; y < h; y++) {
        for (let x = 0; x < w; x++) {
          const o = (y * w + x) * 4;
          const paperBase = 120 + Math.round((x / w) * 120);
          const isInk = y >= 44 && y <= 47 && x >= 15 && x <= 75;
          const val = isInk ? 35 : paperBase;
          buf[o] = val;
          buf[o + 1] = val;
          buf[o + 2] = val;
          buf[o + 3] = 255;
        }
      }
      return buf;
    };

    const bwBuf = makeShadedDoc();
    enhanceDocumentRgba(bwBuf, w, h, 'bw', 60, 35);
    expect(bwBuf[(15 * w + 10) * 4]).toBeGreaterThan(220);
    expect(bwBuf[(15 * w + 80) * 4]).toBeGreaterThan(220);
    expect(bwBuf[(45 * w + 45) * 4]).toBeLessThan(60);

    const magicBuf = makeShadedDoc();
    enhanceDocumentRgba(magicBuf, w, h, 'magic', 60, 35);
    expect(magicBuf[(15 * w + 10) * 4]).toBeGreaterThan(225);
    expect(magicBuf[(45 * w + 45) * 4]).toBeLessThan(110);
  });

  it('recognizes white-on-white outlined sheets via directional Hough line intersection', () => {
    const w = 140;
    const h = 160;
    const rgba = new Uint8ClampedArray(w * h * 4);
    for (let y = 0; y < h; y++) {
      for (let x = 0; x < w; x++) {
        const o = (y * w + x) * 4;
        // Paper and white desk share identical luminance ~245, only thin shadow border lines at x=22..118, y=24..136
        const onBorder =
          (x >= 21 && x <= 23 && y >= 24 && y <= 136) ||
          (x >= 117 && x <= 119 && y >= 24 && y <= 136) ||
          (y >= 23 && y <= 25 && x >= 22 && x <= 118) ||
          (y >= 135 && y <= 137 && x >= 22 && x <= 118);
        const val = onBorder ? 120 : 244;
        rgba[o] = val;
        rgba[o + 1] = val;
        rgba[o + 2] = val;
        rgba[o + 3] = 255;
      }
    }

    const quad = detectDocumentQuadFromRgba(rgba, w, h);
    expect(quad[0].x).toBeGreaterThan(0.11);
    expect(quad[0].x).toBeLessThan(0.22);
    expect(quad[0].y).toBeGreaterThan(0.11);
    expect(quad[0].y).toBeLessThan(0.22);
    expect(quad[2].x).toBeGreaterThan(0.76);
    expect(quad[2].y).toBeGreaterThan(0.78);
  });
});
