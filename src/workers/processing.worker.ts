import {
  DocProcessOptions,
  processScannedDocumentBytes,
} from '../utils/docScannerUtils';
import {
  compressImageBytesToTarget,
  StudioTransformOptions,
  transformImageBytesForStudio,
} from '../utils/imageUtils';
import {
  compressPdfSmartVector,
  PdfCompressionMode,
  PdfCompressionPreset,
} from '../utils/pdfCompression';

export type WorkerRequest =
  | {
      id: number;
      type: 'compress-pdf-smart';
      bytes: ArrayBuffer;
      opts: {
        mode: PdfCompressionMode;
        preset: PdfCompressionPreset;
        grayscale?: boolean;
      };
    }
  | {
      id: number;
      type: 'compress-image-target';
      bytes: ArrayBuffer;
      srcMime: string;
      targetBytes: number;
      mimeType: 'image/jpeg' | 'image/webp';
    }
  | {
      id: number;
      type: 'transform-image';
      bytes: ArrayBuffer;
      srcMime: string;
      opts: StudioTransformOptions;
    }
  | {
      id: number;
      type: 'scan-document-page';
      bytes: ArrayBuffer;
      srcMime: string;
      opts: DocProcessOptions;
    };

export type WorkerResponse =
  | { id: number; type: 'progress'; pct: number }
  | {
      id: number;
      type: 'result';
      payload:
        | {
            kind: 'compress-pdf-smart';
            bytes: ArrayBuffer;
            pageCount: number;
            imagesScanned: number;
            imagesCompressed: number;
            usedFallbackOriginal: boolean;
            avgSsim?: number;
          }
        | {
            kind: 'compress-image-target';
            bytes: ArrayBuffer;
            mime: string;
            width: number;
            height: number;
            qualityUsed: number;
            scaleUsed: number;
            hitTarget: boolean;
          }
        | {
            kind: 'transform-image';
            bytes: ArrayBuffer;
            mime: string;
            width: number;
            height: number;
          }
        | {
            kind: 'scan-document-page';
            bytes: ArrayBuffer;
            mime: string;
            width: number;
            height: number;
          };
    }
  | { id: number; type: 'error'; message: string };

interface WorkerScopeLike {
  postMessage(message: WorkerResponse, transfer?: Transferable[]): void;
  onmessage: ((event: MessageEvent<WorkerRequest>) => void) | null;
}

const workerScope = self as unknown as WorkerScopeLike;

workerScope.onmessage = async (event: MessageEvent<WorkerRequest>) => {
  const req = event.data;
  try {
    if (req.type === 'compress-pdf-smart') {
      const res = await compressPdfSmartVector(req.bytes, {
        ...req.opts,
        onProgress: (pct) => {
          workerScope.postMessage({ id: req.id, type: 'progress', pct });
        },
      });
      workerScope.postMessage(
        {
          id: req.id,
          type: 'result',
          payload: {
            kind: 'compress-pdf-smart',
            bytes: res.bytes,
            pageCount: res.pageCount,
            imagesScanned: res.imagesScanned,
            imagesCompressed: res.imagesCompressed,
            usedFallbackOriginal: res.usedFallbackOriginal,
            avgSsim: res.avgSsim,
          },
        },
        [res.bytes],
      );
      return;
    }

    if (req.type === 'compress-image-target') {
      const res = await compressImageBytesToTarget(
        req.bytes,
        req.srcMime,
        req.targetBytes,
        req.mimeType,
      );
      const outBytes = await res.blob.arrayBuffer();
      workerScope.postMessage(
        {
          id: req.id,
          type: 'result',
          payload: {
            kind: 'compress-image-target',
            bytes: outBytes,
            mime: res.blob.type || req.mimeType,
            width: res.width,
            height: res.height,
            qualityUsed: res.qualityUsed,
            scaleUsed: res.scaleUsed,
            hitTarget: res.hitTarget,
          },
        },
        [outBytes],
      );
      return;
    }

    if (req.type === 'transform-image') {
      const res = await transformImageBytesForStudio(
        req.bytes,
        req.srcMime,
        req.opts,
      );
      const outBytes = await res.blob.arrayBuffer();
      workerScope.postMessage(
        {
          id: req.id,
          type: 'result',
          payload: {
            kind: 'transform-image',
            bytes: outBytes,
            mime: res.blob.type || req.opts.format,
            width: res.width,
            height: res.height,
          },
        },
        [outBytes],
      );
      return;
    }

    if (req.type === 'scan-document-page') {
      const res = await processScannedDocumentBytes(
        req.bytes,
        req.srcMime,
        req.opts,
      );
      const outBytes = await res.blob.arrayBuffer();
      workerScope.postMessage(
        {
          id: req.id,
          type: 'result',
          payload: {
            kind: 'scan-document-page',
            bytes: outBytes,
            mime: res.blob.type || req.opts.mimeType || 'image/jpeg',
            width: res.width,
            height: res.height,
          },
        },
        [outBytes],
      );
    }
  } catch (err) {
    workerScope.postMessage({
      id: req.id,
      type: 'error',
      message: err instanceof Error ? err.message : 'Worker processing failed.',
    });
  }
};
