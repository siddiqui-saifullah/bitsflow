export interface AlphaBounds {
  x: number;
  y: number;
  width: number;
  height: number;
}

/**
 * Computes the tight bounding box around non-transparent pixels in an RGBA buffer,
 * adding an optional margin (in pixels) for clean Auto-Crop cutouts.
 */
export function computeAlphaBoundingBox(
  rgba: Uint8ClampedArray,
  width: number,
  height: number,
  alphaThreshold = 14,
  paddingPx = 10,
): AlphaBounds {
  if (!width || !height || rgba.length < width * height * 4) {
    return { x: 0, y: 0, width: Math.max(1, width), height: Math.max(1, height) };
  }

  let minX = width;
  let minY = height;
  let maxX = -1;
  let maxY = -1;

  for (let y = 0; y < height; y++) {
    const rowOffset = y * width * 4;
    for (let x = 0; x < width; x++) {
      const a = rgba[rowOffset + x * 4 + 3];
      if (a >= alphaThreshold) {
        if (x < minX) minX = x;
        if (x > maxX) maxX = x;
        if (y < minY) minY = y;
        if (y > maxY) maxY = y;
      }
    }
  }

  if (maxX < minX || maxY < minY) {
    return { x: 0, y: 0, width, height };
  }

  const x = Math.max(0, minX - paddingPx);
  const y = Math.max(0, minY - paddingPx);
  const right = Math.min(width, maxX + 1 + paddingPx);
  const bottom = Math.min(height, maxY + 1 + paddingPx);

  return {
    x,
    y,
    width: Math.max(1, right - x),
    height: Math.max(1, bottom - y),
  };
}

/**
 * Removes uniform outer backgrounds (white studio, infographic posters, UI cards, logos)
 * using border-seeded BFS flood-fill + anti-aliased edge smoothing. When `eraseEnclosedHoles`
 * is true, also clears trapped enclosed regions matching the outer backdrop color (such as
 * inside letters 'o', 'B', 'A', 'e', 'g').
 */
export function removeUniformBackdropRgba(
  rgbaInput: Uint8ClampedArray,
  width: number,
  height: number,
  tolerance = 28,
  eraseEnclosedHoles = false,
): Uint8ClampedArray {
  const total = width * height;
  const out = new Uint8ClampedArray(rgbaInput);
  if (!width || !height || out.length < total * 4) return out;

  // Sample 4 corners to determine dominant outer backdrop RGB
  const cornerIdx = [
    0,
    Math.max(0, width - 1),
    Math.max(0, (height - 1) * width),
    Math.max(0, total - 1),
  ];
  let rSum = 0;
  let gSum = 0;
  let bSum = 0;
  let validCorners = 0;
  for (const idx of cornerIdx) {
    if (out[idx * 4 + 3] < 20) continue;
    rSum += out[idx * 4];
    gSum += out[idx * 4 + 1];
    bSum += out[idx * 4 + 2];
    validCorners++;
  }
  if (validCorners === 0) return out;

  const refR = Math.round(rSum / validCorners);
  const refG = Math.round(gSum / validCorners);
  const refB = Math.round(bSum / validCorners);

  const hardTolSq = (tolerance * 1.732) ** 2;
  const softTolSq = ((tolerance + 14) * 1.732) ** 2;

  const visited = new Uint8Array(total);
  const bgRemoved = new Uint8Array(total);
  const queue = new Int32Array(total);
  let head = 0;
  let tail = 0;

  const tryPushBorder = (idx: number) => {
    if (visited[idx]) return;
    visited[idx] = 1;
    const off = idx * 4;
    if (out[off + 3] < 16) {
      bgRemoved[idx] = 1;
      queue[tail++] = idx;
      return;
    }
    const dr = out[off] - refR;
    const dg = out[off + 1] - refG;
    const db = out[off + 2] - refB;
    if (dr * dr + dg * dg + db * db <= hardTolSq) {
      bgRemoved[idx] = 1;
      out[off + 3] = 0;
      queue[tail++] = idx;
    }
  };

  for (let x = 0; x < width; x++) {
    tryPushBorder(x);
    tryPushBorder((height - 1) * width + x);
  }
  for (let y = 1; y < height - 1; y++) {
    tryPushBorder(y * width);
    tryPushBorder(y * width + (width - 1));
  }

  while (head < tail) {
    const idx = queue[head++];
    const x = idx % width;
    const y = (idx - x) / width;

    const neighbors = [
      x > 0 ? idx - 1 : -1,
      x + 1 < width ? idx + 1 : -1,
      y > 0 ? idx - width : -1,
      y + 1 < height ? idx + width : -1,
    ];

    for (const nIdx of neighbors) {
      if (nIdx < 0 || visited[nIdx]) continue;
      visited[nIdx] = 1;
      const off = nIdx * 4;
      if (out[off + 3] < 16) {
        bgRemoved[nIdx] = 1;
        queue[tail++] = nIdx;
        continue;
      }
      const dr = out[off] - refR;
      const dg = out[off + 1] - refG;
      const db = out[off + 2] - refB;
      const distSq = dr * dr + dg * dg + db * db;
      if (distSq <= hardTolSq) {
        bgRemoved[nIdx] = 1;
        out[off + 3] = 0;
        queue[tail++] = nIdx;
      } else if (distSq <= softTolSq) {
        // Smoothly anti-alias boundary fringe adjacent to removed background
        const t = (Math.sqrt(distSq) - Math.sqrt(hardTolSq)) / Math.max(1, Math.sqrt(softTolSq) - Math.sqrt(hardTolSq));
        out[off + 3] = Math.min(out[off + 3], Math.round(t * 255));
      }
    }
  }

  if (eraseEnclosedHoles) {
    // Clear enclosed regions (e.g. inside 'o', 'B', 'A') matching the sampled backdrop RGB
    for (let i = 0; i < total; i++) {
      if (bgRemoved[i]) continue;
      const off = i * 4;
      if (out[off + 3] < 16) continue;
      const dr = out[off] - refR;
      const dg = out[off + 1] - refG;
      const db = out[off + 2] - refB;
      const distSq = dr * dr + dg * dg + db * db;
      if (distSq <= hardTolSq) {
        out[off + 3] = 0;
      } else if (distSq <= softTolSq) {
        const t =
          (Math.sqrt(distSq) - Math.sqrt(hardTolSq)) /
          Math.max(1, Math.sqrt(softTolSq) - Math.sqrt(hardTolSq));
        out[off + 3] = Math.min(out[off + 3], Math.round(t * 255));
      }
    }
  }

  return out;
}
