import fs from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import * as ort from 'onnxruntime-web';
import sharp from 'sharp';
import { AI_CONFIG } from '../config.js';

export interface BgRemovalResult {
  pngBuffer: Buffer;
  width: number;
  height: number;
  modelUsed: string;
}

const MODEL_SPECS = {
  // Ultra-lightweight U2NetP (4.7 MB) — tailored for 0.5 vCPU / 512 MB RAM containers
  small: {
    id: 'u2netp-320',
    fileName: 'u2netp.onnx',
    url:
      process.env.BG_MODEL_URL_SMALL ||
      'https://github.com/danielgatis/rembg/releases/download/v0.0.0/u2netp.onnx',
    inputSize: 320,
    mean: [0.485, 0.456, 0.406] as const,
    std: [0.229, 0.224, 0.225] as const,
  },
  // Higher-detail quantized RMBG/ISNet (for 2+ GB RAM environments like HF Spaces / Cloud Run)
  medium: {
    id: 'rmbg-1.4-quantized',
    fileName: 'rmbg14_q8.onnx',
    url:
      process.env.BG_MODEL_URL_MEDIUM ||
      'https://huggingface.co/briaai/RMBG-1.4/resolve/main/onnx/model_quantized.onnx',
    inputSize: 1024,
    mean: [0.5, 0.5, 0.5] as const,
    std: [1.0, 1.0, 1.0] as const,
  },
} as const;

const CACHE_DIR =
  process.env.MODEL_CACHE_DIR || path.join(os.tmpdir(), 'bitsflow-ai-models');

/**
 * Converts interleaved RGB bytes [width*height*3] into normalized planar NCHW Float32Array.
 */
export function rgbToNchwFloatTensor(
  rgb: Uint8Array,
  width: number,
  height: number,
  mean: readonly [number, number, number],
  std: readonly [number, number, number],
): Float32Array {
  const hw = width * height;
  const out = new Float32Array(3 * hw);
  for (let i = 0; i < hw; i++) {
    const r = rgb[i * 3] / 255;
    const g = rgb[i * 3 + 1] / 255;
    const b = rgb[i * 3 + 2] / 255;
    out[i] = (r - mean[0]) / std[0];
    out[hw + i] = (g - mean[1]) / std[1];
    out[2 * hw + i] = (b - mean[2]) / std[2];
  }
  return out;
}

/**
 * Normalizes raw segmentation output logits into 0..255 soft alpha mask bytes
 * using a crisp Hermite S-curve so subjects stay 100% solid and faint background haze snaps clean to 0.
 */
export function outputScoresToAlphaMask(scores: Float32Array): Uint8Array {
  let min = Infinity;
  let max = -Infinity;
  for (let i = 0; i < scores.length; i++) {
    const v = scores[i];
    if (v < min) min = v;
    if (v > max) max = v;
  }

  const span = max - min;
  const mask = new Uint8Array(scores.length);
  if (span <= 1e-6) return mask;

  const lowCut = 0.22;
  const highCut = 0.68;
  const range = highCut - lowCut;

  for (let i = 0; i < scores.length; i++) {
    const norm = (scores[i] - min) / span;
    if (norm <= lowCut) {
      mask[i] = 0;
    } else if (norm >= highCut) {
      mask[i] = 255;
    } else {
      const t = (norm - lowCut) / range;
      const smooth = t * t * (3 - 2 * t);
      mask[i] = Math.round(smooth * 255);
    }
  }
  return mask;
}

let cachedSession: { tier: 'small' | 'medium'; session: ort.InferenceSession } | null = null;
let sessionLoadingPromise: Promise<ort.InferenceSession> | null = null;

async function ensureModelBytes(tier: 'small' | 'medium'): Promise<Uint8Array> {
  const spec = MODEL_SPECS[tier];
  await fs.mkdir(CACHE_DIR, { recursive: true });
  const localPath = path.join(CACHE_DIR, spec.fileName);

  try {
    const existing = await fs.readFile(localPath);
    if (existing.byteLength > 100_000) return existing;
  } catch {
    // Download on cache miss
  }

  const resp = await fetch(spec.url);
  if (!resp.ok) {
    throw new Error(`Unable to fetch segmentation model (${resp.status} ${resp.statusText}).`);
  }
  const ab = await resp.arrayBuffer();
  const buf = Buffer.from(ab);
  await fs.writeFile(localPath, buf);
  return buf;
}

