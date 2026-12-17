import { PDFDict, PDFDocument, PDFName, PDFNumber, PDFRawStream } from 'pdf-lib';
import { canvasToBlob, drawImageCrisp } from './imageUtils';
import { WORKSPACE_LIMITS } from './limits';

export type PdfCompressionMode = 'smart' | 'scan';
export type PdfCompressionPreset = 'high' | 'balanced' | 'max';

export interface PdfCompressOptions {
  mode: PdfCompressionMode;
  preset: PdfCompressionPreset;
  grayscale?: boolean;
  onProgress?: (pct: number) => void;
}

export interface PdfCompressResult {
  bytes: ArrayBuffer;
  pageCount: number;
  imagesScanned: number;
  imagesCompressed: number;
  usedFallbackOriginal: boolean;
}

const SMART_PRESET_CFG: Record<
  PdfCompressionPreset,
  { maxImgDim: number; quality: number; scanScale: number; scanQuality: number }
> = {
  high: { maxImgDim: 2200, quality: 0.86, scanScale: 1.85, scanQuality: 0.84 },
  balanced: { maxImgDim: 1500, quality: 0.76, scanScale: 1.45, scanQuality: 0.74 },
  max: { maxImgDim: 1050, quality: 0.62, scanScale: 1.1, scanQuality: 0.62 },
};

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

function decodeBlobToImage(blob: Blob): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const url = URL.createObjectURL(blob);
    const img = new Image();
    img.onload = () => {
      URL.revokeObjectURL(url);
      resolve(img);
    };
    img.onerror = () => {
      URL.revokeObjectURL(url);
      reject(new Error('Image decode failed'));
    };
    img.src = url;
  });
}

function getPdfNumber(dict: PDFDict, key: string): number | null {
  const val = dict.get(PDFName.of(key));
  return val instanceof PDFNumber ? val.asNumber() : null;
}

