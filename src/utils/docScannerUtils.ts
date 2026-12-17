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
  { x: 0.06, y: 0.06 },
  { x: 0.94, y: 0.06 },
  { x: 0.94, y: 0.94 },
  { x: 0.06, y: 0.94 },
];

export function orderQuadCorners(points: DocCornerPoint[]): DocQuad {
  if (points.length !== 4) return DEFAULT_DOC_QUAD;
  const cx = points.reduce((s, p) => s + p.x, 0) / 4;
  const cy = points.reduce((s, p) => s + p.y, 0) / 4;
  const sorted = [...points].sort(
    (a, b) => Math.atan2(a.y - cy, a.x - cx) - Math.atan2(b.y - cy, b.x - cx),
  );
  // In screen coordinates (y downward), atan2 order starts around top-left (-3pi/4)
  // Find vertex with minimum (x + y) and rotate ring so TL is index 0
  let tlIdx = 0;
  let bestSum = Infinity;
  for (let i = 0; i < 4; i++) {
    const s = sorted[i].x + sorted[i].y;
    if (s < bestSum) {
      bestSum = s;
      tlIdx = i;
    }
  }
  const ordered = [0, 1, 2, 3].map((k) => {
    const p = sorted[(tlIdx + k) % 4];
    return {
      x: Math.max(0.005, Math.min(0.995, p.x)),
      y: Math.max(0.005, Math.min(0.995, p.y)),
    };
  });
  return ordered as DocQuad;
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

function isConvexValidQuad(q: DocQuad): boolean {
  if (quadAreaNormalized(q) < 0.08) return false;
  // Check all corner angles lie within [30 deg .. 150 deg] & consistent winding
  let sign = 0;
  for (let i = 0; i < 4; i++) {
    const a = q[(i + 3) % 4];
    const b = q[i];
    const c = q[(i + 1) % 4];
    const v1x = a.x - b.x;
    const v1y = a.y - b.y;
    const v2x = c.x - b.x;
    const v2y = c.y - b.y;
    const cross = v1x * v2y - v1y * v2x;
    const s = cross >= 0 ? 1 : -1;
    if (sign === 0) sign = s;
    else if (sign !== s) return false;
    const len1 = Math.hypot(v1x, v1y);
    const len2 = Math.hypot(v2x, v2y);
    if (len1 < 0.08 || len2 < 0.08) return false;
    const cosA = (v1x * v2x + v1y * v2y) / (len1 * len2);
    if (cosA < -0.88 || cosA > 0.88) return false;
  }
  return true;
}

function separableBlur5x5(src: Uint8Array, w: number, h: number): Uint8Array {
  const tmp = new Float32Array(w * h);
  const out = new Uint8Array(w * h);
  const k = [1, 2, 3, 2, 1];
  for (let y = 0; y < h; y++) {
    const row = y * w;
    for (let x = 0; x < w; x++) {
      let sum = 0;
      let wt = 0;
      for (let d = -2; d <= 2; d++) {
        const nx = x + d;
        if (nx >= 0 && nx < w) {
          const wgt = k[d + 2];
          sum += src[row + nx] * wgt;
          wt += wgt;
        }
      }
      tmp[row + x] = sum / wt;
    }
  }
  for (let y = 0; y < h; y++) {
    const row = y * w;
    for (let x = 0; x < w; x++) {
      let sum = 0;
      let wt = 0;
      for (let d = -2; d <= 2; d++) {
        const ny = y + d;
        if (ny >= 0 && ny < h) {
          const wgt = k[d + 2];
          sum += tmp[ny * w + x] * wgt;
          wt += wgt;
        }
      }
      out[row + x] = Math.round(sum / wt);
    }
  }
  return out;
}

function computeSobelGradients(
  lum: Uint8Array,
  w: number,
  h: number,
): { gx: Int16Array; gy: Int16Array; mag: Float32Array } {
  const total = w * h;
  const gx = new Int16Array(total);
  const gy = new Int16Array(total);
  const mag = new Float32Array(total);

  for (let y = 1; y < h - 1; y++) {
    const up = (y - 1) * w;
    const row = y * w;
    const dn = (y + 1) * w;
    for (let x = 1; x < w - 1; x++) {
      const idx = row + x;
      const sx =
        -lum[up + x - 1] +
        lum[up + x + 1] -
        2 * lum[row + x - 1] +
        2 * lum[row + x + 1] -
        lum[dn + x - 1] +
        lum[dn + x + 1];
      const sy =
        -lum[up + x - 1] -
        2 * lum[up + x] -
        lum[up + x + 1] +
        lum[dn + x - 1] +
        2 * lum[dn + x] +
        lum[dn + x + 1];
      gx[idx] = sx;
      gy[idx] = sy;
      mag[idx] = Math.hypot(sx, sy);
    }
  }
  return { gx, gy, mag };
}

function morphBinary(
  mask: Uint8Array,
  w: number,
  h: number,
  mode: 'dilate' | 'erode',
  radius = 1,
): Uint8Array {
  const out = new Uint8Array(w * h);
  for (let y = 0; y < h; y++) {
    const y0 = Math.max(0, y - radius);
    const y1 = Math.min(h - 1, y + radius);
    for (let x = 0; x < w; x++) {
      const x0 = Math.max(0, x - radius);
      const x1 = Math.min(w - 1, x + radius);
      let val = mode === 'dilate' ? 0 : 1;
      outer: for (let ny = y0; ny <= y1; ny++) {
        const row = ny * w;
        for (let nx = x0; nx <= x1; nx++) {
          const p = mask[row + nx];
          if (mode === 'dilate' && p === 1) {
            val = 1;
            break outer;
          }
          if (mode === 'erode' && p === 0) {
            val = 0;
            break outer;
          }
        }
      }
      out[y * w + x] = val;
    }
  }
  return out;
}

/**
 * Andrew's monotone chain convex hull on 2D integer pixel points, followed by
 * exact area-preserving vertex decimation down to 4 quadrilateral corners.
 */
function convexHullToQuad(
  points: { x: number; y: number }[],
  w: number,
  h: number,
): DocQuad | null {
  if (points.length < 4) return null;
  const sorted = [...points].sort((a, b) => (a.x !== b.x ? a.x - b.x : a.y - b.y));
  const cross = (
    o: { x: number; y: number },
    a: { x: number; y: number },
    b: { x: number; y: number },
  ) => (a.x - o.x) * (b.y - o.y) - (a.y - o.y) * (b.x - o.x);

  const lower: { x: number; y: number }[] = [];
  for (const p of sorted) {
    while (lower.length >= 2 && cross(lower[lower.length - 2], lower[lower.length - 1], p) <= 0) {
      lower.pop();
    }
    lower.push(p);
  }
  const upper: { x: number; y: number }[] = [];
  for (let i = sorted.length - 1; i >= 0; i--) {
    const p = sorted[i];
    while (upper.length >= 2 && cross(upper[upper.length - 2], upper[upper.length - 1], p) <= 0) {
      upper.pop();
    }
    upper.push(p);
  }
  lower.pop();
  upper.pop();
  const hull = lower.concat(upper);
  if (hull.length < 4) return null;

  // Iteratively drop the vertex whose triangle area with neighbors is smallest until 4 vertices remain
  while (hull.length > 4) {
    let minArea = Infinity;
    let dropIdx = 0;
    const n = hull.length;
    for (let i = 0; i < n; i++) {
      const prev = hull[(i - 1 + n) % n];
      const cur = hull[i];
      const next = hull[(i + 1) % n];
      const area = Math.abs(
        prev.x * (cur.y - next.y) +
          cur.x * (next.y - prev.y) +
          next.x * (prev.y - cur.y),
      );
      if (area < minArea) {
        minArea = area;
        dropIdx = i;
      }
    }
    hull.splice(dropIdx, 1);
  }

  const normalized = hull.map((p) => ({
    x: p.x / Math.max(1, w - 1),
    y: p.y / Math.max(1, h - 1),
  }));
  const ordered = orderQuadCorners(normalized);
  return isConvexValidQuad(ordered) ? ordered : null;
}

function scoreQuadEdgeSupport(
  quad: DocQuad,
  gx: Int16Array,
  gy: Int16Array,
  w: number,
  h: number,
): number {
  let totalScore = 0;
  let samples = 0;

  for (let side = 0; side < 4; side++) {
    const p0 = quad[side];
    const p1 = quad[(side + 1) % 4];
    const dx = (p1.x - p0.x) * (w - 1);
    const dy = (p1.y - p0.y) * (h - 1);
    const len = Math.hypot(dx, dy);
    if (len < 12) return 0;
    // Unit normal perpendicular to edge
    const nx = -dy / len;
    const ny = dx / len;

    const steps = 20;
    for (let s = 1; s < steps; s++) {
      const t = s / steps;
      const cx = (p0.x + (p1.x - p0.x) * t) * (w - 1);
      const cy = (p0.y + (p1.y - p0.y) * t) * (h - 1);
      let bestAlign = 0;
      for (let off = -2; off <= 2; off++) {
        const sx = Math.round(cx + nx * off);
        const sy = Math.round(cy + ny * off);
        if (sx >= 1 && sx < w - 1 && sy >= 1 && sy < h - 1) {
          const idx = sy * w + sx;
          const align = Math.abs(gx[idx] * nx + gy[idx] * ny);
          if (align > bestAlign) bestAlign = align;
        }
      }
      totalScore += bestAlign;
      samples++;
    }
  }
  return samples > 0 ? totalScore / samples : 0;
}

function otsuThreshold(values: Uint8Array): number {
  const total = values.length;
  const hist = new Int32Array(256);
  for (let i = 0; i < total; i++) hist[values[i]]++;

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
  return otsuT;
}

function extractCenterComponentHull(
  mask: Uint8Array,
  w: number,
  h: number,
): DocQuad | null {
  const total = w * h;
  const visited = new Uint8Array(total);
  const stack = new Int32Array(total);
  let bestComp: number[] | null = null;
  let bestCenterScore = 0;

  const cxMin = Math.floor(w * 0.22);
  const cxMax = Math.ceil(w * 0.78);
  const cyMin = Math.floor(h * 0.22);
  const cyMax = Math.ceil(h * 0.78);

  for (let sy = 2; sy < h - 2; sy += 2) {
    for (let sx = 2; sx < w - 2; sx += 2) {
      const start = sy * w + sx;
      if (!mask[start] || visited[start]) continue;

      let sp = 0;
      stack[sp++] = start;
      visited[start] = 1;
      const comp: number[] = [];
      let inCenter = 0;

      while (sp > 0) {
        const cur = stack[--sp];
        comp.push(cur);
        const cy = Math.floor(cur / w);
        const cx = cur - cy * w;
        if (cx >= cxMin && cx <= cxMax && cy >= cyMin && cy <= cyMax) {
          inCenter++;
        }
        const nbs = [cur - 1, cur + 1, cur - w, cur + w];
        for (let k = 0; k < 4; k++) {
          const nb = nbs[k];
          if (nb >= 0 && nb < total && mask[nb] && !visited[nb]) {
            visited[nb] = 1;
            stack[sp++] = nb;
          }
        }
      }

      const areaRatio = comp.length / total;
      if (areaRatio >= 0.08 && areaRatio <= 0.93 && inCenter > bestCenterScore) {
        bestCenterScore = inCenter;
        bestComp = comp;
      }
    }
  }

  if (!bestComp || bestComp.length < 24) return null;

  // Keep only boundary pixels of the component for fast convex hull decimation
  const compSet = new Uint8Array(total);
  for (let i = 0; i < bestComp.length; i++) compSet[bestComp[i]] = 1;
  const boundaryPts: { x: number; y: number }[] = [];
  for (let i = 0; i < bestComp.length; i++) {
    const idx = bestComp[i];
    const py = Math.floor(idx / w);
    const px = idx - py * w;
    if (
      px === 0 ||
      px === w - 1 ||
      py === 0 ||
      py === h - 1 ||
      !compSet[idx - 1] ||
      !compSet[idx + 1] ||
      !compSet[idx - w] ||
      !compSet[idx + w]
    ) {
      boundaryPts.push({ x: px, y: py });
    }
  }
  return convexHullToQuad(boundaryPts, w, h);
}

/**
 * Estimates normalized 4 corners [TL, TR, BR, BL] of a paper document using
 * blurred Sobel edge scoring across both brightness-chroma foreground masks
 * and border-color separation masks, selecting the candidate with strongest
 * directional gradient support along all 4 sides.
 */
export function detectDocumentQuadFromRgba(
  rgba: Uint8ClampedArray,
  width: number,
  height: number,
): DocQuad {
  if (width < 24 || height < 24) return DEFAULT_DOC_QUAD;

  const total = width * height;
  const lum = new Uint8Array(total);
  const brightChroma = new Uint8Array(total);

  // Sample outer 4% border ring to estimate desk/background color
  let brSum = 0;
  let bgSum = 0;
  let bbSum = 0;
  let bCount = 0;
  const mx = Math.max(2, Math.floor(width * 0.04));
  const my = Math.max(2, Math.floor(height * 0.04));

  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      const i = y * width + x;
      const o = i * 4;
      const r = rgba[o];
      const g = rgba[o + 1];
      const b = rgba[o + 2];
      const l = Math.round(0.299 * r + 0.587 * g + 0.114 * b);
      const chroma = Math.max(r, g, b) - Math.min(r, g, b);
      lum[i] = l;
      brightChroma[i] = Math.max(0, Math.min(255, Math.round(l - 0.3 * chroma)));
      if (x < mx || x >= width - mx || y < my || y >= height - my) {
        brSum += r;
        bgSum += g;
        bbSum += b;
        bCount++;
      }
    }
  }

  const smoothLum = separableBlur5x5(lum, width, height);
  const { gx, gy } = computeSobelGradients(smoothLum, width, height);

  // Candidate 1: Smoothed brightness-chroma Otsu + morphological close (bridges dark printed paragraphs)
  const smoothScore = separableBlur5x5(brightChroma, width, height);
  const t1 = otsuThreshold(smoothScore);
  const rawM1 = new Uint8Array(total);
  for (let i = 0; i < total; i++) rawM1[i] = smoothScore[i] > t1 ? 1 : 0;
  const closedM1 = morphBinary(morphBinary(rawM1, width, height, 'dilate', 2), width, height, 'erode', 2);

  // Candidate 2: Border-color distance Otsu (detects colored sticky notes / shaded paper on neutral desks)
  const bgR = brSum / Math.max(1, bCount);
  const bgG = bgSum / Math.max(1, bCount);
  const bgB = bbSum / Math.max(1, bCount);
  const colorDist = new Uint8Array(total);
  for (let i = 0; i < total; i++) {
    const o = i * 4;
    const d = Math.hypot(rgba[o] - bgR, rgba[o + 1] - bgG, rgba[o + 2] - bgB);
    colorDist[i] = Math.min(255, Math.round(d));
  }
  const smoothDist = separableBlur5x5(colorDist, width, height);
  const t2 = otsuThreshold(smoothDist);
  const rawM2 = new Uint8Array(total);
  for (let i = 0; i < total; i++) rawM2[i] = smoothDist[i] > t2 ? 1 : 0;
  const closedM2 = morphBinary(morphBinary(rawM2, width, height, 'dilate', 2), width, height, 'erode', 2);

  const candidates: DocQuad[] = [];
  const q1 = extractCenterComponentHull(closedM1, width, height);
  if (q1) candidates.push(q1);
  const q2 = extractCenterComponentHull(closedM2, width, height);
  if (q2) candidates.push(q2);

  let bestQuad: DocQuad | null = null;
  let bestScore = 18; // Minimum directional gradient support per edge sample
  for (const cand of candidates) {
    const edgeSupport = scoreQuadEdgeSupport(cand, gx, gy, width, height);
    if (edgeSupport > bestScore) {
      bestScore = edgeSupport;
      bestQuad = cand;
    }
  }

  return bestQuad ?? DEFAULT_DOC_QUAD;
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

  const A: number[][] = [];
  for (let i = 0; i < 4; i++) {
    const [u, v] = dstPts[i];
    const { x, y } = srcPts[i];
    A.push([u, v, 1, 0, 0, 0, -u * x, -v * x, x]);
    A.push([0, 0, 0, u, v, 1, -u * y, -v * y, y]);
  }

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
      const targetRank = Math.max(1, Math.floor(count * 0.88));
      let acc = 0;
      let val = 235;
      for (let v = 0; v < 256; v++) {
        acc += hist[v];
        if (acc >= targetRank) {
          val = v;
          break;
        }
      }
      raw[gy * cols + gx] = Math.max(54, val);
    }
  }

  // Two-pass grid blur for silky gradient transitions
  let cur = raw;
  for (let pass = 0; pass < 2; pass++) {
    const next = new Float32Array(cols * rows);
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
            sum += cur[ny * cols + nx] * w;
            n += w;
          }
        }
        next[gy * cols + gx] = sum / n;
      }
    }
    cur = next;
  }

  return { grid: cur, cols, rows, cellSize };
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
 * Enhances a rectified document RGBA buffer in-place using smooth local paper
 * illumination flattening, halo-free tone mapping, adaptive B&W scanning, and
 * noise-cored text sharpening.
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

    const cellSize = Math.max(18, Math.round(Math.min(width, height) / 20));
    const illum = buildIlluminationGrid(lum, width, height, cellSize);
    const boost = Math.max(0, Math.min(100, contrast)) / 100;

    if (filter === 'bw') {
      // Step 1: Normalize lighting first so shadows disappear evenly before adaptive thresholding
      const flat = new Uint8Array(total);
      for (let y = 0; y < height; y++) {
        for (let x = 0; x < width; x++) {
          const idx = y * width + x;
          const bg = sampleIllumBilinear(illum, x, y);
          const v = lum[idx] * Math.min(2.6, 250 / bg);
          flat[idx] = v < 0 ? 0 : v > 255 ? 255 : Math.round(v);
        }
      }

      const stride = width + 1;
      const sat = new Float64Array((height + 1) * stride);
      for (let y = 0; y < height; y++) {
        let rowSum = 0;
        const srcRow = y * width;
        const satPrev = y * stride;
        const satCur = (y + 1) * stride;
        for (let x = 0; x < width; x++) {
          rowSum += flat[srcRow + x];
          sat[satCur + x + 1] = sat[satPrev + x + 1] + rowSum;
        }
      }

      const r = Math.max(10, Math.round(Math.min(width, height) / 34));
      const sensitivity = 0.09 + boost * 0.12;
      const grayBuf = new Uint8Array(total);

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
          const refMean = Math.min(246, Math.max(90, localMean));
          const thresh = refMean * (1 - sensitivity);
          const diff = flat[idx] - thresh;
          const softBand = 16;
          if (diff >= softBand) {
            grayBuf[idx] = 255;
          } else if (diff <= -softBand) {
            grayBuf[idx] = 0;
          } else {
            grayBuf[idx] = Math.round(((diff + softBand) / (2 * softBand)) * 255);
          }
        }
      }

      // Suppress isolated 1px speckles in blank margins
      for (let y = 1; y < height - 1; y++) {
        for (let x = 1; x < width - 1; x++) {
          const idx = y * width + x;
          if (grayBuf[idx] < 120) {
            let whiteNb = 0;
            if (grayBuf[idx - 1] > 235) whiteNb++;
            if (grayBuf[idx + 1] > 235) whiteNb++;
            if (grayBuf[idx - width] > 235) whiteNb++;
            if (grayBuf[idx + width] > 235) whiteNb++;
            if (grayBuf[idx - width - 1] > 235) whiteNb++;
            if (grayBuf[idx - width + 1] > 235) whiteNb++;
            if (grayBuf[idx + width - 1] > 235) whiteNb++;
            if (grayBuf[idx + width + 1] > 235) whiteNb++;
            if (whiteNb >= 7) grayBuf[idx] = 255;
          }
        }
      }

      for (let i = 0; i < total; i++) {
        const o = i * 4;
        const v = grayBuf[i];
        rgba[o] = v;
        rgba[o + 1] = v;
        rgba[o + 2] = v;
      }
      return;
    }

    // Smooth continuous tone mapping (zero posterization bands) for Magic Color & Grayscale
    const blackLift = 8 + boost * 18;
    const whiteCeiling = 248 - boost * 14;
    const midGain = 1.06 + boost * 0.48;

    for (let y = 0; y < height; y++) {
      for (let x = 0; x < width; x++) {
        const idx = y * width + x;
        const o = idx * 4;
        const bg = sampleIllumBilinear(illum, x, y);
        const bgGain = Math.min(2.55, 250 / bg);

        if (filter === 'grayscale') {
          let v = lum[idx] * bgGain;
          v = ((v - blackLift) / Math.max(40, whiteCeiling - blackLift)) * 255;
          const clamped = v < 0 ? 0 : v > 255 ? 255 : v;
          const t = clamped / 255;
          // Smooth S-curve contrast without sharp thresholds
          const curved =
            t < 0.5
              ? 0.5 * Math.pow(2 * t, midGain)
              : 1 - 0.5 * Math.pow(2 * (1 - t), midGain);
          const outV = Math.round(Math.max(0, Math.min(255, curved * 255)));
          rgba[o] = outV;
          rgba[o + 1] = outV;
          rgba[o + 2] = outV;
        } else {
          // Magic Color: preserve vibrant pen/stamp colors while whitening paper seamlessly
          const r0 = rgba[o] * bgGain;
          const g0 = rgba[o + 1] * bgGain;
          const b0 = rgba[o + 2] * bgGain;
          const mean = (r0 + g0 + b0) / 3;
          const chroma = Math.max(r0, g0, b0) - Math.min(r0, g0, b0);

          // Map luminance along smooth curve from [blackLift..whiteCeiling]
          const lScaled = ((mean - blackLift) / Math.max(40, whiteCeiling - blackLift)) * 255;
          const lClamped = lScaled < 0 ? 0 : lScaled > 255 ? 255 : lScaled;
          const t = lClamped / 255;
          const lCurved =
            (t < 0.5
              ? 0.5 * Math.pow(2 * t, midGain)
              : 1 - 0.5 * Math.pow(2 * (1 - t), midGain)) * 255;

          const lDelta = lCurved - mean;
          // Gently reduce grey paper chroma only on very light paper pixels
          const paperWhiten = t > 0.72 && chroma < 36 ? ((t - 0.72) / 0.28) * 0.45 : 0;
          const satGain = 1.1 - paperWhiten * 0.5;

          const r = mean + lDelta + (r0 - mean) * satGain;
          const g = mean + lDelta + (g0 - mean) * satGain;
          const b = mean + lDelta + (b0 - mean) * satGain;

          rgba[o] = r < 0 ? 0 : r > 255 ? 255 : Math.round(r);
          rgba[o + 1] = g < 0 ? 0 : g > 255 ? 255 : Math.round(g);
          rgba[o + 2] = b < 0 ? 0 : b > 255 ? 255 : Math.round(b);
        }
      }
    }
  }

  // Edge-cored unsharp mask: sharpens ink edges without amplifying flat paper grain
  const sharpAmt = (Math.max(0, Math.min(100, sharpen)) / 100) * 0.55;
  if (sharpAmt > 0.02 && width >= 4 && height >= 4) {
    const copy = new Uint8ClampedArray(rgba);
    const coring = 6;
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
          const diff = c - avgNb;
          if (Math.abs(diff) <= coring) continue;
          const outVal = c + diff * sharpAmt * 2;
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
