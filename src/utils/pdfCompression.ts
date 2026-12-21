import {
  PDFArray,
  PDFDict,
  PDFDocument,
  PDFHexString,
  PDFName,
  PDFNumber,
  PDFRawStream,
  PDFString,
} from 'pdf-lib';
import {
  WorkCanvas,
  createWorkCanvas,
  decodeBlobToSource,
  getWorkContext2d,
} from './canvasRuntime';
import { drawImageCrisp } from './imageUtils';
import { WORKSPACE_LIMITS } from './limits';
import { compressCanvasPerceptual } from './perceptualCompress';

export type PdfCompressionMode = 'hybrid' | 'smart' | 'scan';
export type PdfCompressionPreset = 'high' | 'balanced' | 'max';

export interface PdfCompressOptions {
  mode: PdfCompressionMode;
  preset: PdfCompressionPreset;
  grayscale?: boolean;
  targetTotalBytes?: number;
  onProgress?: (pct: number) => void;
}

export interface PdfCompressResult {
  bytes: ArrayBuffer;
  pageCount: number;
  imagesScanned: number;
  imagesCompressed: number;
  usedFallbackOriginal: boolean;
  avgSsim?: number;
  actualModeUsed?: 'smart' | 'scan';
}

const SMART_PRESET_CFG: Record<
  PdfCompressionPreset,
  {
    maxImgDim: number;
    targetSsim: number;
    minQuality: number;
    maxQuality: number;
    scanScale: number;
    scanTargetSsim: number;
  }
> = {
  high: {
    maxImgDim: 2200,
    targetSsim: 0.976,
    minQuality: 0.68,
    maxQuality: 0.86,
    scanScale: 1.95,
    scanTargetSsim: 0.97,
  },
  balanced: {
    maxImgDim: 1500,
    targetSsim: 0.946,
    minQuality: 0.52,
    maxQuality: 0.76,
    scanScale: 1.45,
    scanTargetSsim: 0.94,
  },
  max: {
    maxImgDim: 1050,
    targetSsim: 0.9,
    minQuality: 0.36,
    maxQuality: 0.62,
    scanScale: 1.05,
    scanTargetSsim: 0.89,
  },
};

type ResolvedColorSpace =
  | { kind: 'rgb'; channels: 3 }
  | { kind: 'gray'; channels: 1 }
  | { kind: 'indexed-rgb'; channels: 1; hival: number; palette: Uint8Array };

async function inflateDeflate(raw: Uint8Array): Promise<Uint8Array | null> {
  if (typeof DecompressionStream === 'undefined') return null;
  try {
    const ds = new DecompressionStream('deflate');
    const writer = ds.writable.getWriter();
    await writer.write(raw as Uint8Array<ArrayBuffer>);
    await writer.close();
    const out = await new Response(ds.readable).arrayBuffer();
    return new Uint8Array(out);
  } catch {
    return null;
  }
}

async function compressDeflateLossless(raw: Uint8Array): Promise<Uint8Array | null> {
  if (typeof CompressionStream === 'undefined') return null;
  try {
    const cs = new CompressionStream('deflate');
    const writer = cs.writable.getWriter();
    await writer.write(raw as Uint8Array<ArrayBuffer>);
    await writer.close();
    const out = await new Response(cs.readable).arrayBuffer();
    return new Uint8Array(out);
  } catch {
    return null;
  }
}

function hashRawBytes(bytes: Uint8Array): string {
  let h1 = 2166136261;
  const step = Math.max(1, Math.floor(bytes.length / 256));
  for (let i = 0; i < bytes.length; i += step) {
    h1 ^= bytes[i];
    h1 = Math.imul(h1, 16777619);
  }
  return `${bytes.length}:${h1 >>> 0}`;
}

function getPdfNumber(dict: PDFDict, key: string): number | null {
  const val = dict.lookup(PDFName.of(key));
  return val instanceof PDFNumber ? val.asNumber() : null;
}

