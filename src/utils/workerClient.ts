import {
  DocProcessOptions,
  DocProcessResult,
  processScannedDocumentBytes,
} from './docScannerUtils';
import {
  compressImageBytesToTarget,
  StudioTransformOptions,
  TargetCompressResult,
  transformImageBytesForStudio,
} from './imageUtils';
import {
  compressPdfDocument,
  compressPdfSmartVector,
  PdfCompressOptions,
  PdfCompressResult,
} from './pdfCompression';
import type { WorkerRequest, WorkerResponse } from '../workers/processing.worker';

interface PendingTask {
  resolve: (payload: Extract<WorkerResponse, { type: 'result' }>['payload']) => void;
  reject: (err: Error) => void;
  onProgress?: (pct: number) => void;
}

let workerInstance: Worker | null = null;
let workerDisabled = false;
let nextTaskId = 1;
const pendingTasks = new Map<number, PendingTask>();

function canUseProcessingWorker(): boolean {
  return (
    !workerDisabled &&
    typeof Worker !== 'undefined' &&
    typeof OffscreenCanvas !== 'undefined' &&
    typeof createImageBitmap === 'function'
  );
}

function failAllPending(reason: string) {
  for (const [, task] of pendingTasks) {
    task.reject(new Error(reason));
  }
  pendingTasks.clear();
}

function getWorker(): Worker | null {
  if (!canUseProcessingWorker()) return null;
  if (workerInstance) return workerInstance;

  try {
    const worker = new Worker(
      new URL('../workers/processing.worker.ts', import.meta.url),
      { type: 'module' },
    );
    worker.onmessage = (event: MessageEvent<WorkerResponse>) => {
      const msg = event.data;
      const task = pendingTasks.get(msg.id);
      if (!task) return;
      if (msg.type === 'progress') {
        task.onProgress?.(msg.pct);
        return;
      }
      pendingTasks.delete(msg.id);
      if (msg.type === 'error') {
        task.reject(new Error(msg.message));
      } else {
        task.resolve(msg.payload);
      }
    };
    worker.onerror = () => {
      workerDisabled = true;
      workerInstance = null;
      failAllPending('Web Worker unavailable; switching to main thread.');
      try {
        worker.terminate();
      } catch {
        // Ignore cleanup errors
      }
    };
    workerInstance = worker;
    return worker;
  } catch {
    workerDisabled = true;
    return null;
  }
}

function runWorkerRequest(
  buildReq: (id: number) => WorkerRequest,
  transfer: Transferable[],
  onProgress?: (pct: number) => void,
): Promise<Extract<WorkerResponse, { type: 'result' }>['payload'] | null> {
  const worker = getWorker();
  if (!worker) return Promise.resolve(null);

  const id = nextTaskId++;
  return new Promise((resolve, reject) => {
    pendingTasks.set(id, { resolve, reject, onProgress });
    try {
      worker.postMessage(buildReq(id), transfer);
    } catch {
      pendingTasks.delete(id);
      workerDisabled = true;
      resolve(null);
    }
  });
}

/**
 * Compresses a PDF off the main thread for Smart Vector mode when Web Workers
 * are supported, and falls back smoothly to the main thread otherwise.
 */
export async function runCompressPdfDocument(
  inputBytes: ArrayBuffer,
  opts: PdfCompressOptions,
): Promise<PdfCompressResult> {
  if (opts.mode === 'scan') {
    return compressPdfDocument(inputBytes, opts);
  }

  const copyForWorker = inputBytes.slice(0);
  try {
    const payload = await runWorkerRequest(
      (id) => ({
        id,
        type: 'compress-pdf-smart',
        bytes: copyForWorker,
        opts: {
          mode: opts.mode,
          preset: opts.preset,
          grayscale: opts.grayscale,
        },
      }),
      [copyForWorker],
      opts.onProgress,
    );
    if (payload && payload.kind === 'compress-pdf-smart') {
      return {
        bytes: payload.bytes,
        pageCount: payload.pageCount,
        imagesScanned: payload.imagesScanned,
        imagesCompressed: payload.imagesCompressed,
        usedFallbackOriginal: payload.usedFallbackOriginal,
        avgSsim: payload.avgSsim,
      };
    }
  } catch {
    // Fallback to main thread cleanly if worker rejects
  }

  return compressPdfSmartVector(inputBytes, opts);
}

/**
 * Runs Exact KB image target calibration inside the Web Worker when available.
 */
export async function runCompressImageToTarget(
  file: File,
  targetBytes: number,
  mimeType: 'image/jpeg' | 'image/webp',
): Promise<TargetCompressResult> {
  const srcBytes = await file.arrayBuffer();
  const copyForWorker = srcBytes.slice(0);
  try {
    const payload = await runWorkerRequest(
      (id) => ({
        id,
        type: 'compress-image-target',
        bytes: copyForWorker,
        srcMime: file.type || mimeType,
        targetBytes,
        mimeType,
      }),
      [copyForWorker],
    );
    if (payload && payload.kind === 'compress-image-target') {
      return {
        blob: new Blob([payload.bytes], { type: payload.mime }),
        width: payload.width,
        height: payload.height,
        qualityUsed: payload.qualityUsed,
        scaleUsed: payload.scaleUsed,
        hitTarget: payload.hitTarget,
      };
    }
  } catch {
    // Fall back to main thread below
  }

  return compressImageBytesToTarget(
    srcBytes,
    file.type || mimeType,
    targetBytes,
    mimeType,
  );
}

/**
 * Runs batch Image Studio conversion/resize/quantization inside the Web Worker
 * when available, keeping the UI interactive for large batches.
 */
export async function runStudioImageTransform(
  file: File,
  opts: StudioTransformOptions,
): Promise<{ blob: Blob; width: number; height: number }> {
  const srcBytes = await file.arrayBuffer();
  const copyForWorker = srcBytes.slice(0);
  try {
    const payload = await runWorkerRequest(
      (id) => ({
        id,
        type: 'transform-image',
        bytes: copyForWorker,
        srcMime: file.type || 'image/png',
        opts,
      }),
      [copyForWorker],
    );
    if (payload && payload.kind === 'transform-image') {
      return {
        blob: new Blob([payload.bytes], { type: payload.mime }),
        width: payload.width,
        height: payload.height,
      };
    }
  } catch {
    // Fall back to main thread below
  }

  return transformImageBytesForStudio(
    srcBytes,
    file.type || 'image/png',
    opts,
  );
}

/**
 * Runs perspective warp + document illumination/filter enhancement inside the
 * Web Worker when available, falling back seamlessly to main thread.
 */
export async function runProcessScannedDoc(
  file: Blob,
  opts: DocProcessOptions,
): Promise<DocProcessResult> {
  const srcBytes = await file.arrayBuffer();
  const copyForWorker = srcBytes.slice(0);
  const srcMime = file.type || 'image/jpeg';
  try {
    const payload = await runWorkerRequest(
      (id) => ({
        id,
        type: 'scan-document-page',
        bytes: copyForWorker,
        srcMime,
        opts,
      }),
      [copyForWorker],
    );
    if (payload && payload.kind === 'scan-document-page') {
      return {
        blob: new Blob([payload.bytes], { type: payload.mime }),
        width: payload.width,
        height: payload.height,
      };
    }
  } catch {
    // Fall back to main thread below
  }

  return processScannedDocumentBytes(srcBytes, srcMime, opts);
}
