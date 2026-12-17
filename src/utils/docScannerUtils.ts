import {
  canvasToBlobAny,
  createWorkCanvas,
  decodeBlobToSource,
  getWorkContext2d,
  WorkCanvas,
} from './canvasRuntime';
import { WORKSPACE_LIMITS } from './limits';

export interface DocCornerPoint {
  x: number; // Normalized [0..1]
  y: number; // Normalized [0..1]
}

export type DocQuad = [
  DocCornerPoint, // Top-Left
  DocCornerPoint, // Top-Right
  DocCornerPoint, // Bottom-Right
  DocCornerPoint, // Bottom-Left
];

export type DocScanFilter = 'original' | 'magic' | 'grayscale' | 'bw';

export interface DocProcessOptions {
  quad: DocQuad;
  rotationDeg: 0 | 90 | 180 | 270;
  filter: DocScanFilter;
  contrast: number; // 0..100 (default 55)
  sharpen: number; // 0..100 (default 35)
  maxOutputDim?: number;
  mimeType?: 'image/jpeg' | 'image/png';
  quality?: number;
}

export interface DocProcessResult {
  blob: Blob;
  width: number;
  height: number;
}

export const DEFAULT_DOC_QUAD: DocQuad = [
  { x: 0.05, y: 0.05 },
  { x: 0.95, y: 0.05 },
  { x: 0.95, y: 0.95 },
  { x: 0.05, y: 0.95 },
];

export function orderQuadCorners(points: DocCornerPoint[]): DocQuad {
  if (points.length !== 4) return DEFAULT_DOC_QUAD;
  // Sort by y first, then split top two & bottom two cleanly, or use centroid angle
  const cx = points.reduce((s, p) => s + p.x, 0) / 4;
  const cy = points.reduce((s, p) => s + p.y, 0) / 4;
  const tl =
    points.reduce((best, p) => (p.x + p.y < best.x + best.y ? p : best), points[0]);
  const br =
    points.reduce((best, p) => (p.x + p.y > best.x + best.y ? p : best), points[0]);
  const remaining = points.filter((p) => p !== tl && p !== br);
  if (remaining.length < 2) {
    // Fallback angular sort around centroid
    const sorted = [...points].sort(
      (a, b) => Math.atan2(a.y - cy, a.x - cx) - Math.atan2(b.y - cy, b.x - cx),
    );
    return [sorted[0], sorted[1], sorted[2], sorted[3]];
  }
  const [a, b] = remaining;
  const tr = a.x - a.y >= b.x - b.y ? a : b;
  const bl = tr === a ? b : a;
  return [tl, tr, br, bl].map((p) => ({
    x: Math.max(0, Math.min(1, p.x)),
    y: Math.max(0, Math.min(1, p.y)),
  })) as DocQuad;
}

/**
 * Estimates the normalized 4 corners [TL, TR, BR, BL] of a paper document
 * inside a raw RGBA image using Otsu luminance-chroma foreground separation,
 * connected-component filtering, and Sobel edge fallback.
 */
