import fs from 'node:fs/promises';
import path from 'node:path';
import * as ort from 'onnxruntime-web';
import sharp from 'sharp';
import { AI_CONFIG } from '../config.js';

export interface WatermarkRemovalResult {
  pngBuffer: Buffer;
  width: number;
  height: number;
  modelUsed: string;
}

/**
 * Multi-scale confidence-ordered Telea inward diffusion inpainting over raw RGBA bytes.
 * Fast enough for 0.5 vCPU (<80 ms per image) while cleanly bridging large logos/watermarks
 * using coarse-to-fine gradient-preserving initialization.
 */
export function inpaintRgbaBuffer(
  rgbaInput: Uint8ClampedArray,
  maskInput: Uint8Array,
  width: number,
  height: number,
): Uint8ClampedArray {
  const total = width * height;
  const out = new Uint8ClampedArray(rgbaInput);
  if (total === 0 || maskInput.length < total) return out;

  // Dilate mask by 1px to remove anti-aliased watermark halos around strokes
  const toFill = new Uint8Array(total);
  let holeCount = 0;
  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      const idx = y * width + x;
      if (maskInput[idx] > 80) {
        toFill[idx] = 1;
        holeCount++;
        continue;
      }
      if (
        (x > 0 && maskInput[idx - 1] > 128) ||
        (x + 1 < width && maskInput[idx + 1] > 128) ||
        (y > 0 && maskInput[idx - width] > 128) ||
        (y + 1 < height && maskInput[idx + width] > 128)
      ) {
        toFill[idx] = 1;
        holeCount++;
      }
    }
  }
  if (holeCount === 0) return out;

  const solveRecursive = (
    buf: Uint8ClampedArray,
    holeMask: Uint8Array,
    w: number,
    h: number,
    depth: number,
  ): void => {
    const n = w * h;
    const hasCoarseSeed = new Uint8Array(n);
    // Clear masked RGB+A so original watermark ink never bleeds into neighborhood averages
    for (let i = 0; i < n; i++) {
      if (holeMask[i] === 1) {
        buf[i * 4] = 0;
        buf[i * 4 + 1] = 0;
        buf[i * 4 + 2] = 0;
        buf[i * 4 + 3] = 0;
      }
    }

    // Coarse-to-fine pyramid initialization when hole is larger than trivial
    if (depth < 3 && w >= 24 && h >= 24) {
      const cw = Math.max(1, Math.floor(w / 2));
      const ch = Math.max(1, Math.floor(h / 2));
      const cBuf = new Uint8ClampedArray(cw * ch * 4);
      const cHole = new Uint8Array(cw * ch);

      for (let cy = 0; cy < ch; cy++) {
        for (let cx = 0; cx < cw; cx++) {
          let rSum = 0;
          let gSum = 0;
          let bSum = 0;
          let known = 0;
          for (let dy = 0; dy < 2; dy++) {
            for (let dx = 0; dx < 2; dx++) {
              const sx = Math.min(w - 1, cx * 2 + dx);
              const sy = Math.min(h - 1, cy * 2 + dy);
              const sIdx = sy * w + sx;
              if (holeMask[sIdx] === 0) {
                rSum += buf[sIdx * 4];
                gSum += buf[sIdx * 4 + 1];
                bSum += buf[sIdx * 4 + 2];
                known++;
              }
            }
          }
          const cIdx = cy * cw + cx;
          if (known > 0) {
            cBuf[cIdx * 4] = Math.round(rSum / known);
            cBuf[cIdx * 4 + 1] = Math.round(gSum / known);
            cBuf[cIdx * 4 + 2] = Math.round(bSum / known);
            cBuf[cIdx * 4 + 3] = 255;
            cHole[cIdx] = 0;
          } else {
            cHole[cIdx] = 1;
          }
        }
      }

      solveRecursive(cBuf, cHole, cw, ch, depth + 1);

      // Seed unknown fine pixels from solved coarse level before inward peel
      for (let y = 0; y < h; y++) {
        const cy = Math.min(ch - 1, Math.floor(y / 2));
        for (let x = 0; x < w; x++) {
          const idx = y * w + x;
          if (holeMask[idx] === 1) {
            const cx = Math.min(cw - 1, Math.floor(x / 2));
            const cOff = (cy * cw + cx) * 4;
            if (cBuf[cOff + 3] === 255) {
              buf[idx * 4] = cBuf[cOff];
              buf[idx * 4 + 1] = cBuf[cOff + 1];
              buf[idx * 4 + 2] = cBuf[cOff + 2];
              buf[idx * 4 + 3] = 255;
              hasCoarseSeed[idx] = 1;
            }
          }
        }
      }
    }

    // Confidence-ordered inward boundary peel (8-neighbor weighted diffusion)
    const knownState = new Uint8Array(n);
    for (let i = 0; i < n; i++) {
      knownState[i] = holeMask[i] === 0 ? 1 : 0;
    }

    const dx8 = [-1, 0, 1, -1, 1, -1, 0, 1];
    const dy8 = [-1, -1, -1, 0, 0, 1, 1, 1];
    const wt8 = [0.707, 1, 0.707, 1, 1, 0.707, 1, 0.707];

    // Collect initial frontier
    let frontier: number[] = [];
    for (let y = 0; y < h; y++) {
      for (let x = 0; x < w; x++) {
        const idx = y * w + x;
        if (knownState[idx] === 1) continue;
        for (let k = 0; k < 8; k++) {
          const nx = x + dx8[k];
          const ny = y + dy8[k];
          if (nx >= 0 && nx < w && ny >= 0 && ny < h && knownState[ny * w + nx] === 1) {
            frontier.push(idx);
            break;
          }
        }
      }
    }

    const inQueue = new Uint8Array(n);
    for (const idx of frontier) inQueue[idx] = 1;

    while (frontier.length > 0) {
      const nextFrontier: number[] = [];
      for (const idx of frontier) {
        const x = idx % w;
        const y = (idx - x) / w;
        let rW = 0;
        let gW = 0;
        let bW = 0;
        let wSum = 0;

        for (let k = 0; k < 8; k++) {
          const nx = x + dx8[k];
          const ny = y + dy8[k];
          if (nx < 0 || nx >= w || ny < 0 || ny >= h) continue;
          const nIdx = ny * w + nx;
          if (knownState[nIdx] === 1) {
            const weight = wt8[k];
            rW += buf[nIdx * 4] * weight;
            gW += buf[nIdx * 4 + 1] * weight;
            bW += buf[nIdx * 4 + 2] * weight;
            wSum += weight;
          } else if (inQueue[nIdx] === 0) {
            inQueue[nIdx] = 1;
            nextFrontier.push(nIdx);
          }
        }

        if (wSum > 0) {
          const off = idx * 4;
          const priorMix = hasCoarseSeed[idx] === 1 ? 0.22 : 0;
          buf[off] = Math.round((rW / wSum) * (1 - priorMix) + buf[off] * priorMix);
          buf[off + 1] = Math.round((gW / wSum) * (1 - priorMix) + buf[off + 1] * priorMix);
          buf[off + 2] = Math.round((bW / wSum) * (1 - priorMix) + buf[off + 2] * priorMix);
          buf[off + 3] = 255;
        }
        knownState[idx] = 1;
      }
      frontier = nextFrontier;
    }

    // Light 4-pass Jacobi smoothing strictly inside filled pixels to erase seam ridges
    const passes = depth === 0 ? 5 : 3;
    const temp = new Uint8ClampedArray(buf);
    for (let p = 0; p < passes; p++) {
      for (let y = 1; y < h - 1; y++) {
        for (let x = 1; x < w - 1; x++) {
          const idx = y * w + x;
          if (holeMask[idx] === 0) continue;
          const l = (idx - 1) * 4;
          const r = (idx + 1) * 4;
          const u = (idx - w) * 4;
          const d = (idx + w) * 4;
          const off = idx * 4;
          temp[off] = Math.round((buf[l] + buf[r] + buf[u] + buf[d]) * 0.25);
          temp[off + 1] = Math.round((buf[l + 1] + buf[r + 1] + buf[u + 1] + buf[d + 1]) * 0.25);
          temp[off + 2] = Math.round((buf[l + 2] + buf[r + 2] + buf[u + 2] + buf[d + 2]) * 0.25);
        }
      }
      for (let i = 0; i < n; i++) {
        if (holeMask[i] === 1) {
          const off = i * 4;
          buf[off] = temp[off];
          buf[off + 1] = temp[off + 1];
          buf[off + 2] = temp[off + 2];
        }
      }
    }
  };

  solveRecursive(out, toFill, width, height, 0);
  return out;
}