function resolvePdfFilter(doc: PDFDocument, rawFilter: unknown): PDFName | null {
  if (!rawFilter) return null;
  const looked = doc.context.lookup(rawFilter as never);
  if (looked instanceof PDFName) return looked;
  if (looked instanceof PDFArray && looked.size() === 1) {
    const item = doc.context.lookup(looked.get(0));
    return item instanceof PDFName ? item : null;
  }
  return null;
}

function resolvePdfColorSpace(
  doc: PDFDocument,
  rawSpace: unknown,
): ResolvedColorSpace | null {
  if (!rawSpace) return null;
  const space = doc.context.lookup(rawSpace as never);

  if (space === PDFName.of('DeviceRGB') || space === PDFName.of('CalRGB')) {
    return { kind: 'rgb', channels: 3 };
  }
  if (space === PDFName.of('DeviceGray') || space === PDFName.of('CalGray')) {
    return { kind: 'gray', channels: 1 };
  }

  if (space instanceof PDFArray && space.size() >= 2) {
    const tag = space.get(0);
    if (tag === PDFName.of('ICCBased')) {
      const profile = doc.context.lookup(space.get(1));
      if (profile instanceof PDFRawStream) {
        const n = getPdfNumber(profile.dict, 'N');
        if (n === 3) return { kind: 'rgb', channels: 3 };
        if (n === 1) return { kind: 'gray', channels: 1 };
      }
    } else if (tag === PDFName.of('Indexed') && space.size() >= 4) {
      const base = resolvePdfColorSpace(doc, space.get(1));
      if (!base || base.kind !== 'rgb') return null;
      const hivalObj = doc.context.lookup(space.get(2));
      const hival = hivalObj instanceof PDFNumber ? hivalObj.asNumber() : 255;
      const lookupObj = doc.context.lookup(space.get(3));
      let palette: Uint8Array | null = null;
      if (lookupObj instanceof PDFRawStream) {
        palette = lookupObj.contents;
      } else if (
        lookupObj instanceof PDFHexString ||
        lookupObj instanceof PDFString
      ) {
        palette = lookupObj.asBytes();
      }
      if (palette && palette.length >= (hival + 1) * 3) {
        return { kind: 'indexed-rgb', channels: 1, hival, palette };
      }
    }
  }

  return null;
}

function resolveDecodeParms(doc: PDFDocument, dict: PDFDict): PDFDict | null {
  const raw = dict.get(PDFName.of('DecodeParms'));
  if (!raw) return null;
  const looked = doc.context.lookup(raw);
  if (looked instanceof PDFDict) return looked;
  if (looked instanceof PDFArray && looked.size() >= 1) {
    const first = doc.context.lookup(looked.get(0));
    return first instanceof PDFDict ? first : null;
  }
  return null;
}

function paethPredictor(a: number, b: number, c: number): number {
  const p = a + b - c;
  const pa = Math.abs(p - a);
  const pb = Math.abs(p - b);
  const pc = Math.abs(p - c);
  if (pa <= pb && pa <= pc) return a;
  if (pb <= pc) return b;
  return c;
}

