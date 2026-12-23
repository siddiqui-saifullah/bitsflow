import sharp from 'sharp';
import { createWorker, Worker } from 'tesseract.js';
import { AI_CONFIG } from '../config.js';

export interface OcrResult {
  text: string;
  confidence: number;
  wordsCount: number;
}

let cachedWorker: { lang: string; worker: Worker } | null = null;
let idleTimer: NodeJS.Timeout | null = null;

function scheduleIdleCleanup() {
  if (idleTimer) clearTimeout(idleTimer);
  idleTimer = setTimeout(() => {
    void disposeOcrWorker();
  }, AI_CONFIG.idleWorkerTtlMs);
  idleTimer.unref?.();
}

export async function disposeOcrWorker(): Promise<void> {
  if (idleTimer) {
    clearTimeout(idleTimer);
    idleTimer = null;
  }
  if (cachedWorker) {
    const w = cachedWorker.worker;
    cachedWorker = null;
    await w.terminate();
  }
}

async function getWorker(lang: string): Promise<Worker> {
  if (cachedWorker && cachedWorker.lang === lang) {
    scheduleIdleCleanup();
    return cachedWorker.worker;
  }
  await disposeOcrWorker();
  const worker = await createWorker(lang, 1, {
    logger: () => {
      // suppress verbose stdout on tiny container
    },
  });
  cachedWorker = { lang, worker };
  scheduleIdleCleanup();
  return worker;
}

/**
 * Normalizes scanned images/receipts via grayscale + contrast boost before single-worker OCR.
 */
export async function runCloudOcr(
  imageBuffer: Buffer,
  lang = 'eng',
): Promise<OcrResult> {
  const safeLang = /^[a-z]{3}(?:\+[a-z]{3})?$/.test(lang) ? lang : 'eng';

  const preprocessed = await sharp(imageBuffer, { failOn: 'error', limitInputPixels: 36_000_000 })
    .rotate()
    .resize({
      width: AI_CONFIG.maxOcrDimension,
      height: AI_CONFIG.maxOcrDimension,
      fit: 'inside',
      withoutEnlargement: true,
    })
    .grayscale()
    .normalize()
    .sharpen({ sigma: 0.9 })
    .png()
    .toBuffer();

  const worker = await getWorker(safeLang);
  const res = await worker.recognize(preprocessed);
  scheduleIdleCleanup();

  const text = (res.data.text || '').trim();
  const wordsCount = text ? text.split(/\s+/).filter(Boolean).length : 0;

  return {
    text,
    confidence: Math.round((res.data.confidence || 0) * 10) / 10,
    wordsCount,
  };
}
