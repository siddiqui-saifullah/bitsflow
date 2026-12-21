import {
  WorkCanvas,
  canvasToBlobAny,
  createWorkCanvas,
  decodeBlobToSource,
  getWorkContext2d,
} from './canvasRuntime';
import { WORKSPACE_LIMITS } from './limits';
import {
  analyzeRasterContent,
  createNoiseFlooredCanvas,
} from './perceptualCompress';

export interface LoadedImage {
  img: HTMLImageElement;
  url: string;
  width: number;
  height: number;
}

export function loadImageFromFile(file: File): Promise<LoadedImage> {
  return new Promise((resolve, reject) => {
    const url = URL.createObjectURL(file);
    const img = new Image();
    img.onload = () => {
      resolve({
        img,
        url,
        width: img.naturalWidth || img.width,
        height: img.naturalHeight || img.height,
      });
    };
    img.onerror = () => {
      URL.revokeObjectURL(url);
      reject(new Error(`Unable to decode "${file.name}" in this browser.`));
    };
    img.src = url;
  });
}

export function canvasToBlob(
  canvas: WorkCanvas,
  mimeType: string,
  quality?: number,
): Promise<Blob> {
  return canvasToBlobAny(canvas, mimeType, quality);
}

export interface TargetCompressResult {
  blob: Blob;
  width: number;
  height: number;
  qualityUsed: number;
  scaleUsed: number;
  hitTarget: boolean;
}

/**
 * Progressive 2x halving Canvas downsampler with high-quality smoothing
 * to avoid single-pass aliasing blur when shrinking large photos.
 */
export function drawImageCrisp(
  source: CanvasImageSource,
  srcW: number,
  srcH: number,
  targetW: number,
  targetH: number,
  fillWhite = false,
): WorkCanvas {
  const dstW = Math.max(1, Math.min(WORKSPACE_LIMITS.MAX_IMAGE_DIMENSION, Math.round(targetW)));
  const dstH = Math.max(1, Math.min(WORKSPACE_LIMITS.MAX_IMAGE_DIMENSION, Math.round(targetH)));

  let current: CanvasImageSource = source;
  let curW = srcW;
  let curH = srcH;

  // Step down by half until within 2x of target dimensions
  while (curW * 0.5 > dstW * 1.15 && curH * 0.5 > dstH * 1.15) {
    const nextW = Math.max(dstW, Math.round(curW * 0.5));
    const nextH = Math.max(dstH, Math.round(curH * 0.5));
    const step = createWorkCanvas(nextW, nextH);
    const sctx = getWorkContext2d(step);
    sctx.imageSmoothingEnabled = true;
    sctx.imageSmoothingQuality = 'high';
    sctx.drawImage(current, 0, 0, nextW, nextH);
    current = step;
    curW = nextW;
    curH = nextH;
  }

  const out = createWorkCanvas(dstW, dstH);
  const ctx = getWorkContext2d(out);
  if (fillWhite) {
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(0, 0, dstW, dstH);
  }
  ctx.imageSmoothingEnabled = true;
  ctx.imageSmoothingQuality = 'high';
  ctx.drawImage(current, 0, 0, dstW, dstH);
  return out;
}

async function binarySearchQuality(
  canvas: WorkCanvas,
  mimeType: 'image/jpeg' | 'image/webp',
  targetBytes: number,
  scaleUsed: number,
  minQuality: number,
  maxQuality: number,
): Promise<{ bestUnder: TargetCompressResult | null; smallest: TargetCompressResult }> {
  let low = minQuality;
  let high = maxQuality;
  let bestUnder: TargetCompressResult | null = null;
  let smallest: TargetCompressResult | null = null;

  for (let iter = 0; iter < 7; iter++) {
    const mid = (low + high) / 2;
    const blob = await canvasToBlob(canvas, mimeType, mid);
    const candidate: TargetCompressResult = {
      blob,
      width: canvas.width,
      height: canvas.height,
      qualityUsed: mid,
      scaleUsed,
      hitTarget: blob.size <= targetBytes,
    };
    if (!smallest || blob.size < smallest.blob.size) {
      smallest = candidate;
    }
    if (blob.size <= targetBytes) {
      bestUnder = candidate;
      low = mid;
    } else {
      high = mid;
    }
  }

  return { bestUnder, smallest: smallest! };
}

