import { describe, expect, it } from 'vitest';
import { inpaintRgbaBuffer } from './inpaintService.js';

describe('inpaintService multi-scale diffusion', () => {
  it('fills masked watermark pixels seamlessly from surrounding uniform color', () => {
    const w = 16;
    const h = 16;
    const rgba = new Uint8ClampedArray(w * h * 4);
    const mask = new Uint8Array(w * h);

    // Fill background with soft sky blue (120, 180, 240)
    for (let i = 0; i < w * h; i++) {
      rgba[i * 4] = 120;
      rgba[i * 4 + 1] = 180;
      rgba[i * 4 + 2] = 240;
      rgba[i * 4 + 3] = 255;
    }

    // Paint a bright white watermark stamp across center 4x4 block
    for (let y = 6; y <= 9; y++) {
      for (let x = 6; x <= 9; x++) {
        const idx = y * w + x;
        rgba[idx * 4] = 255;
        rgba[idx * 4 + 1] = 255;
        rgba[idx * 4 + 2] = 255;
        mask[idx] = 255;
      }
    }

    const out = inpaintRgbaBuffer(rgba, mask, w, h);
    const centerIdx = (7 * w + 7) * 4;
    expect(Math.abs(out[centerIdx] - 120)).toBeLessThan(8);
    expect(Math.abs(out[centerIdx + 1] - 180)).toBeLessThan(8);
    expect(Math.abs(out[centerIdx + 2] - 240)).toBeLessThan(8);
  });
});