export function detectDocumentQuadFromRgba(
  rgba: Uint8ClampedArray,
  width: number,
  height: number,
): DocQuad {
  if (width < 24 || height < 24) return DEFAULT_DOC_QUAD;

  const total = width * height;
  const score = new Uint8Array(total);
  const lum = new Uint8Array(total);

  for (let i = 0; i < total; i++) {
    const o = i * 4;
    const r = rgba[o];
    const g = rgba[o + 1];
    const b = rgba[o + 2];
    const y = Math.round(0.299 * r + 0.587 * g + 0.114 * b);
    const maxC = Math.max(r, g, b);
    const minC = Math.min(r, g, b);
    const chroma = maxC - minC;
    lum[i] = y;
    // Paper favors higher luminance and lower saturation than dark/colored backgrounds
    score[i] = Math.max(0, Math.min(255, Math.round(y - 0.3 * chroma)));
  }

  // Compute Otsu threshold on score histogram
  const hist = new Int32Array(256);
  for (let i = 0; i < total; i++) hist[score[i]]++;

  let sumAll = 0;
  for (let t = 0; t < 256; t++) sumAll += t * hist[t];

  let sumB = 0;
  let wB = 0;
  let maxVar = -1;
  let otsuT = 128;
  for (let t = 0; t < 256; t++) {
    wB += hist[t];
    if (wB === 0) continue;
    const wF = total - wB;
    if (wF === 0) break;
    sumB += t * hist[t];
    const mB = sumB / wB;
    const mF = (sumAll - sumB) / wF;
    const between = wB * wF * (mB - mF) * (mB - mF);
    if (between > maxVar) {
      maxVar = between;
      otsuT = t;
    }
  }

  // Build binary foreground mask (Otsu partitions background <= otsuT, foreground > otsuT)
  const rawMask = new Uint8Array(total);
  for (let i = 0; i < total; i++) {
    rawMask[i] = score[i] > otsuT ? 1 : 0;
  }

  const mask = new Uint8Array(total);
  for (let y = 1; y < height - 1; y++) {
    const row = y * width;
    for (let x = 1; x < width - 1; x++) {
      const idx = row + x;
      const sum =
        rawMask[idx - width - 1] +
        rawMask[idx - width] +
        rawMask[idx - width + 1] +
        rawMask[idx - 1] +
        rawMask[idx] +
        rawMask[idx + 1] +
        rawMask[idx + width - 1] +
        rawMask[idx + width] +
        rawMask[idx + width + 1];
      mask[idx] = sum >= 5 ? 1 : 0;
    }
  }

  // Find connected component containing most pixels inside central 40% box
  const visited = new Uint8Array(total);
  const stack = new Int32Array(total);
  let bestPixels: number[] | null = null;
  let bestCenterScore = 0;

  const cxMin = Math.floor(width * 0.25);
  const cxMax = Math.ceil(width * 0.75);
  const cyMin = Math.floor(height * 0.25);
  const cyMax = Math.ceil(height * 0.75);

  for (let startY = 1; startY < height - 1; startY += 2) {
    for (let startX = 1; startX < width - 1; startX += 2) {
      const startIdx = startY * width + startX;
      if (!mask[startIdx] || visited[startIdx]) continue;

      let sp = 0;
      stack[sp++] = startIdx;
      visited[startIdx] = 1;
      const comp: number[] = [];
      let inCenter = 0;

      while (sp > 0) {
        const cur = stack[--sp];
        comp.push(cur);
        const cy = Math.floor(cur / width);
        const cx = cur - cy * width;
        if (cx >= cxMin && cx <= cxMax && cy >= cyMin && cy <= cyMax) {
          inCenter++;
        }

        const nbs = [cur - 1, cur + 1, cur - width, cur + width];
        for (let k = 0; k < 4; k++) {
          const nb = nbs[k];
          if (nb >= 0 && nb < total && mask[nb] && !visited[nb]) {
            visited[nb] = 1;
            stack[sp++] = nb;
          }
        }
      }

      const areaRatio = comp.length / total;
      if (areaRatio >= 0.1 && areaRatio <= 0.93 && inCenter > bestCenterScore) {
        bestCenterScore = inCenter;
        bestPixels = comp;
      }
    }
  }

  if (bestPixels && bestPixels.length > 0) {
    let tl = bestPixels[0];
    let tr = bestPixels[0];
    let br = bestPixels[0];
    let bl = bestPixels[0];
    let bestTl = Infinity;
    let bestTr = -Infinity;
    let bestBr = -Infinity;
    let bestBl = -Infinity;

    for (let i = 0; i < bestPixels.length; i++) {
      const idx = bestPixels[i];
      const py = Math.floor(idx / width);
      const px = idx - py * width;
      const sum = px + py;
      const diff = px - py;
      if (sum < bestTl) {
        bestTl = sum;
        tl = idx;
      }
      if (diff > bestTr) {
        bestTr = diff;
        tr = idx;
      }
      if (sum > bestBr) {
        bestBr = sum;
        br = idx;
      }
      if (-diff > bestBl) {
        bestBl = -diff;
        bl = idx;
      }
    }

    const toPt = (idx: number): DocCornerPoint => {
      const py = Math.floor(idx / width);
      const px = idx - py * width;
      return {
        x: Math.max(0.01, Math.min(0.99, px / (width - 1))),
        y: Math.max(0.01, Math.min(0.99, py / (height - 1))),
      };
    };

    const candidate: DocQuad = [toPt(tl), toPt(tr), toPt(br), toPt(bl)];
    const area = quadAreaNormalized(candidate);
    if (area >= 0.1) {
      return candidate;
    }
  }

  return DEFAULT_DOC_QUAD;
}

