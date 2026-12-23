import { describe, expect, it } from 'vitest';
import { inpaintRgbaLocal } from './inpaintUtils';

describe('inpaintUtils', () => {
  it('restores masked regions smoothly from neighboring gradient pixels', () => {
    const w = 14;
    const h = 14;
    const rgba = new Uint8ClampedArray(w * h * 4);
    const mask = new Uint8Array(w * h);

    for (let i = 0; i < w * h; i++) {
      rgba[i * 4] = 80;
      rgba[i * 4 + 1] = 140;
      rgba[i * 4 + 2] = 200;
      rgba[i * 4 + 3] = 255;
    }

    for (let y = 5; y <= 8; y++) {
      for (let x = 5; x <= 8; x++) {
        const idx = y * w + x;
        rgba[idx * 4] = 255;
        rgba[idx * 4 + 1] = 0;
        rgba[idx * 4 + 2] = 0;
        mask[idx] = 255;
      }
    }

    const out = inpaintRgbaLocal(rgba, mask, w, h);
    const p = (6 * w + 6) * 4;
    expect(Math.abs(out[p] - 80)).toBeLessThan(8);
    expect(Math.abs(out[p + 1] - 140)).toBeLessThan(8);
    expect(Math.abs(out[p + 2] - 200)).toBeLessThan(8);
  });
});
