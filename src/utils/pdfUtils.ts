import { PDFDocument } from 'pdf-lib';
import * as pdfjsLib from 'pdfjs-dist';
import pdfjsWorker from 'pdfjs-dist/build/pdf.worker.min.mjs?url';
import { WORKSPACE_LIMITS } from './limits';

export {
  friendlyPdfError,
  oneBasedSetToRangeString,
  parseRangeGroups,
  parseSingleRangeList,
  toPdfWinAnsiSafe,
} from './rangeUtils';

pdfjsLib.GlobalWorkerOptions.workerSrc = pdfjsWorker;

export async function loadPdfLibDoc(
  bytes: ArrayBuffer,
  options?: { ignoreEncryption?: boolean },
): Promise<PDFDocument> {
  const doc = await PDFDocument.load(bytes.slice(0), {
    ignoreEncryption: options?.ignoreEncryption ?? false,
  });
  if (doc.getPageCount() > WORKSPACE_LIMITS.MAX_PDF_PAGES) {
    throw new Error(
      `This document has ${doc.getPageCount()} pages, exceeding the ${WORKSPACE_LIMITS.MAX_PDF_PAGES}-page browser safety limit.`,
    );
  }
  return doc;
}

export async function getPdfJsDoc(
  bytes: ArrayBuffer,
): Promise<pdfjsLib.PDFDocumentProxy> {
  const loadingTask = pdfjsLib.getDocument({
    data: new Uint8Array(bytes.slice(0)),
  });
  const doc = await loadingTask.promise;
  if (doc.numPages > WORKSPACE_LIMITS.MAX_PDF_PAGES) {
    await doc.destroy();
    throw new Error(
      `This document has ${doc.numPages} pages, exceeding the ${WORKSPACE_LIMITS.MAX_PDF_PAGES}-page browser safety limit.`,
    );
  }
  return doc;
}

export async function renderPageToCanvas(
  pdf: pdfjsLib.PDFDocumentProxy,
  pageNumber: number,
  scale = 0.65,
  rotationDelta = 0,
): Promise<HTMLCanvasElement> {
  const page = await pdf.getPage(pageNumber);
  const effectiveRotation = (page.rotate + rotationDelta) % 360;
  const viewport = page.getViewport({ scale, rotation: effectiveRotation });
  const pixelRatio = Math.min(window.devicePixelRatio || 1, 2);

  const width = Math.min(
    WORKSPACE_LIMITS.MAX_IMAGE_DIMENSION,
    Math.ceil(viewport.width * pixelRatio),
  );
  const height = Math.min(
    WORKSPACE_LIMITS.MAX_IMAGE_DIMENSION,
    Math.ceil(viewport.height * pixelRatio),
  );

  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;

  const ctx = canvas.getContext('2d');
  if (!ctx) throw new Error('Canvas 2D context is unavailable in this browser.');

  ctx.fillStyle = '#ffffff';
  ctx.fillRect(0, 0, canvas.width, canvas.height);

  await page.render({
    canvas,
    canvasContext: ctx,
    viewport,
    transform: pixelRatio !== 1 ? [pixelRatio, 0, 0, pixelRatio, 0, 0] : undefined,
  }).promise;

  return canvas;
}

export async function renderPageToDataUrl(
  pdf: pdfjsLib.PDFDocumentProxy,
  pageNumber: number,
  scale = 0.65,
  mimeType: 'image/png' | 'image/jpeg' | 'image/webp' = 'image/png',
  quality = 0.92,
  rotationDelta = 0,
): Promise<string> {
  const canvas = await renderPageToCanvas(pdf, pageNumber, scale, rotationDelta);
  return canvas.toDataURL(mimeType, quality);
}