export function quadAreaNormalized(q: DocQuad): number {
  let s = 0;
  for (let i = 0; i < 4; i++) {
    const a = q[i];
    const b = q[(i + 1) % 4];
    s += a.x * b.y - b.x * a.y;
  }
  return Math.abs(s) * 0.5;
}

/**
 * Solves the 3x3 inverse projective homography matrix H mapping destination
 * rectangle (outW x outH) pixels back into source pixel coordinates.
 */
export function solveInverseHomography(
  srcPts: [DocCornerPoint, DocCornerPoint, DocCornerPoint, DocCornerPoint],
  outW: number,
  outH: number,
): Float64Array {
  const dstPts: [number, number][] = [
    [0, 0],
    [outW - 1, 0],
    [outW - 1, outH - 1],
    [0, outH - 1],
  ];

  // Build 8x9 augmented linear system A * h = b
  const A: number[][] = [];
  for (let i = 0; i < 4; i++) {
    const [u, v] = dstPts[i];
    const { x, y } = srcPts[i];
    A.push([u, v, 1, 0, 0, 0, -u * x, -v * x, x]);
    A.push([0, 0, 0, u, v, 1, -u * y, -v * y, y]);
  }

  // Gaussian elimination with partial pivoting
  for (let col = 0; col < 8; col++) {
    let pivotRow = col;
    let pivotVal = Math.abs(A[col][col]);
    for (let r = col + 1; r < 8; r++) {
      const v = Math.abs(A[r][col]);
      if (v > pivotVal) {
        pivotVal = v;
        pivotRow = r;
      }
    }
    if (pivotRow !== col) {
      const tmp = A[col];
      A[col] = A[pivotRow];
      A[pivotRow] = tmp;
    }
    const diag = A[col][col] || 1e-12;
    for (let c = col; c < 9; c++) A[col][c] /= diag;

    for (let r = 0; r < 8; r++) {
      if (r === col) continue;
      const factor = A[r][col];
      if (factor === 0) continue;
      for (let c = col; c < 9; c++) {
        A[r][c] -= factor * A[col][c];
      }
    }
  }

  return Float64Array.from([
    A[0][8],
    A[1][8],
    A[2][8],
    A[3][8],
    A[4][8],
    A[5][8],
    A[6][8],
    A[7][8],
  ]);
}

/**
 * Warps a quadrilateral region from source RGBA pixels into a rectified
 * rectangular RGBA output buffer using inverse projective mapping & bilinear filtering.
 */
