import { describe, expect, it } from 'vitest';
import { outputScoresToAlphaMask, rgbToNchwFloatTensor } from './bgRemoverService.js';

describe('bgRemoverService tensor helpers', () => {
  it('converts interleaved RGB bytes into normalized planar NCHW tensor layout', () => {
    const rgb = new Uint8Array([
      255, 0, 128, // pixel 0
      0, 255, 64,  // pixel 1
    ]);
    const tensor = rgbToNchwFloatTensor(rgb, 2, 1, [0.5, 0.5, 0.5], [0.5, 0.5, 0.5]);

    expect(tensor.length).toBe(6);
    // R channel: [ (1-0.5)/0.5 = 1, (0-0.5)/0.5 = -1 ]
    expect(tensor[0]).toBeCloseTo(1, 5);
    expect(tensor[1]).toBeCloseTo(-1, 5);
    // G channel: [ -1, 1 ]
    expect(tensor[2]).toBeCloseTo(-1, 5);
    expect(tensor[3]).toBeCloseTo(1, 5);
  });

  it('normalizes score maps cleanly into 0..255 alpha bytes', () => {
    const scores = new Float32Array([-2, 0, 2, 4]);
    const mask = outputScoresToAlphaMask(scores);
    expect(mask[0]).toBe(0);
    expect(mask[3]).toBe(255);
    expect(mask[2]).toBeGreaterThan(mask[1]);
  });
});