function unfilterFlatePixels(
  inflated: Uint8Array,
  width: number,
  height: number,
  channels: number,
  predictor: number,
): Uint8Array | null {
  const stride = width * channels;
  const expectedPixels = height * stride;

  if (predictor <= 1) {
    return inflated.length >= expectedPixels
      ? inflated.subarray(0, expectedPixels)
      : null;
  }

  // TIFF Predictor 2 (horizontal differencing)
  if (predictor === 2) {
    if (inflated.length < expectedPixels) return null;
    const out = new Uint8Array(expectedPixels);
    for (let y = 0; y < height; y++) {
      const rowOff = y * stride;
      for (let x = 0; x < stride; x++) {
        const left = x >= channels ? out[rowOff + x - channels] : 0;
        out[rowOff + x] = (inflated[rowOff + x] + left) & 0xff;
      }
    }
    return out;
  }

  // PNG Predictors 10..15 (1 filter byte precedes each scanline)
  if (predictor >= 10 && predictor <= 15) {
    const rowPacket = 1 + stride;
    if (inflated.length < height * rowPacket) return null;
    const out = new Uint8Array(expectedPixels);

    for (let y = 0; y < height; y++) {
      const srcRow = y * rowPacket;
      const dstRow = y * stride;
      const prevRow = (y - 1) * stride;
      const fType = inflated[srcRow];

      for (let x = 0; x < stride; x++) {
        const val = inflated[srcRow + 1 + x];
        const left = x >= channels ? out[dstRow + x - channels] : 0;
        const up = y > 0 ? out[prevRow + x] : 0;
        const upLeft =
          y > 0 && x >= channels ? out[prevRow + x - channels] : 0;

        let decodedByte = val;
        if (fType === 1) decodedByte = val + left;
        else if (fType === 2) decodedByte = val + up;
        else if (fType === 3) decodedByte = val + ((left + up) >> 1);
        else if (fType === 4) decodedByte = val + paethPredictor(left, up, upLeft);

        out[dstRow + x] = decodedByte & 0xff;
      }
    }
    return out;
  }

  return null;
}

function applyGrayscaleToCanvas(canvas: WorkCanvas): void {
  const ctx = canvas.getContext('2d') as
    | CanvasRenderingContext2D
    | OffscreenCanvasRenderingContext2D
    | null;
  if (!ctx) return;
  const imgData = ctx.getImageData(0, 0, canvas.width, canvas.height);
  const d = imgData.data;
  for (let i = 0; i < d.length; i += 4) {
    const lum = Math.round(0.299 * d[i] + 0.587 * d[i + 1] + 0.114 * d[i + 2]);
    d[i] = lum;
    d[i + 1] = lum;
    d[i + 2] = lum;
  }
  ctx.putImageData(imgData, 0, 0);
}

/**
 * Mode A: Smart Vector Compression
 * Keeps text, fonts, vector lines, and links 100% untouched while decoding & optimizing
 * DCTDecode, FlateDecode (raw & PNG-predicted), ICCBased, Indexed, and SMask images,
 * deduplicating identical recompressed streams, and stripping page thumbnails/PieceInfo.
 */