export function warpPerspectiveRgba(
  srcRgba: Uint8ClampedArray,
  srcW: number,
  srcH: number,
  quad: DocQuad,
  maxOutDim = 2200,
): { rgba: Uint8ClampedArray; width: number; height: number } {
  const pxQuad = quad.map((p) => ({
    x: p.x * (srcW - 1),
    y: p.y * (srcH - 1),
  })) as [DocCornerPoint, DocCornerPoint, DocCornerPoint, DocCornerPoint];

  const topW = Math.hypot(pxQuad[1].x - pxQuad[0].x, pxQuad[1].y - pxQuad[0].y);
  const botW = Math.hypot(pxQuad[2].x - pxQuad[3].x, pxQuad[2].y - pxQuad[3].y);
  const leftH = Math.hypot(pxQuad[3].x - pxQuad[0].x, pxQuad[3].y - pxQuad[0].y);
  const rightH = Math.hypot(pxQuad[2].x - pxQuad[1].x, pxQuad[2].y - pxQuad[1].y);

  let outW = Math.max(32, Math.round(Math.max(topW, botW)));
  let outH = Math.max(32, Math.round(Math.max(leftH, rightH)));

  const cap = Math.min(WORKSPACE_LIMITS.MAX_IMAGE_DIMENSION, maxOutDim);
  const scaleDown = Math.min(1, cap / Math.max(outW, outH));
  outW = Math.max(16, Math.round(outW * scaleDown));
  outH = Math.max(16, Math.round(outH * scaleDown));

  const H = solveInverseHomography(pxQuad, outW, outH);
  const out = new Uint8ClampedArray(outW * outH * 4);

  const [h0, h1, h2, h3, h4, h5, h6, h7] = H;
  const maxSx = srcW - 1;
  const maxSy = srcH - 1;

  for (let v = 0; v < outH; v++) {
    const h1v = h1 * v + h2;
    const h4v = h4 * v + h5;
    const h7v = h7 * v + 1;
    const dstRow = v * outW * 4;

    for (let u = 0; u < outW; u++) {
      const denom = h6 * u + h7v;
      const sx = (h0 * u + h1v) / denom;
      const sy = (h3 * u + h4v) / denom;

      const cx = sx < 0 ? 0 : sx > maxSx ? maxSx : sx;
      const cy = sy < 0 ? 0 : sy > maxSy ? maxSy : sy;

      const x0 = cx | 0;
      const y0 = cy | 0;
      const x1 = x0 < maxSx ? x0 + 1 : x0;
      const y1 = y0 < maxSy ? y0 + 1 : y0;
      const fx = cx - x0;
      const fy = cy - y0;
      const ifx = 1 - fx;
      const ify = 1 - fy;

      const w00 = ifx * ify;
      const w10 = fx * ify;
      const w01 = ifx * fy;
      const w11 = fx * fy;

      const i00 = (y0 * srcW + x0) * 4;
      const i10 = (y0 * srcW + x1) * 4;
      const i01 = (y1 * srcW + x0) * 4;
      const i11 = (y1 * srcW + x1) * 4;

      const o = dstRow + u * 4;
      out[o] = Math.round(
        srcRgba[i00] * w00 +
          srcRgba[i10] * w10 +
          srcRgba[i01] * w01 +
          srcRgba[i11] * w11,
      );
      out[o + 1] = Math.round(
        srcRgba[i00 + 1] * w00 +
          srcRgba[i10 + 1] * w10 +
          srcRgba[i01 + 1] * w01 +
          srcRgba[i11 + 1] * w11,
      );
      out[o + 2] = Math.round(
        srcRgba[i00 + 2] * w00 +
          srcRgba[i10 + 2] * w10 +
          srcRgba[i01 + 2] * w01 +
          srcRgba[i11 + 2] * w11,
      );
      out[o + 3] = 255;
    }
  }

  return { rgba: out, width: outW, height: outH };
}

/**
 * Estimates a smooth coarse-block local paper illumination surface using the
 * 85th percentile luminance per grid cell so shadows flatten cleanly without halos
 * around dark printed text.
 */
function buildIlluminationGrid(
  lum: Uint8Array,
  width: number,
  height: number,
  cellSize: number,
): { grid: Float32Array; cols: number; rows: number; cellSize: number } {
  const cols = Math.max(2, Math.ceil(width / cellSize));
  const rows = Math.max(2, Math.ceil(height / cellSize));
  const raw = new Float32Array(cols * rows);
  const hist = new Uint16Array(256);

  for (let gy = 0; gy < rows; gy++) {
    const y0 = gy * cellSize;
    const y1 = Math.min(height, y0 + cellSize);
    for (let gx = 0; gx < cols; gx++) {
      const x0 = gx * cellSize;
      const x1 = Math.min(width, x0 + cellSize);
      hist.fill(0);
      let count = 0;
      const step = Math.max(1, Math.floor(Math.min(x1 - x0, y1 - y0) / 10));
      for (let y = y0; y < y1; y += step) {
        const rowOff = y * width;
        for (let x = x0; x < x1; x += step) {
          hist[lum[rowOff + x]]++;
          count++;
        }
      }
      const targetRank = Math.max(1, Math.floor(count * 0.85));
      let acc = 0;
      let val = 235;
      for (let v = 0; v < 256; v++) {
        acc += hist[v];
        if (acc >= targetRank) {
          val = v;
          break;
        }
      }
      raw[gy * cols + gx] = Math.max(48, val);
    }
  }

  // Light 3x3 smooth across neighbor grid cells so transitions are seamless
  const smooth = new Float32Array(cols * rows);
  for (let gy = 0; gy < rows; gy++) {
    for (let gx = 0; gx < cols; gx++) {
      let sum = 0;
      let n = 0;
      for (let dy = -1; dy <= 1; dy++) {
        const ny = gy + dy;
        if (ny < 0 || ny >= rows) continue;
        for (let dx = -1; dx <= 1; dx++) {
          const nx = gx + dx;
          if (nx < 0 || nx >= cols) continue;
          const w = dx === 0 && dy === 0 ? 2 : 1;
          sum += raw[ny * cols + nx] * w;
          n += w;
        }
      }
      smooth[gy * cols + gx] = sum / n;
    }
  }

  return { grid: smooth, cols, rows, cellSize };
}

