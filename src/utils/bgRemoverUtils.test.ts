import { describe, expect, it } from 'vitest';
import { computeAlphaBoundingBox, removeUniformBackdropRgba } from './bgRemoverUtils';

describe('bgRemoverUtils', () => {
  it('computes tight subject bounds cleanly around non-transparent pixels', () => {
    const w = 10;
    const h = 10;
    const rgba = new Uint8ClampedArray(w * h * 4);
    for (let y = 3; y <= 5; y++) {
      for (let x = 4; x <= 6; x++) {
        const idx = (y * w + x) * 4;
        rgba[idx + 3] = 255;
      }
    }

    expect(computeAlphaBoundingBox(rgba, w, h, 14, 1)).toEqual({
      x: 3,
      y: 2,
      width: 5,
      height: 5,
    });
  });

  it('falls back to full canvas dimensions if image is completely transparent', () => {
    const rgba = new Uint8ClampedArray(8 * 6 * 4);
    expect(computeAlphaBoundingBox(rgba, 8, 6, 14, 2)).toEqual({
      x: 0,
      y: 0,
      width: 8,
      height: 6,
    });
  });

  it('erases outer uniform backdrop via border BFS while keeping interior white cards 100% solid', () => {
    const w = 10;
    const h = 10;
    const rgba = new Uint8ClampedArray(w * h * 4);
    // Entire image white (255,255,255)
    for (let i = 0; i < w * h; i++) {
      rgba[i * 4] = 255;
      rgba[i * 4 + 1] = 255;
      rgba[i * 4 + 2] = 255;
      rgba[i * 4 + 3] = 255;
    }
    // Draw a closed dark border rectangle from (2,2) to (7,7) keeping white inside!
    for (let y = 2; y <= 7; y++) {
      for (let x = 2; x <= 7; x++) {
        if (x === 2 || x === 7 || y === 2 || y === 7) {
          const idx = (y * w + x) * 4;
          rgba[idx] = 20;
          rgba[idx + 1] = 30;
          rgba[idx + 2] = 90;
        }
      }
    }

    const out = removeUniformBackdropRgba(rgba, w, h, 24, false);
    // Outer corner pixel must be transparent
    expect(out[3]).toBe(0);
    // Interior white pixel inside bordered box at (4,4) must stay completely solid 255!
    expect(out[(4 * w + 4) * 4 + 3]).toBe(255);

    const outHoles = removeUniformBackdropRgba(rgba, w, h, 24, true);
    expect(outHoles[3]).toBe(0);
    expect(outHoles[(4 * w + 4) * 4 + 3]).toBe(0);
    // Closed dark stroke itself at (2,2) stays solid 255
    expect(outHoles[(2 * w + 2) * 4 + 3]).toBe(255);
  });
});