export async function compressPdfSmartVector(
  inputBytes: ArrayBuffer,
  opts: PdfCompressOptions,
): Promise<PdfCompressResult> {
  const cfg = SMART_PRESET_CFG[opts.preset];
  const doc = await PDFDocument.load(inputBytes.slice(0));
  if (doc.getPageCount() > WORKSPACE_LIMITS.MAX_PDF_PAGES) {
    throw new Error(
      `This document has ${doc.getPageCount()} pages, exceeding the ${WORKSPACE_LIMITS.MAX_PDF_PAGES}-page browser safety limit.`,
    );
  }
  const pageCount = doc.getPageCount();

  // Losslessly strip embedded thumbnail caches & private app PieceInfo bloat
  doc.catalog.delete(PDFName.of('PieceInfo'));
  for (const page of doc.getPages()) {
    page.node.delete(PDFName.of('Thumb'));
    page.node.delete(PDFName.of('PieceInfo'));
  }

  const indirectObjects = doc.context.enumerateIndirectObjects();

  let imagesScanned = 0;
  let imagesCompressed = 0;
  let ssimSum = 0;
  let ssimCount = 0;

  const imageCache = new Map<
    string,
    { width: number; height: number; bytes: Uint8Array; ssim: number }
  >();

  for (let idx = 0; idx < indirectObjects.length; idx++) {
    const [ref, obj] = indirectObjects[idx];
    if (!(obj instanceof PDFRawStream)) continue;

    const dict = obj.dict;
    const subtype = dict.get(PDFName.of('Subtype'));

    // Losslessly deflate uncompressed non-image streams
    if (subtype !== PDFName.of('Image')) {
      if (!dict.has(PDFName.of('Filter')) && obj.contents.length > 384) {
        const deflated = await compressDeflateLossless(obj.contents);
        if (deflated && deflated.length < obj.contents.length * 0.92) {
          const newDict = dict.clone(doc.context);
          newDict.set(PDFName.of('Filter'), PDFName.of('FlateDecode'));
          newDict.set(PDFName.of('Length'), PDFNumber.of(deflated.length));
          doc.context.assign(ref, PDFRawStream.of(newDict, deflated));
        }
      }
      continue;
    }

    // Keep stencil masks & custom Decode mappings untouched; SMask RGB keeps exact width/height
    if (
      dict.has(PDFName.of('Mask')) ||
      dict.has(PDFName.of('ImageMask')) ||
      dict.has(PDFName.of('Decode'))
    ) {
      continue;
    }
    const hasSMask = dict.has(PDFName.of('SMask'));
    const filter = resolvePdfFilter(doc, dict.get(PDFName.of('Filter')));
    const width = getPdfNumber(dict, 'Width');
    const height = getPdfNumber(dict, 'Height');
    const bpc = getPdfNumber(dict, 'BitsPerComponent') ?? 8;
    const resolvedSpace = resolvePdfColorSpace(
      doc,
      dict.get(PDFName.of('ColorSpace')),
    );

    if (!width || !height || width < 32 || height < 32 || bpc !== 8) continue;
    if (!resolvedSpace && filter !== PDFName.of('DCTDecode')) continue;

    imagesScanned++;
    const oldBytes = obj.contents;
    const sig = `${hashRawBytes(oldBytes)}|${width}x${height}|${hasSMask ? 'sm' : 'ns'}|${opts.grayscale ? 'g' : 'c'}`;
    const cached = imageCache.get(sig);
    if (cached && cached.bytes.length < oldBytes.length * 0.94) {
      const newDict = dict.clone(doc.context);
      newDict.set(PDFName.of('Filter'), PDFName.of('DCTDecode'));
      newDict.set(PDFName.of('Width'), PDFNumber.of(cached.width));
      newDict.set(PDFName.of('Height'), PDFNumber.of(cached.height));
      newDict.set(PDFName.of('BitsPerComponent'), PDFNumber.of(8));
      newDict.set(PDFName.of('ColorSpace'), PDFName.of('DeviceRGB'));
      newDict.set(PDFName.of('Length'), PDFNumber.of(cached.bytes.length));
      newDict.delete(PDFName.of('DecodeParms'));
      doc.context.assign(ref, PDFRawStream.of(newDict, cached.bytes));
      imagesCompressed++;
      ssimSum += cached.ssim;
      ssimCount++;
      continue;
    }

    try {
      let sourceCanvas: WorkCanvas | null = null;
      let targetW = width;
      let targetH = height;
      const maxEdge = Math.max(width, height);
      if (!hasSMask && maxEdge > cfg.maxImgDim) {
        const ratio = cfg.maxImgDim / maxEdge;
        targetW = Math.max(1, Math.round(width * ratio));
        targetH = Math.max(1, Math.round(height * ratio));
      }

      if (filter === PDFName.of('DCTDecode')) {
        const decoded = await decodeBlobToSource(
          new Blob([new Uint8Array(oldBytes)], { type: 'image/jpeg' }),
        );
        try {
          sourceCanvas = drawImageCrisp(
            decoded.source,
            width,
            height,
            targetW,
            targetH,
            true,
          );
        } finally {
          decoded.release();
        }
      } else if (filter === PDFName.of('FlateDecode') && resolvedSpace) {
        const inflated = await inflateDeflate(oldBytes);
        if (!inflated) continue;

        const parms = resolveDecodeParms(doc, dict);
        const predictor = parms ? (getPdfNumber(parms, 'Predictor') ?? 1) : 1;
        const parmCols = parms ? getPdfNumber(parms, 'Columns') : null;
        const parmColors = parms ? getPdfNumber(parms, 'Colors') : null;
        if (parmCols && parmCols !== width) continue;
        if (parmColors && parmColors !== resolvedSpace.channels) continue;

        const rawPixels = unfilterFlatePixels(
          inflated,
          width,
          height,
          resolvedSpace.channels,
          predictor,
        );
        if (!rawPixels) continue;

        // Avoid degrading tiny palette icons unless big enough to save real MBs
        if (resolvedSpace.kind === 'indexed-rgb' && maxEdge < 220) continue;

        const rawCanvas = createWorkCanvas(width, height);
        const rctx = getWorkContext2d(rawCanvas);
        const imgData = rctx.createImageData(width, height);
        const dst = imgData.data;

        if (resolvedSpace.kind === 'rgb') {
          for (let p = 0, s = 0; p < dst.length; p += 4, s += 3) {
            dst[p] = rawPixels[s];
            dst[p + 1] = rawPixels[s + 1];
            dst[p + 2] = rawPixels[s + 2];
            dst[p + 3] = 255;
          }
        } else if (resolvedSpace.kind === 'gray') {
          for (let p = 0, s = 0; p < dst.length; p += 4, s++) {
            const v = rawPixels[s];
            dst[p] = v;
            dst[p + 1] = v;
            dst[p + 2] = v;
            dst[p + 3] = 255;
          }
        } else {
          const { hival, palette } = resolvedSpace;
          for (let p = 0, s = 0; p < dst.length; p += 4, s++) {
            const cIdx = Math.min(hival, rawPixels[s]) * 3;
            dst[p] = palette[cIdx];
            dst[p + 1] = palette[cIdx + 1];
            dst[p + 2] = palette[cIdx + 2];
            dst[p + 3] = 255;
          }
        }

        rctx.putImageData(imgData, 0, 0);
        sourceCanvas = drawImageCrisp(
          rawCanvas,
          width,
          height,
          targetW,
          targetH,
          true,
        );
      }

      if (!sourceCanvas) continue;
      if (opts.grayscale) applyGrayscaleToCanvas(sourceCanvas);

      const perceptual = await compressCanvasPerceptual(sourceCanvas, {
        mimeType: 'image/jpeg',
        targetSsim: cfg.targetSsim,
        minQuality: cfg.minQuality,
        maxQuality: cfg.maxQuality,
        strictQualityBounds: opts.preset !== 'high',
        cleanPaperBackground: opts.preset !== 'high',
        searchIterations: 4,
      });
      const newBytes = new Uint8Array(await perceptual.blob.arrayBuffer());

      if (newBytes.length < oldBytes.length * 0.94) {
        const newDict = dict.clone(doc.context);
        newDict.set(PDFName.of('Filter'), PDFName.of('DCTDecode'));
        newDict.set(PDFName.of('Width'), PDFNumber.of(sourceCanvas.width));
        newDict.set(PDFName.of('Height'), PDFNumber.of(sourceCanvas.height));
        newDict.set(PDFName.of('BitsPerComponent'), PDFNumber.of(8));
        newDict.set(PDFName.of('ColorSpace'), PDFName.of('DeviceRGB'));
        newDict.set(PDFName.of('Length'), PDFNumber.of(newBytes.length));
        newDict.delete(PDFName.of('DecodeParms'));

        doc.context.assign(ref, PDFRawStream.of(newDict, newBytes));
        imageCache.set(sig, {
          width: sourceCanvas.width,
          height: sourceCanvas.height,
          bytes: newBytes,
          ssim: perceptual.ssimScore,
        });
        imagesCompressed++;
        ssimSum += perceptual.ssimScore;
        ssimCount++;
      }
    } catch {
      // Preserve original stream if single image decode fails
    }

    if (opts.onProgress && indirectObjects.length > 0 && idx % 6 === 0) {
      opts.onProgress(
        Math.min(88, Math.round(((idx + 1) / indirectObjects.length) * 88)),
      );
    }
  }

  const saved = await doc.save({
    useObjectStreams: true,
    updateFieldAppearances: false,
  });
  const outBuf = new Uint8Array(saved).buffer;
  opts.onProgress?.(100);

  if (outBuf.byteLength >= inputBytes.byteLength) {
    return {
      bytes: inputBytes,
      pageCount,
      imagesScanned,
      imagesCompressed: 0,
      usedFallbackOriginal: true,
      avgSsim: 1,
      actualModeUsed: 'smart',
    };
  }

  return {
    bytes: outBuf,
    pageCount,
    imagesScanned,
    imagesCompressed,
    usedFallbackOriginal: false,
    avgSsim: ssimCount > 0 ? ssimSum / ssimCount : 1,
    actualModeUsed: 'smart',
  };
}