function sampleIllumBilinear(
  illum: { grid: Float32Array; cols: number; rows: number; cellSize: number },
  x: number,
  y: number,
): number {
  const gx = Math.max(0, Math.min(illum.cols - 1, x / illum.cellSize - 0.5));
  const gy = Math.max(0, Math.min(illum.rows - 1, y / illum.cellSize - 0.5));
  const x0 = Math.floor(gx);
  const y0 = Math.floor(gy);
  const x1 = Math.min(illum.cols - 1, x0 + 1);
  const y1 = Math.min(illum.rows - 1, y0 + 1);
  const fx = gx - x0;
  const fy = gy - y0;

  const v00 = illum.grid[y0 * illum.cols + x0];
  const v10 = illum.grid[y0 * illum.cols + x1];
  const v01 = illum.grid[y1 * illum.cols + x0];
  const v11 = illum.grid[y1 * illum.cols + x1];
  return (
    v00 * (1 - fx) * (1 - fy) +
    v10 * fx * (1 - fy) +
    v01 * (1 - fx) * fy +
    v11 * fx * fy
  );
}

/**
 * Enhances a rectified document RGBA buffer in-place using shadow-flattened
 * local paper illumination estimation, contrast curve, adaptive B&W scanning,
 * and text crispness sharpening.
 */