/**
 * Quality-first target KB compression: prioritizes high perceptual quality (>= 62%)
 * across clean progressive downscales before relaxing quality below 62%.
 */
export async function compressToTargetBytes(
  source: HTMLImageElement | { source: CanvasImageSource; width: number; height: number },
  targetBytes: number,
  mimeType: 'image/jpeg' | 'image/webp' = 'image/jpeg',
): Promise<TargetCompressResult> {
  const isWrapped = 'source' in source;
  const raster = isWrapped ? source.source : source;
  const origW = isWrapped ? source.width : source.naturalWidth || source.width;
  const origH = isWrapped ? source.height : source.naturalHeight || source.height;
  const scales = [1, 0.9, 0.8, 0.7, 0.6, 0.48, 0.36, 0.24];
  let bestOverall: TargetCompressResult | null = null;
  let bestUnderHigh: TargetCompressResult | null = null;
  let bestScore = -1;

  // Check if source benefits from paper cleanup (scans/signatures) or micro-noise-floor (photos)
  const fullCanvas = drawImageCrisp(raster, origW, origH, origW, origH, mimeType === 'image/jpeg');
  const fullCtx = getWorkContext2d(fullCanvas);
  const sampleData = fullCtx.getImageData(
    0,
    0,
    Math.min(180, origW),
    Math.min(180, origH),
  );
  const kind = analyzeRasterContent(
    sampleData.data,
    sampleData.width,
    sampleData.height,
  );
  let conditionedFull = fullCanvas;
  if (kind !== 'document-lineart') {
    conditionedFull = createNoiseFlooredCanvas(fullCanvas);
  } else if (targetBytes < 120 * 1024) {
    // Clean gray paper speckles on small KB signature/document targets
    const { cleanWhitePaperCanvas } = await import('./perceptualCompress');
    conditionedFull = cleanWhitePaperCanvas(fullCanvas);
  }

  // Skip oversized full-res trials when targetBytes demands tight downscaling (cuts latency significantly)
  const pixels = origW * origH;
  const approxMinBytesAtFull = (pixels / 35) * (mimeType === 'image/webp' ? 0.75 : 1);
  const filteredScales =
    approxMinBytesAtFull > targetBytes * 3.5
      ? scales.filter((s) => s <= 0.7)
      : scales;
  const activeScales = filteredScales.length ? filteredScales : scales;

  // Pass 1: Keep perceptual quality high (0.64 - 0.94) and pick highest fidelity scale/quality combo
  for (const scale of activeScales) {
    const w = Math.max(24, Math.round(origW * scale));
    const h = Math.max(24, Math.round(origH * scale));
    const canvas =
      scale === 1
        ? conditionedFull
        : drawImageCrisp(conditionedFull, origW, origH, w, h, mimeType === 'image/jpeg');
    const { bestUnder, smallest } = await binarySearchQuality(
      canvas,
      mimeType,
      targetBytes,
      scale,
      0.64,
      0.94,
    );
    if (!bestOverall || smallest.blob.size < bestOverall.blob.size) {
      bestOverall = smallest;
    }
    if (bestUnder) {
      // Score prefers high resolution and clean quality without excessive blocking
      const score = bestUnder.scaleUsed * 0.55 + bestUnder.qualityUsed * 0.45;
      if (score > bestScore) {
        bestScore = score;
        bestUnderHigh = bestUnder;
      }
      // Early return if full resolution already fits at very crisp quality (>= 0.80)
      if (scale === 1 && bestUnder.qualityUsed >= 0.8) {
        return bestUnder;
      }
    }
  }

  if (bestUnderHigh) return bestUnderHigh;

  // Pass 2: If target is ultra-small, relax quality down to 0.34 at compact scales
  for (const scale of [0.48, 0.32, 0.2, 0.14]) {
    const w = Math.max(20, Math.round(origW * scale));
    const h = Math.max(20, Math.round(origH * scale));
    const canvas = drawImageCrisp(conditionedFull, origW, origH, w, h, mimeType === 'image/jpeg');
    const { bestUnder, smallest } = await binarySearchQuality(
      canvas,
      mimeType,
      targetBytes,
      scale,
      0.34,
      0.64,
    );
    if (!bestOverall || smallest.blob.size < bestOverall.blob.size) {
      bestOverall = smallest;
    }
    if (bestUnder) return bestUnder;
  }

  if (!bestOverall) {
    throw new Error('Could not compress image.');
  }
  return bestOverall;
}