function applyGrayscaleToCanvas(canvas: HTMLCanvasElement): void {
  const ctx = canvas.getContext('2d');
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
 * Mode A: Vector-preserving PDF compression.
 * Keeps all text, fonts, links, and vector paths untouched while recompressing
 * oversized embedded JPEG & raw Flate RGB/Grayscale image streams in-place.
 */
async function compressPdfSmartVector(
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
  const indirectObjects = doc.context.enumerateIndirectObjects();

  let imagesScanned = 0;
  let imagesCompressed = 0;

  for (let idx = 0; idx < indirectObjects.length; idx++) {
    const [ref, obj] = indirectObjects[idx];
    if (!(obj instanceof PDFRawStream)) continue;

    const dict = obj.dict;
    const subtype = dict.get(PDFName.of('Subtype'));
    if (subtype !== PDFName.of('Image')) continue;

    // Skip masked/custom-indexed/CMYK streams so visual fidelity never breaks
    if (
      dict.has(PDFName.of('SMask')) ||
      dict.has(PDFName.of('Mask')) ||
      dict.has(PDFName.of('ImageMask')) ||
      dict.has(PDFName.of('Decode'))
    ) {
      continue;
    }

    const filter = dict.get(PDFName.of('Filter'));
    const width = getPdfNumber(dict, 'Width');
    const height = getPdfNumber(dict, 'Height');
    const bpc = getPdfNumber(dict, 'BitsPerComponent') ?? 8;
    const colorSpace = dict.get(PDFName.of('ColorSpace'));
    if (!width || !height || width < 32 || height < 32 || bpc !== 8) continue;

    imagesScanned++;
    const oldBytes = obj.contents;

    try {
      let sourceCanvas: HTMLCanvasElement | null = null;
      let targetW = width;
      let targetH = height;
      const maxEdge = Math.max(width, height);
      if (maxEdge > cfg.maxImgDim) {
        const ratio = cfg.maxImgDim / maxEdge;
        targetW = Math.max(1, Math.round(width * ratio));
        targetH = Math.max(1, Math.round(height * ratio));
      }

      if (filter === PDFName.of('DCTDecode')) {
        const img = await decodeBlobToImage(
          new Blob([new Uint8Array(oldBytes)], { type: 'image/jpeg' }),
        );
        sourceCanvas = drawImageCrisp(img, width, height, targetW, targetH, true);
      } else if (
        filter === PDFName.of('FlateDecode') &&
        (colorSpace === PDFName.of('DeviceRGB') ||
          colorSpace === PDFName.of('DeviceGray'))
      ) {
        const inflated = await inflateDeflate(oldBytes);
        if (!inflated) continue;
        const channels = colorSpace === PDFName.of('DeviceGray') ? 1 : 3;
        if (inflated.length < width * height * channels) continue;

        const rawCanvas = document.createElement('canvas');
        rawCanvas.width = width;
        rawCanvas.height = height;
        const rctx = rawCanvas.getContext('2d');
        if (!rctx) continue;

        const imgData = rctx.createImageData(width, height);
        const dst = imgData.data;
        if (channels === 3) {
          for (let p = 0, s = 0; p < dst.length; p += 4, s += 3) {
            dst[p] = inflated[s];
            dst[p + 1] = inflated[s + 1];
            dst[p + 2] = inflated[s + 2];
            dst[p + 3] = 255;
          }
        } else {
          for (let p = 0, s = 0; p < dst.length; p += 4, s++) {
            const v = inflated[s];
            dst[p] = v;
            dst[p + 1] = v;
            dst[p + 2] = v;
            dst[p + 3] = 255;
          }
        }
        rctx.putImageData(imgData, 0, 0);
        sourceCanvas = drawImageCrisp(rawCanvas, width, height, targetW, targetH, true);
      }

      if (!sourceCanvas) continue;
      if (opts.grayscale) applyGrayscaleToCanvas(sourceCanvas);

      const newJpegBlob = await canvasToBlob(sourceCanvas, 'image/jpeg', cfg.quality);
      const newBytes = new Uint8Array(await newJpegBlob.arrayBuffer());

      // Only swap if strictly smaller (>= 8% gain on the stream)
      if (newBytes.length < oldBytes.length * 0.92) {
        const newDict = dict.clone(doc.context);
        newDict.set(PDFName.of('Filter'), PDFName.of('DCTDecode'));
        newDict.set(PDFName.of('Width'), PDFNumber.of(sourceCanvas.width));
        newDict.set(PDFName.of('Height'), PDFNumber.of(sourceCanvas.height));
        newDict.set(PDFName.of('BitsPerComponent'), PDFNumber.of(8));
        newDict.set(
          PDFName.of('ColorSpace'),
          colorSpace === PDFName.of('DeviceGray')
            ? PDFName.of('DeviceGray')
            : PDFName.of('DeviceRGB'),
        );
        newDict.set(PDFName.of('Length'), PDFNumber.of(newBytes.length));
        newDict.delete(PDFName.of('DecodeParms'));

        doc.context.assign(ref, PDFRawStream.of(newDict, newBytes));
        imagesCompressed++;
      }
    } catch {
      // Preserve original image stream if any single image decode fails
    }

    if (opts.onProgress && indirectObjects.length > 0) {
      opts.onProgress(Math.min(88, Math.round(((idx + 1) / indirectObjects.length) * 88)));
    }
  }

  const saved = await doc.save({ useObjectStreams: true });
  const outBuf = new Uint8Array(saved).buffer;
  opts.onProgress?.(100);

  if (outBuf.byteLength >= inputBytes.byteLength) {
    return {
      bytes: inputBytes,
      pageCount,
      imagesScanned,
      imagesCompressed: 0,
      usedFallbackOriginal: true,
    };
  }

  return {
    bytes: outBuf,
    pageCount,
    imagesScanned,
    imagesCompressed,
    usedFallbackOriginal: false,
  };
}

/**
 * Mode B: Deterministic 1x-DPI Scan/Flatten compression (no Retina 2x bloat).
 */
async function compressPdfRasterScan(
  inputBytes: ArrayBuffer,
  opts: PdfCompressOptions,
): Promise<PdfCompressResult> {
  const cfg = SMART_PRESET_CFG[opts.preset];
  const { getPdfJsDoc } = await import('./pdfUtils');

  let proxy: Awaited<ReturnType<typeof getPdfJsDoc>> | null = null;
  try {
    proxy = await getPdfJsDoc(inputBytes);
    const out = await PDFDocument.create();
    out.setCreator('BitsFlow by Grawity');

    for (let n = 1; n <= proxy.numPages; n++) {
      const page = await proxy.getPage(n);
      const origVp = page.getViewport({ scale: 1 });
      const targetVp = page.getViewport({ scale: cfg.scanScale });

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

      const jpegBlob = await canvasToBlob(canvas, 'image/jpeg', cfg.scanQuality);
      const img = await out.embedJpg(new Uint8Array(await jpegBlob.arrayBuffer()));
      const outPage = out.addPage([origVp.width, origVp.height]);
      outPage.drawImage(img, {
        x: 0,
        y: 0,
        width: origVp.width,
        height: origVp.height,
      });

      opts.onProgress?.(Math.round((n / proxy.numPages) * 92));
    }

    const outBytes = await out.save({ useObjectStreams: true });
    const outBuf = new Uint8Array(outBytes).buffer;
    opts.onProgress?.(100);

    return {
      bytes: outBuf,
      pageCount: proxy.numPages,
      imagesScanned: proxy.numPages,
      imagesCompressed: proxy.numPages,
      usedFallbackOriginal: false,
    };
  } finally {
    if (proxy) await proxy.destroy().catch(() => {});
  }
}

export async function compressPdfDocument(
  inputBytes: ArrayBuffer,
  opts: PdfCompressOptions,
): Promise<PdfCompressResult> {
  if (opts.mode === 'smart') {
    return compressPdfSmartVector(inputBytes, opts);
  }
  return compressPdfRasterScan(inputBytes, opts);
}