async function getSession(tier: 'small' | 'medium'): Promise<ort.InferenceSession> {
  if (cachedSession && cachedSession.tier === tier) {
    return cachedSession.session;
  }
  if (sessionLoadingPromise) return sessionLoadingPromise;

  sessionLoadingPromise = (async () => {
    ort.env.wasm.numThreads = 1;
    ort.env.wasm.simd = true;
    const modelBytes = await ensureModelBytes(tier);
    const session = await ort.InferenceSession.create(modelBytes, {
      executionProviders: ['wasm'],
      graphOptimizationLevel: 'all',
      intraOpNumThreads: 1,
      interOpNumThreads: 1,
    });
    cachedSession = { tier, session };
    return session;
  })();

  try {
    return await sessionLoadingPromise;
  } finally {
    sessionLoadingPromise = null;
  }
}

/**
 * Releases cached ONNX session cleanly if needed during idle memory reclamation or shutdown.
 */
export async function disposeBgSession(): Promise<void> {
  if (cachedSession) {
    await cachedSession.session.release();
    cachedSession = null;
  }
}

function resolveSafeTier(requestedTier?: 'small' | 'medium'): 'small' | 'medium' {
  const hostMemMb = os.totalmem() / (1024 * 1024);
  const allowMedium =
    process.env.ALLOW_MEDIUM_MODEL === 'true' ||
    (process.env.ALLOW_MEDIUM_MODEL !== 'false' && hostMemMb >= 1400);

  if (requestedTier === 'medium' && allowMedium) return 'medium';
  if (!requestedTier && AI_CONFIG.bgModelTier === 'medium' && allowMedium) return 'medium';
  return 'small';
}

export async function removeBackgroundFromBuffer(
  imageBuffer: Buffer,
  requestedTier?: 'small' | 'medium',
): Promise<BgRemovalResult> {
  const tier = resolveSafeTier(requestedTier);
  const spec = MODEL_SPECS[tier];

  // Auto-orient EXIF & clamp dimension so 12MP mobile uploads never blow up 512MB RAM
  const normalizedBase = sharp(imageBuffer, { failOn: 'error', limitInputPixels: 36_000_000 })
    .rotate()
    .resize({
      width: AI_CONFIG.maxInputDimension,
      height: AI_CONFIG.maxInputDimension,
      fit: 'inside',
      withoutEnlargement: true,
    });

  const { data: origRgb, info: origInfo } = await normalizedBase
    .clone()
    .removeAlpha()
    .raw()
    .toBuffer({ resolveWithObject: true });

  const origW = origInfo.width;
  const origH = origInfo.height;
  if (!origW || !origH) {
    throw new Error('Could not decode valid image dimensions.');
  }

  // Prepare fixed square model input tensor from a fresh sharp pipeline (never inherit withoutEnlargement)
  const modelInputRgb = await sharp(origRgb, {
    raw: { width: origW, height: origH, channels: 3 },
  })
    .resize(spec.inputSize, spec.inputSize, { fit: 'fill' })
    .raw()
    .toBuffer();

  const tensorData = rgbToNchwFloatTensor(
    modelInputRgb,
    spec.inputSize,
    spec.inputSize,
    spec.mean,
    spec.std,
  );
  const inputTensor = new ort.Tensor('float32', tensorData, [1, 3, spec.inputSize, spec.inputSize]);

  const session = await getSession(tier);
  const inputName = session.inputNames[0];
  const outputs = await session.run({ [inputName]: inputTensor });
  const outputTensor = outputs[session.outputNames[0]];
  const rawScores = outputTensor.data as Float32Array;

  const smallMask = outputScoresToAlphaMask(rawScores);

  // Upscale soft matte cleanly back to exact image aspect ratio (1-channel grayscale)
  const { data: upscaledAlpha, info: alphaInfo } = await sharp(smallMask, {
    raw: { width: spec.inputSize, height: spec.inputSize, channels: 1 },
  })
    .resize(origW, origH, { fit: 'fill', kernel: 'cubic' })
    .toColorspace('b-w')
    .raw()
    .toBuffer({ resolveWithObject: true });

  // Interleave RGB + exact alpha channel directly to prevent channel-stride mismatches
  const pixelCount = origW * origH;
  const rgbaBuffer = Buffer.allocUnsafe(pixelCount * 4);
  const alphaStride = Math.max(1, alphaInfo.channels || 1);
  for (let i = 0; i < pixelCount; i++) {
    const rgbOff = i * 3;
    const rgbaOff = i * 4;
    rgbaBuffer[rgbaOff] = origRgb[rgbOff];
    rgbaBuffer[rgbaOff + 1] = origRgb[rgbOff + 1];
    rgbaBuffer[rgbaOff + 2] = origRgb[rgbOff + 2];
    rgbaBuffer[rgbaOff + 3] = upscaledAlpha[i * alphaStride] ?? 0;
  }

  const pngBuffer = await sharp(rgbaBuffer, {
    raw: { width: origW, height: origH, channels: 4 },
  })
    .png({ compressionLevel: 7, palette: false })
    .toBuffer();

  return {
    pngBuffer,
    width: origW,
    height: origH,
    modelUsed: spec.id,
  };
}