export async function compressImageBytesToTarget(
  bytes: ArrayBuffer,
  srcMime: string,
  targetBytes: number,
  mimeType: 'image/jpeg' | 'image/webp' = 'image/jpeg',
): Promise<TargetCompressResult> {
  const decoded = await decodeBlobToSource(new Blob([bytes], { type: srcMime || 'image/jpeg' }));
  try {
    return await compressToTargetBytes(decoded, targetBytes, mimeType);
  } finally {
    decoded.release();
  }
}

export interface StudioTransformOptions {
  format: 'image/webp' | 'image/jpeg' | 'image/png';
  quality: number;
  maxWidth: number;
  pngQuantize: boolean;
}

export async function transformImageBytesForStudio(
  bytes: ArrayBuffer,
  srcMime: string,
  opts: StudioTransformOptions,
): Promise<{ blob: Blob; width: number; height: number }> {
  const srcBlob = new Blob([bytes], { type: srcMime || 'image/png' });
  const decoded = await decodeBlobToSource(srcBlob);
  try {
    const ratio =
      opts.maxWidth > 0 && decoded.width > opts.maxWidth
        ? opts.maxWidth / decoded.width
        : 1;
    const targetW = Math.min(
      WORKSPACE_LIMITS.MAX_IMAGE_DIMENSION,
      Math.max(1, Math.round(decoded.width * ratio)),
    );
    const targetH = Math.min(
      WORKSPACE_LIMITS.MAX_IMAGE_DIMENSION,
      Math.max(1, Math.round(decoded.height * ratio)),
    );

    const canvas = drawImageCrisp(
      decoded.source,
      decoded.width,
      decoded.height,
      targetW,
      targetH,
      opts.format === 'image/jpeg',
    );

    let outBlob =
      opts.format === 'image/png' && opts.pngQuantize
        ? await encodeCanvasToCompactPng(canvas)
        : await canvasToBlob(canvas, opts.format, opts.quality);

    if (
      srcMime === opts.format &&
      targetW === decoded.width &&
      outBlob.size > bytes.byteLength
    ) {
      outBlob = srcBlob;
    }

    return { blob: outBlob, width: targetW, height: targetH };
  } finally {
    decoded.release();
  }
}

const CRC32_TABLE = (() => {
  const t = new Uint32Array(256);
  for (let i = 0; i < 256; i++) {
    let c = i;
    for (let k = 0; k < 8; k++) {
      c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
    }
    t[i] = c >>> 0;
  }
  return t;
})();

function crc32(bytes: Uint8Array): number {
  let c = 0xffffffff;
  for (let i = 0; i < bytes.length; i++) {
    c = CRC32_TABLE[(c ^ bytes[i]) & 0xff] ^ (c >>> 8);
  }
  return (c ^ 0xffffffff) >>> 0;
}

function makePngChunk(type: string, data: Uint8Array): Uint8Array {
  const chunk = new Uint8Array(12 + data.length);
  const dv = new DataView(chunk.buffer);
  dv.setUint32(0, data.length, false);
  for (let i = 0; i < 4; i++) chunk[4 + i] = type.charCodeAt(i);
  chunk.set(data, 8);
  dv.setUint32(8 + data.length, crc32(chunk.subarray(4, 8 + data.length)), false);
  return chunk;
}