export function enhanceDocumentRgba(
  rgba: Uint8ClampedArray,
  width: number,
  height: number,
  filter: DocScanFilter,
  contrast = 55,
  sharpen = 35,
): void {
  const total = width * height;
  if (total === 0) return;

  if (filter !== 'original') {
    const lum = new Uint8Array(total);
    for (let i = 0; i < total; i++) {
      const o = i * 4;
      lum[i] = Math.round(
        0.299 * rgba[o] + 0.587 * rgba[o + 1] + 0.114 * rgba[o + 2],
      );
    }

    const cellSize = Math.max(20, Math.round(Math.min(width, height) / 22));
    const illum = buildIlluminationGrid(lum, width, height, cellSize);
    const boost = Math.max(0, Math.min(100, contrast)) / 100;

    if (filter === 'bw') {
      // Build 2D summed-area table for Bradley-Roth adaptive thresholding
      const stride = width + 1;
      const sat = new Float64Array((height + 1) * stride);
      for (let y = 0; y < height; y++) {
        let rowSum = 0;
        const srcRow = y * width;
        const satPrev = y * stride;
        const satCur = (y + 1) * stride;
        for (let x = 0; x < width; x++) {
          rowSum += lum[srcRow + x];
          sat[satCur + x + 1] = sat[satPrev + x + 1] + rowSum;
        }
      }

      const r = Math.max(10, Math.round(Math.min(width, height) / 38));
      const sensitivity = 0.08 + boost * 0.12; // ~0.08..0.20

      for (let y = 0; y < height; y++) {
        const y0 = Math.max(0, y - r);
        const y1 = Math.min(height - 1, y + r);
        for (let x = 0; x < width; x++) {
          const x0 = Math.max(0, x - r);
          const x1 = Math.min(width - 1, x + r);
          const area = (x1 - x0 + 1) * (y1 - y0 + 1);
          const sum =
            sat[(y1 + 1) * stride + (x1 + 1)] -
            sat[y0 * stride + (x1 + 1)] -
            sat[(y1 + 1) * stride + x0] +
            sat[y0 * stride + x0];
          const localMean = sum / area;
          const idx = y * width + x;
          const o = idx * 4;
          const bg = sampleIllumBilinear(illum, x, y);
          // Combine local window threshold with paper white baseline so blank margins stay white
          const refMean = Math.min(bg, localMean * 1.03);
          const thresh = refMean * (1 - sensitivity);
          const diff = lum[idx] - thresh;
          // Anti-aliased transition band avoids jagged bitmap fonts
          const softBand = 16;
          let gray: number;
          if (diff >= softBand) {
            gray = 255;
          } else if (diff <= -softBand) {
            gray = 0;
          } else {
            gray = Math.round(((diff + softBand) / (2 * softBand)) * 255);
          }
          rgba[o] = gray;
          rgba[o + 1] = gray;
          rgba[o + 2] = gray;
        }
      }
      return;
    }

    // Magic Color & Crisp Grayscale: shadow flattening + paper white lift + ink depth
    const gammaContrast = 1.08 + boost * 0.65;
    const blackFloor = 10 + boost * 16;

    for (let y = 0; y < height; y++) {
      for (let x = 0; x < width; x++) {
        const idx = y * width + x;
        const o = idx * 4;
        const bg = sampleIllumBilinear(illum, x, y);
        const gain = Math.min(2.6, 250 / bg);

        if (filter === 'grayscale') {
          let v = lum[idx] * gain;
          // Stretch black floor & clean paper highlights
          v = ((v - blackFloor) / (248 - blackFloor)) * 255;
          v = Math.max(0, Math.min(255, v));
          const norm = v / 255;
          const curved = Math.pow(norm, norm < 0.5 ? gammaContrast : 1 / gammaContrast);
          const finalV = Math.max(0, Math.min(255, Math.round(curved * 255)));
          rgba[o] = finalV;
          rgba[o + 1] = finalV;
          rgba[o + 2] = finalV;
        } else {
          // Magic Color: preserve vibrant pen/stamp colors while whitening paper background
          let r = Math.min(255, rgba[o] * gain);
          let g = Math.min(255, rgba[o + 1] * gain);
          let b = Math.min(255, rgba[o + 2] * gain);
          const curLum = 0.299 * r + 0.587 * g + 0.114 * b;
          const sat = Math.max(r, g, b) - Math.min(r, g, b);

          // If pixel is bright low-chroma paper background, nudge cleanly toward white
          if (curLum > 205 && sat < 28) {
            const lift = Math.min(1, (curLum - 205) / 42);
            r = r + (255 - r) * lift * 0.9;
            g = g + (255 - g) * lift * 0.9;
            b = b + (255 - b) * lift * 0.9;
          } else {
            // Subtle contrast & saturation boost for ink/highlights
            const pivot = 148;
            r = (r - pivot) * gammaContrast + pivot;
            g = (g - pivot) * gammaContrast + pivot;
            b = (b - pivot) * gammaContrast + pivot;
          }
          rgba[o] = Math.max(0, Math.min(255, Math.round(r)));
          rgba[o + 1] = Math.max(0, Math.min(255, Math.round(g)));
          rgba[o + 2] = Math.max(0, Math.min(255, Math.round(b)));
        }
      }
    }
  }

  // Optional crispness unsharp pass for text readability
  const sharpAmt = (Math.max(0, Math.min(100, sharpen)) / 100) * 0.45;
  if (sharpAmt > 0.02 && width >= 4 && height >= 4) {
    const copy = new Uint8ClampedArray(rgba);
    for (let y = 1; y < height - 1; y++) {
      const row = y * width * 4;
      const up = (y - 1) * width * 4;
      const dn = (y + 1) * width * 4;
      for (let x = 1; x < width - 1; x++) {
        const o = row + x * 4;
        for (let ch = 0; ch < 3; ch++) {
          const c = copy[o + ch];
          const avgNb =
            (copy[up + x * 4 + ch] +
              copy[dn + x * 4 + ch] +
              copy[row + (x - 1) * 4 + ch] +
              copy[row + (x + 1) * 4 + ch]) *
            0.25;
          const outVal = c + (c - avgNb) * sharpAmt * 2.2;
          rgba[o + ch] = outVal < 0 ? 0 : outVal > 255 ? 255 : Math.round(outVal);
        }
      }
    }
  }
}