/**
 * Mode B: Calibrated Scan / Target-Budget Compression
 */
async function compressPdfRasterScan(
  inputBytes: ArrayBuffer,
  opts: PdfCompressOptions,
): Promise<PdfCompressResult> {
  const { getPdfJsDoc } = await import('./pdfUtils');
  const cfg = SMART_PRESET_CFG[opts.preset];
  const out = await PDFDocument.create();

  let proxy: Awaited<ReturnType<typeof getPdfJsDoc>> | null = null;
  let ssimSum = 0;
  try {
    proxy = await getPdfJsDoc(inputBytes);
    const numPages = Math.max(1, proxy.numPages);
    const origAvgPageBytes = inputBytes.byteLength / numPages;
    const explicitBudget =
      opts.targetTotalBytes && opts.targetTotalBytes > 0
        ? (opts.targetTotalBytes * 0.91) / numPages
        : null;
    const pageBudgetBytes = explicitBudget ?? origAvgPageBytes * 0.84;

    // Tight byte budgets benefit from a modest initial pixel cap so JPEG quality stays clean
    const dynamicMaxDim =
      explicitBudget && explicitBudget < 55 * 1024
        ? Math.min(cfg.maxImgDim, 920)
        : explicitBudget && explicitBudget < 100 * 1024
          ? Math.min(cfg.maxImgDim, 1180)
          : cfg.maxImgDim;

    for (let n = 1; n <= numPages; n++) {
      const page = await proxy.getPage(n);
      const origVp = page.getViewport({ scale: 1 });
      const rawLongEdge = Math.max(1, origVp.width, origVp.height);
      const effectiveScale = Math.min(cfg.scanScale, dynamicMaxDim / rawLongEdge);
      const targetVp = page.getViewport({ scale: effectiveScale });

      const canvas = document.createElement('canvas');
      canvas.width = Math.max(1, Math.round(targetVp.width));
      canvas.height = Math.max(1, Math.round(targetVp.height));
      const ctx = canvas.getContext('2d');
      if (!ctx) throw new Error('Canvas 2D context is unavailable.');

      ctx.fillStyle = '#ffffff';
      ctx.fillRect(0, 0, canvas.width, canvas.height);
      ctx.imageSmoothingEnabled = true;
      ctx.imageSmoothingQuality = 'high';

      await page.render({
        canvas,
        canvasContext: ctx,
        viewport: targetVp,
      }).promise;

      if (opts.grayscale) applyGrayscaleToCanvas(canvas);

      let chosen = await compressCanvasPerceptual(canvas, {
        mimeType: 'image/jpeg',
        targetSsim: cfg.scanTargetSsim,
        minQuality: cfg.minQuality,
        maxQuality: cfg.maxQuality,
        strictQualityBounds: opts.preset !== 'high' || explicitBudget !== null,
        cleanPaperBackground: true,
        searchIterations: 4,
      });

      // Adaptive byte-budget pass when a page still exceeds budget
      if (chosen.blob.size > Math.max(36 * 1024, pageBudgetBytes)) {
        const ratio = Math.max(
          0.56,
          Math.min(0.86, Math.sqrt(pageBudgetBytes / chosen.blob.size) * 0.94),
        );
        const shrinkW = Math.max(360, Math.round(canvas.width * ratio));
        const shrinkH = Math.max(360, Math.round(canvas.height * ratio));
        const steppedCanvas = drawImageCrisp(
          canvas,
          canvas.width,
          canvas.height,
          shrinkW,
          shrinkH,
          true,
        );
        const tight = await compressCanvasPerceptual(steppedCanvas, {
          mimeType: 'image/jpeg',
          targetSsim: Math.max(0.85, cfg.scanTargetSsim - 0.04),
          minQuality: explicitBudget ? 0.28 : Math.max(0.32, cfg.minQuality - 0.06),
          maxQuality: Math.max(0.48, cfg.maxQuality - 0.1),
          strictQualityBounds: true,
          cleanPaperBackground: true,
          searchIterations: 4,
        });
        if (tight.blob.size < chosen.blob.size * 0.92) {
          chosen = tight;
        }
      }

      ssimSum += chosen.ssimScore;

      const img = await out.embedJpg(
        new Uint8Array(await chosen.blob.arrayBuffer()),
      );
      const outPage = out.addPage([origVp.width, origVp.height]);
      outPage.drawImage(img, {
        x: 0,
        y: 0,
        width: origVp.width,
        height: origVp.height,
      });

      opts.onProgress?.(Math.round((n / numPages) * 94));
      if (n % 3 === 0) {
        await new Promise((r) => setTimeout(r, 0));
      }
    }

    const outBytes = await out.save({
      useObjectStreams: true,
      updateFieldAppearances: false,
    });
    const outBuf = new Uint8Array(outBytes).buffer;
    opts.onProgress?.(100);

    if (outBuf.byteLength >= inputBytes.byteLength) {
      return {
        bytes: inputBytes,
        pageCount: numPages,
        imagesScanned: numPages,
        imagesCompressed: 0,
        usedFallbackOriginal: true,
        avgSsim: 1,
        actualModeUsed: 'scan',
      };
    }

    return {
      bytes: outBuf,
      pageCount: numPages,
      imagesScanned: numPages,
      imagesCompressed: numPages,
      usedFallbackOriginal: false,
      avgSsim: ssimSum / numPages,
      actualModeUsed: 'scan',
    };
  } finally {
    if (proxy) await proxy.destroy().catch(() => {});
  }
}