async function deflateZlib(raw: Uint8Array): Promise<Uint8Array> {
  const cs = new CompressionStream('deflate');
  const writer = cs.writable.getWriter();
  await writer.write(raw as Uint8Array<ArrayBuffer>);
  await writer.close();
  const buf = await new Response(cs.readable).arrayBuffer();
  return new Uint8Array(buf);
}

/**
 * Encodes a Canvas to an 8-bit indexed PLTE/tRNS PNG (256-color quantized)
 * for drastically smaller PNG sizes while staying 100% standard PNG.
 */
export async function encodeCanvasToCompactPng(
  canvas: WorkCanvas,
): Promise<Blob> {
  const rawBlob = await canvasToBlob(canvas, 'image/png');
  if (typeof CompressionStream === 'undefined') return rawBlob;

  const ctx = canvas.getContext('2d') as
    | CanvasRenderingContext2D
    | OffscreenCanvasRenderingContext2D
    | null;
  if (!ctx) return rawBlob;

  const { width, height } = canvas;
  const rgba = ctx.getImageData(0, 0, width, height).data;
  const pixelCount = width * height;

  // Quantize to 5-5-5-3 buckets -> top 256 weighted palette entries
  const bucketMap = new Map<
    number,
    { rSum: number; gSum: number; bSum: number; aSum: number; count: number }
  >();
  for (let i = 0; i < rgba.length; i += 4) {
    const r = rgba[i];
    const g = rgba[i + 1];
    const b = rgba[i + 2];
    const a = rgba[i + 3];
    const key =
      ((r >> 3) << 13) | ((g >> 3) << 8) | ((b >> 3) << 3) | (a >> 5);
    const entry = bucketMap.get(key);
    if (entry) {
      entry.rSum += r;
      entry.gSum += g;
      entry.bSum += b;
      entry.aSum += a;
      entry.count++;
    } else {
      bucketMap.set(key, { rSum: r, gSum: g, bSum: b, aSum: a, count: 1 });
    }
  }

  const palette = Array.from(bucketMap.values())
    .sort((a, b) => b.count - a.count)
    .slice(0, 256)
    .map((b) => ({
      r: Math.round(b.rSum / b.count),
      g: Math.round(b.gSum / b.count),
      b: Math.round(b.bSum / b.count),
      a: Math.round(b.aSum / b.count),
    }));

  if (palette.length === 0) return rawBlob;

  const cache = new Map<number, number>();
  const scanlineSize = 1 + width;
  const rawScanlines = new Uint8Array(scanlineSize * height);

  const findNearest = (r: number, g: number, b: number, a: number): number => {
    const qKey =
      ((r >> 3) << 13) | ((g >> 3) << 8) | ((b >> 3) << 3) | (a >> 5);
    const hit = cache.get(qKey);
    if (hit !== undefined) return hit;
    let bestIdx = 0;
    let bestDist = Infinity;
    for (let p = 0; p < palette.length; p++) {
      const c = palette[p];
      const dr = r - c.r;
      const dg = g - c.g;
      const db = b - c.b;
      const da = a - c.a;
      const d = dr * dr + dg * dg + db * db + da * da * 2;
      if (d < bestDist) {
        bestDist = d;
        bestIdx = p;
        if (d === 0) break;
      }
    }
    cache.set(qKey, bestIdx);
    return bestIdx;
  };

  for (let y = 0; y < height; y++) {
    const rowOff = y * scanlineSize;
    rawScanlines[rowOff] = 0; // Filter type 0 (None)
    for (let x = 0; x < width; x++) {
      const pOff = (y * width + x) * 4;
      rawScanlines[rowOff + 1 + x] = findNearest(
        rgba[pOff],
        rgba[pOff + 1],
        rgba[pOff + 2],
        rgba[pOff + 3],
      );
    }
  }

  // Build PNG chunks
  const sig = new Uint8Array([137, 80, 78, 71, 13, 10, 26, 10]);
  const ihdr = new Uint8Array(13);
  const ihdrDv = new DataView(ihdr.buffer);
  ihdrDv.setUint32(0, width, false);
  ihdrDv.setUint32(4, height, false);
  ihdr[8] = 8; // bit depth
  ihdr[9] = 3; // indexed color (PLTE)
  ihdr[10] = 0;
  ihdr[11] = 0;
  ihdr[12] = 0;

  const plte = new Uint8Array(palette.length * 3);
  let hasAlpha = false;
  for (let i = 0; i < palette.length; i++) {
    plte[i * 3] = palette[i].r;
    plte[i * 3 + 1] = palette[i].g;
    plte[i * 3 + 2] = palette[i].b;
    if (palette[i].a < 255) hasAlpha = true;
  }

  const trns = hasAlpha
    ? Uint8Array.from(palette.map((p) => p.a))
    : null;

  const compressedIdat = await deflateZlib(rawScanlines);
  const chunks = [
    sig,
    makePngChunk('IHDR', ihdr),
    makePngChunk('PLTE', plte),
    ...(trns ? [makePngChunk('tRNS', trns)] : []),
    makePngChunk('IDAT', compressedIdat),
    makePngChunk('IEND', new Uint8Array(0)),
  ];
  const totalLen = chunks.reduce((s, c) => s + c.length, 0);
  const out = new Uint8Array(totalLen);
  let offset = 0;
  for (const ch of chunks) {
    out.set(ch, offset);
    offset += ch.length;
  }

  const indexedBlob = new Blob([out], { type: 'image/png' });
  // Only return indexed PNG if it's genuinely smaller (and pixel count reasonable)
  return indexedBlob.size < rawBlob.size && pixelCount > 0 ? indexedBlob : rawBlob;
}