function rotateWorkCanvas(canvas: WorkCanvas, deg: 0 | 90 | 180 | 270): WorkCanvas {
  if (deg === 0) return canvas;
  const swap = deg === 90 || deg === 270;
  const out = createWorkCanvas(
    swap ? canvas.height : canvas.width,
    swap ? canvas.width : canvas.height,
  );
  const ctx = getWorkContext2d(out);
  ctx.save();
  ctx.translate(out.width / 2, out.height / 2);
  ctx.rotate((deg * Math.PI) / 180);
  ctx.drawImage(canvas, -canvas.width / 2, -canvas.height / 2);
  ctx.restore();
  return out;
}

/**
 * Auto-detects the 4 document corners from an image Blob / File on any runtime.
 */
export async function detectDocumentQuadFromBlob(blob: Blob): Promise<{
  quad: DocQuad;
  width: number;
  height: number;
}> {
  const decoded = await decodeBlobToSource(blob);
  try {
    const scale = Math.min(1, 200 / Math.max(1, decoded.width, decoded.height));
    const sw = Math.max(24, Math.round(decoded.width * scale));
    const sh = Math.max(24, Math.round(decoded.height * scale));
    const work = createWorkCanvas(sw, sh);
    const ctx = getWorkContext2d(work);
    ctx.drawImage(decoded.source, 0, 0, sw, sh);
    const imgData = ctx.getImageData(0, 0, sw, sh);
    const quad = detectDocumentQuadFromRgba(imgData.data, sw, sh);
    return { quad, width: decoded.width, height: decoded.height };
  } finally {
    decoded.release();
  }
}

/**
 * Runs full document scan processing (perspective warp -> enhancement -> rotation -> encode)
 * cleanly in both Web Workers and main thread.
 */
export async function processScannedDocumentBytes(
  bytes: ArrayBuffer,
  srcMime: string,
  opts: DocProcessOptions,
): Promise<DocProcessResult> {
  const decoded = await decodeBlobToSource(
    new Blob([bytes], { type: srcMime || 'image/jpeg' }),
  );
  try {
    const capSrc = Math.min(
      WORKSPACE_LIMITS.MAX_IMAGE_DIMENSION,
      opts.maxOutputDim ?? 2200,
    );
    const srcScale = Math.min(1, capSrc / Math.max(1, decoded.width, decoded.height));
    const sw = Math.max(16, Math.round(decoded.width * srcScale));
    const sh = Math.max(16, Math.round(decoded.height * srcScale));

    const srcCanvas = createWorkCanvas(sw, sh);
    const srcCtx = getWorkContext2d(srcCanvas);
    srcCtx.drawImage(decoded.source, 0, 0, sw, sh);
    const srcImg = srcCtx.getImageData(0, 0, sw, sh);

    const warped = warpPerspectiveRgba(srcImg.data, sw, sh, opts.quad, capSrc);
    enhanceDocumentRgba(
      warped.rgba,
      warped.width,
      warped.height,
      opts.filter,
      opts.contrast,
      opts.sharpen,
    );

    const outCanvas = createWorkCanvas(warped.width, warped.height);
    const outCtx = getWorkContext2d(outCanvas);
    const outImgData = outCtx.createImageData(warped.width, warped.height);
    outImgData.data.set(warped.rgba);
    outCtx.putImageData(outImgData, 0, 0);

    const rotatedCanvas = rotateWorkCanvas(outCanvas, opts.rotationDeg);
    const mime = opts.mimeType ?? 'image/jpeg';
    const quality = opts.quality ?? 0.9;
    const blob = await canvasToBlobAny(rotatedCanvas, mime, quality);

    return {
      blob,
      width: rotatedCanvas.width,
      height: rotatedCanvas.height,
    };
  } finally {
    decoded.release();
  }
}