/**
 * Mode C: Hybrid Auto-Optimize
 * Runs Smart Vector first to preserve crisp vector text; if savings are modest or
 * a smaller Target Size is required, benchmarks Scan optimization and keeps whichever
 * produces the smaller valid PDF without inflating the original.
 */
async function compressPdfHybrid(
  inputBytes: ArrayBuffer,
  opts: PdfCompressOptions,
): Promise<PdfCompressResult> {
  const smartRes = await compressPdfSmartVector(inputBytes, {
    ...opts,
    mode: 'smart',
    onProgress: (p) => opts.onProgress?.(Math.round(p * 0.4)),
  });

  const targetBytes =
    opts.targetTotalBytes && opts.targetTotalBytes > 0
      ? opts.targetTotalBytes
      : Math.round(
          inputBytes.byteLength *
            (opts.preset === 'max' ? 0.42 : opts.preset === 'balanced' ? 0.65 : 0.85),
        );

  const goodEnoughSmart =
    !smartRes.usedFallbackOriginal &&
    (opts.targetTotalBytes
      ? smartRes.bytes.byteLength <= opts.targetTotalBytes
      : smartRes.bytes.byteLength <= inputBytes.byteLength * 0.78);

  if (goodEnoughSmart) {
    opts.onProgress?.(100);
    return smartRes;
  }

  const scanRes = await compressPdfRasterScan(inputBytes, {
    ...opts,
    mode: 'scan',
    targetTotalBytes: targetBytes,
    onProgress: (p) => opts.onProgress?.(40 + Math.round(p * 0.6)),
  });

  if (
    !scanRes.usedFallbackOriginal &&
    scanRes.bytes.byteLength < smartRes.bytes.byteLength
  ) {
    return scanRes;
  }

  return smartRes;
}

export async function compressPdfDocument(
  inputBytes: ArrayBuffer,
  opts: PdfCompressOptions,
): Promise<PdfCompressResult> {
  if (opts.mode === 'smart') {
    return compressPdfSmartVector(inputBytes, opts);
  }
  if (opts.mode === 'scan') {
    return compressPdfRasterScan(inputBytes, opts);
  }
  return compressPdfHybrid(inputBytes, opts);
}
