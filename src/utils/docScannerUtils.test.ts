import { describe, expect, it } from 'vitest';
import {
  detectDocumentQuadFromRgba,
  enhanceDocumentRgba,
  warpPerspectiveRgba,
} from './docScannerUtils';

describe('docScannerUtils perspective warp & enhancement', () => {
  it('detects bright document sheet corners against darker desk background', () => {
    const w = 120;
    const h = 160;
    const rgba = new Uint8ClampedArray(w * h * 4);
    for (let y = 0; y < h; y++) {
      for (let x = 0; x < w; x++) {
        const o = (y * w + x) * 4;
        const inSheet = x >= 18 && x <= 102 && y >= 20 && y <= 140;
        const val = inSheet ? 242 : 34;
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
        // Trapezoid inside dark surround: top width 20..80 at y=10, bottom width 10..90 at y=90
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
    // Corner and center pixels inside rectified output must all belong to sheet (~235), not dark background (~15)
    const centerIdx = (Math.floor(out.height / 2) * out.width + Math.floor(out.width / 2)) * 4;
    const topLeftCornerIdx = (2 * out.width + 2) * 4;
    expect(out.rgba[centerIdx]).toBeGreaterThan(210);
    expect(out.rgba[topLeftCornerIdx]).toBeGreaterThan(200);
  });

  it('produces crisp white paper and dark text in bw adaptive scan under uneven lighting', () => {
    const w = 90;
    const h = 90;
    const rgba = new Uint8ClampedArray(w * h * 4);
    for (let y = 0; y < h; y++) {
      for (let x = 0; x < w; x++) {
        const o = (y * w + x) * 4;
        // Paper shaded left-to-right (120 -> 240) with a dark horizontal ink stripe at y=44..47
        const paperBase = 120 + Math.round((x / w) * 120);
        const isInk = y >= 44 && y <= 47 && x >= 15 && x <= 75;
        const val = isInk ? 35 : paperBase;
        rgba[o] = val;
        rgba[o + 1] = val;
        rgba[o + 2] = val;
        rgba[o + 3] = 255;
      }
    }

    enhanceDocumentRgba(rgba, w, h, 'bw', 60, 35);
    const leftPaperIdx = (15 * w + 10) * 4;
    const rightPaperIdx = (15 * w + 80) * 4;
    const inkIdx = (45 * w + 45) * 4;

    expect(rgba[leftPaperIdx]).toBeGreaterThan(220);
    expect(rgba[rightPaperIdx]).toBeGreaterThan(220);
    expect(rgba[inkIdx]).toBeLessThan(60);
  });
});