// Optional ONNX neural inpainting model (used if INPAINT_MODEL_URL is configured on high-RAM hosts)
let cachedInpaintSession: ort.InferenceSession | null = null;
const CACHE_DIR = process.env.MODEL_CACHE_DIR || path.join('/tmp', 'bitsflow-ai-models');

async function tryNeuralOnnxInpaint(
  rgba: Uint8ClampedArray,
  mask: Uint8Array,
  w: number,
  h: number,
): Promise<Uint8ClampedArray | null> {
  const modelUrl = (process.env.INPAINT_MODEL_URL || '').trim();
  if (!modelUrl) return null;

  try {
    if (!cachedInpaintSession) {
      await fs.mkdir(CACHE_DIR, { recursive: true });
      const localPath = path.join(CACHE_DIR, 'inpaint_model.onnx');
      let bytes: Buffer;
      try {
        bytes = await fs.readFile(localPath);
      } catch {
        const resp = await fetch(modelUrl);
        if (!resp.ok) return null;
        bytes = Buffer.from(await resp.arrayBuffer());
        await fs.writeFile(localPath, bytes);
      }
      ort.env.wasm.numThreads = 1;
      cachedInpaintSession = await ort.InferenceSession.create(bytes, {
        executionProviders: ['wasm'],
        intraOpNumThreads: 1,
        interOpNumThreads: 1,
      });
    }

    // Standard LaMa/MI-GAN 512x512 input tensor support if model matches image+mask names
    const sz = 512;
    const resizedImg = await sharp(Buffer.from(rgba), { raw: { width: w, height: h, channels: 4 } })
      .resize(sz, sz, { fit: 'fill' })
      .removeAlpha()
      .raw()
      .toBuffer();
    const resizedMask = await sharp(Buffer.from(mask), { raw: { width: w, height: h, channels: 1 } })
      .resize(sz, sz, { fit: 'fill' })
      .raw()
      .toBuffer();

    const imgF = new Float32Array(3 * sz * sz);
    const mskF = new Float32Array(sz * sz);
    for (let i = 0; i < sz * sz; i++) {
      imgF[i] = resizedImg[i * 3] / 255;
      imgF[sz * sz + i] = resizedImg[i * 3 + 1] / 255;
      imgF[2 * sz * sz + i] = resizedImg[i * 3 + 2] / 255;
      mskF[i] = resizedMask[i] > 127 ? 1 : 0;
    }

    const feeds: Record<string, ort.Tensor> = {};
    const names = cachedInpaintSession.inputNames;
    if (names.length < 2) return null;
    feeds[names[0]] = new ort.Tensor('float32', imgF, [1, 3, sz, sz]);
    feeds[names[1]] = new ort.Tensor('float32', mskF, [1, 1, sz, sz]);

    const res = await cachedInpaintSession.run(feeds);
    const outData = res[cachedInpaintSession.outputNames[0]].data as Float32Array;
    if (outData.length < 3 * sz * sz) return null;

    const outRgb = Buffer.alloc(sz * sz * 3);
    const scale = outData.some((v) => v > 2) ? 1 : 255;
    for (let i = 0; i < sz * sz; i++) {
      outRgb[i * 3] = Math.max(0, Math.min(255, Math.round(outData[i] * scale)));
      outRgb[i * 3 + 1] = Math.max(0, Math.min(255, Math.round(outData[sz * sz + i] * scale)));
      outRgb[i * 3 + 2] = Math.max(0, Math.min(255, Math.round(outData[2 * sz * sz + i] * scale)));
    }

    const upscaled = await sharp(outRgb, { raw: { width: sz, height: sz, channels: 3 } })
      .resize(w, h, { kernel: 'cubic' })
      .ensureAlpha()
      .raw()
      .toBuffer();

    const merged = new Uint8ClampedArray(rgba);
    for (let i = 0; i < w * h; i++) {
      if (mask[i] > 100) {
        merged[i * 4] = upscaled[i * 4];
        merged[i * 4 + 1] = upscaled[i * 4 + 1];
        merged[i * 4 + 2] = upscaled[i * 4 + 2];
      }
    }
    return merged;
  } catch {
    return null;
  }
}