/**
 * Inspects raw bytes for JPEG APP1 (EXIF/XMP) or PNG metadata chunks.
 */
export function inspectImageMetadataMarkers(bytes: Uint8Array): {
  format: 'JPEG' | 'PNG' | 'Other';
  markersFound: string[];
} {
  const markers = new Set<string>();

  // JPEG SOI 0xFF 0xD8
  if (bytes.length >= 4 && bytes[0] === 0xff && bytes[1] === 0xd8) {
    let i = 2;
    while (i + 3 < bytes.length) {
      if (bytes[i] !== 0xff) break;
      const marker = bytes[i + 1];
      if (marker === 0xda || marker === 0xd9) break; // SOS or EOI
      if (marker === 0x00 || (marker >= 0xd0 && marker <= 0xd7)) {
        i += 2;
        continue;
      }
      const segLen = (bytes[i + 2] << 8) | bytes[i + 3];
      if (marker === 0xe1) {
        const header = String.fromCharCode(
          ...bytes.slice(i + 4, Math.min(bytes.length, i + 10)),
        );
        if (header.startsWith('Exif')) markers.add('EXIF (Camera / GPS)');
        else if (header.startsWith('http://ns.adobe.com/xap')) markers.add('XMP');
        else markers.add('APP1');
      } else if (marker === 0xed) {
        markers.add('IPTC / Photoshop');
      } else if (marker === 0xfe) {
        markers.add('JPEG Comment');
      }
      if (segLen < 2) break;
      i += 2 + segLen;
    }
    return { format: 'JPEG', markersFound: Array.from(markers) };
  }

  // PNG signature
  if (
    bytes.length >= 8 &&
    bytes[0] === 0x89 &&
    bytes[1] === 0x50 &&
    bytes[2] === 0x4e &&
    bytes[3] === 0x47
  ) {
    let i = 8;
    while (i + 8 < bytes.length) {
      const len =
        ((bytes[i] << 24) |
          (bytes[i + 1] << 16) |
          (bytes[i + 2] << 8) |
          bytes[i + 3]) >>>
        0;
      const type = String.fromCharCode(
        bytes[i + 4],
        bytes[i + 5],
        bytes[i + 6],
        bytes[i + 7],
      );
      if (type === 'eXIf') markers.add('PNG eXIf');
      if (type === 'tEXt' || type === 'iTXt' || type === 'zTXt') {
        markers.add(`PNG ${type}`);
      }
      if (type === 'IEND') break;
      i += 12 + len;
    }
    return { format: 'PNG', markersFound: Array.from(markers) };
  }

  return { format: 'Other', markersFound: [] };
}