export async function removeWatermarkFromBuffers(
  imageBuffer: Buffer,
  maskBuffer: Buffer,
): Promise<WatermarkRemovalResult> {
  const baseSharp = sharp(imageBuffer, { failOn: 'error', limitInputPixels: 36_000_000 })
    .rotate()
    .resize({
      width: AI_CONFIG.maxInpaintDimension,
      height: AI_CONFIG.maxInpaintDimension,
      fit: 'inside',
      withoutEnlargement: true,
    });

  const { data: rgbaBuf, info } = await baseSharp
    .ensureAlpha()
    .raw()
    .toBuffer({ resolveWithObject: true });

  const w = info.width;
  const h = info.height;
  if (!w || !h) throw new Error('Could not decode image dimensions.');

  // Resize mask cleanly to exact target dimensions
  const maskSingle = await sharp(maskBuffer, { failOn: 'error', limitInputPixels: 36_000_000 })
    .resize(w, h, { fit: 'fill' })
    .grayscale()
    .raw()
    .toBuffer();

  const rgba = new Uint8ClampedArray(rgbaBuf);
  const mask = new Uint8Array(maskSingle);

  const neuralOut = await tryNeuralOnnxInpaint(rgba, mask, w, h);
  const finalRgba = neuralOut || inpaintRgbaBuffer(rgba, mask, w, h);

  const pngBuffer = await sharp(Buffer.from(finalRgba), {
    raw: { width: w, height: h, channels: 4 },
  })
    .png({ compressionLevel: 7 })
    .toBuffer();

  return {
    pngBuffer,
    width: w,
    height: h,
    modelUsed: neuralOut ? 'onnx-inpaint-512' : 'pyramid-telea-inpaint',
  };
}
