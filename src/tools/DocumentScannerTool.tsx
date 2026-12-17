import React, { useEffect, useRef, useState } from 'react';
import { PDFDocument, PageSizes } from 'pdf-lib';
import {
  Archive,
  ArrowLeft,
  ArrowRight,
  Camera,
  CameraOff,
  Check,
  CheckCircle2,
  Crop,
  Download,
  Eye,
  FileText,
  Maximize2,
  Plus,
  RotateCw,
  SlidersHorizontal,
  Sparkles,
  SplitSquareHorizontal,
  Trash2,
  Wand2,
} from 'lucide-react';
import { ChainWorkflowBar } from '../components/ChainWorkflowBar';
import { DropZone } from '../components/DropZone';
import { PdfPreviewModal, PdfPreviewTarget } from '../components/PdfPreviewModal';
import { StatusBanner, StatusState } from '../components/StatusBanner';
import { ToolHeader } from '../components/ToolHeader';
import {
  detectDocumentQuadFromBlob,
  DocQuad,
  DocScanFilter,
} from '../utils/docScannerUtils';
import { validateImageFile } from '../utils/fileValidation';
import {
  downloadBlob,
  formatBytes,
  sanitizeBaseName,
  sanitizeOutputFilename,
} from '../utils/format';
import { WORKSPACE_LIMITS } from '../utils/limits';
import { useStagedToolFiles } from '../utils/toolChain';
import { runProcessScannedDoc } from '../utils/workerClient';
import { createZipBlob, ZipEntryInput } from '../utils/zipUtils';

interface ScannedPageItem {
  id: string;
  file: File;
  origUrl: string;
  origWidth: number;
  origHeight: number;
  quad: DocQuad;
  rotationDeg: 0 | 90 | 180 | 270;
  filter: DocScanFilter;
  contrast: number;
  sharpen: number;
  processedBlob: Blob | null;
  processedUrl: string | null;
  processedSig: string | null;
  rawRectifiedUrl: string | null;
  rawRectifiedSig: string | null;
  outWidth?: number;
  outHeight?: number;
}

type PdfLayoutSize = 'a4' | 'letter' | 'fit';
type DragHandle =
  | { kind: 'corner'; index: number }
  | { kind: 'edge'; side: 0 | 1 | 2 | 3; lastX: number; lastY: number };

const FILTER_PRESETS: { id: DocScanFilter; label: string; badge: string; desc: string }[] = [
  { id: 'magic', label: 'Magic Color', badge: 'Recommended', desc: 'Flattens shadows & brightens paper while keeping pen ink vivid.' },
  { id: 'bw', label: 'B&W Document', badge: 'High Contrast', desc: 'Adaptive crisp black ink on pure white sheet.' },
  { id: 'grayscale', label: 'Grayscale', badge: 'Monochrome', desc: 'Balanced grey ink without color noise.' },
  { id: 'original', label: 'Original', badge: 'Natural', desc: 'Straightened perspective only, zero color change.' },
];

function computePageSignature(item: {
  quad: DocQuad;
  rotationDeg: 0 | 90 | 180 | 270;
  filter: DocScanFilter;
  contrast: number;
  sharpen: number;
}): string {
  const qStr = item.quad
    .map((p) => `${p.x.toFixed(4)},${p.y.toFixed(4)}`)
    .join(';');
  return `${qStr}|${item.rotationDeg}|${item.filter}|${item.contrast}|${item.sharpen}`;
}

function computeGeometrySignature(item: {
  quad: DocQuad;
  rotationDeg: 0 | 90 | 180 | 270;
}): string {
  const qStr = item.quad
    .map((p) => `${p.x.toFixed(4)},${p.y.toFixed(4)}`)
    .join(';');
  return `${qStr}|${item.rotationDeg}`;
}

export const DocumentScannerTool: React.FC<{ onBack: () => void }> = ({
  onBack,
}) => {
  const [pages, setPages] = useState<ScannedPageItem[]>([]);
  const [activeId, setActiveId] = useState<string | null>(null);
  const [stageView, setStageView] = useState<'preview' | 'corners'>('preview');
  const [compareSplit, setCompareSplit] = useState(false);
  const [splitPos, setSplitPos] = useState(50);
  const [processingActive, setProcessingActive] = useState(false);

  // Camera state
  const [cameraOpen, setCameraOpen] = useState(false);
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const streamRef = useRef<MediaStream | null>(null);

  // Export options
  const [pdfLayout, setPdfLayout] = useState<PdfLayoutSize>('a4');
  const [pdfName, setPdfName] = useState('scanned-document.pdf');
  const [busyExport, setBusyExport] = useState(false);
  const [progress, setProgress] = useState<number | null>(null);
  const [status, setStatus] = useState<StatusState | null>(null);
  const [builtPdf, setBuiltPdf] = useState<{
    blob: Blob;
    bytes: ArrayBuffer;
    filename: string;
    pageCount: number;
  } | null>(null);
  const [previewTarget, setPreviewTarget] = useState<PdfPreviewTarget | null>(
    null,
  );

  // Dragging & magnifier state
  const addFileInputRef = useRef<HTMLInputElement | null>(null);
  const stageRef = useRef<HTMLDivElement | null>(null);
  const sourceImgRef = useRef<HTMLImageElement | null>(null);
  const loupeCanvasRef = useRef<HTMLCanvasElement | null>(null);
  const dragHandleRef = useRef<DragHandle | null>(null);
  const [loupeState, setLoupeState] = useState<{
    active: boolean;
    normX: number;
    normY: number;
    side: 'left' | 'right';
  }>({ active: false, normX: 0.5, normY: 0.5, side: 'right' });

  const pagesRef = useRef<ScannedPageItem[]>([]);
  pagesRef.current = pages;

  const activePage = pages.find((p) => p.id === activeId) ?? pages[0] ?? null;

  const revokePageUrls = (item: ScannedPageItem) => {
    URL.revokeObjectURL(item.origUrl);
    if (item.processedUrl) URL.revokeObjectURL(item.processedUrl);
    if (item.rawRectifiedUrl) URL.revokeObjectURL(item.rawRectifiedUrl);
  };

  useEffect(() => {
    return () => {
      pagesRef.current.forEach(revokePageUrls);
      if (streamRef.current) {
        streamRef.current.getTracks().forEach((t) => t.stop());
      }
    };
  }, []);

  const stopCamera = () => {
    if (streamRef.current) {
      streamRef.current.getTracks().forEach((t) => t.stop());
      streamRef.current = null;
    }
    if (videoRef.current) {
      videoRef.current.srcObject = null;
    }
    setCameraOpen(false);
  };

  const resetWorkspace = () => {
    stopCamera();
    pages.forEach(revokePageUrls);
    setPages([]);
    setActiveId(null);
    setBuiltPdf(null);
    setPreviewTarget(null);
    setProgress(null);
    setStatus(null);
  };

  const ensureProcessedPage = async (
    item: ScannedPageItem,
    includeRawRectified = false,
  ): Promise<ScannedPageItem> => {
    const sig = computePageSignature(item);
    const geomSig = computeGeometrySignature(item);
    const needsEnhanced = !(
      item.processedBlob &&
      item.processedUrl &&
      item.processedSig === sig
    );
    const needsRaw =
      includeRawRectified &&
      item.filter !== 'original' &&
      !(item.rawRectifiedUrl && item.rawRectifiedSig === geomSig);

    if (!needsEnhanced && !needsRaw) return item;

    let nextProcessedBlob = item.processedBlob;
    let nextProcessedUrl = item.processedUrl;
    let nextProcessedSig = item.processedSig;
    let nextOutW = item.outWidth;
    let nextOutH = item.outHeight;

    if (needsEnhanced) {
      const res = await runProcessScannedDoc(item.file, {
        quad: item.quad,
        rotationDeg: item.rotationDeg,
        filter: item.filter,
        contrast: item.contrast,
        sharpen: item.sharpen,
        mimeType: 'image/jpeg',
        quality: 0.9,
        maxOutputDim: 2100,
      });
      nextProcessedBlob = res.blob;
      nextProcessedUrl = URL.createObjectURL(res.blob);
      nextProcessedSig = sig;
      nextOutW = res.width;
      nextOutH = res.height;
    }

    let nextRawUrl = item.rawRectifiedUrl;
    let nextRawSig = item.rawRectifiedSig;
    if (needsRaw) {
      const rawRes = await runProcessScannedDoc(item.file, {
        quad: item.quad,
        rotationDeg: item.rotationDeg,
        filter: 'original',
        contrast: 50,
        sharpen: 0,
        mimeType: 'image/jpeg',
        quality: 0.86,
        maxOutputDim: 1600,
      });
      nextRawUrl = URL.createObjectURL(rawRes.blob);
      nextRawSig = geomSig;
    }

    return {
      ...item,
      processedBlob: nextProcessedBlob,
      processedUrl: nextProcessedUrl,
      processedSig: nextProcessedSig,
      rawRectifiedUrl: nextRawUrl,
      rawRectifiedSig: nextRawSig,
      outWidth: nextOutW,
      outHeight: nextOutH,
    };
  };

  // Sync enhanced scan preview smoothly when active page parameters or compareSplit change
  useEffect(() => {
    if (!activePage) return;
    const targetSig = computePageSignature(activePage);
    const geomSig = computeGeometrySignature(activePage);
    const needsRaw =
      compareSplit &&
      activePage.filter !== 'original' &&
      activePage.rawRectifiedSig !== geomSig;

    if (
      activePage.processedBlob &&
      activePage.processedSig === targetSig &&
      !needsRaw
    ) {
      return;
    }

    let cancelled = false;
    const timer = window.setTimeout(async () => {
      setProcessingActive(true);
      try {
        const updated = await ensureProcessedPage(activePage, compareSplit);
        if (cancelled) {
          if (updated.processedUrl && updated.processedUrl !== activePage.processedUrl) {
            URL.revokeObjectURL(updated.processedUrl);
          }
          if (updated.rawRectifiedUrl && updated.rawRectifiedUrl !== activePage.rawRectifiedUrl) {
            URL.revokeObjectURL(updated.rawRectifiedUrl);
          }
          return;
        }
        setPages((prev) =>
          prev.map((p) => {
            if (p.id !== updated.id) return p;
            if (p.processedUrl && p.processedUrl !== updated.processedUrl) {
              URL.revokeObjectURL(p.processedUrl);
            }
            if (p.rawRectifiedUrl && p.rawRectifiedUrl !== updated.rawRectifiedUrl) {
              URL.revokeObjectURL(p.rawRectifiedUrl);
            }
            return updated;
          }),
        );
      } catch (err) {
        if (!cancelled) {
          setStatus({
            type: 'error',
            message:
              err instanceof Error ? err.message : 'Scan enhancement failed.',
          });
        }
      } finally {
        if (!cancelled) setProcessingActive(false);
      }
    }, 110);

    return () => {
      cancelled = true;
      window.clearTimeout(timer);
    };
  }, [
    activePage?.id,
    activePage?.quad,
    activePage?.rotationDeg,
    activePage?.filter,
    activePage?.contrast,
    activePage?.sharpen,
    compareSplit,
  ]);

  // Draw live 2.5x zoom loupe when dragging a corner
  useEffect(() => {
    if (!loupeState.active || stageView !== 'corners') return;
    const canvas = loupeCanvasRef.current;
    const img = sourceImgRef.current;
    if (!canvas || !img || !img.naturalWidth) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const size = canvas.width;
    const zoom = 2.6;
    const sampleSpan = Math.max(40, Math.min(img.naturalWidth, img.naturalHeight) / zoom / 2.2);
    const cx = loupeState.normX * img.naturalWidth;
    const cy = loupeState.normY * img.naturalHeight;

    ctx.clearRect(0, 0, size, size);
    ctx.fillStyle = '#090B10';
    ctx.fillRect(0, 0, size, size);
    ctx.drawImage(
      img,
      cx - sampleSpan / 2,
      cy - sampleSpan / 2,
      sampleSpan,
      sampleSpan,
      0,
      0,
      size,
      size,
    );

    // Crosshair target
    const mid = size / 2;
    ctx.strokeStyle = '#6366F1';
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.moveTo(mid - 14, mid);
    ctx.lineTo(mid + 14, mid);
    ctx.moveTo(mid, mid - 14);
    ctx.lineTo(mid, mid + 14);
    ctx.stroke();
  }, [loupeState, stageView]);

  const addIncomingFiles = async (fileList: FileList | File[]) => {
    const incoming = Array.from(fileList);
    if (pages.length + incoming.length > WORKSPACE_LIMITS.MAX_BATCH_FILES) {
      setStatus({
        type: 'warning',
        message: `Document scanner accepts up to ${WORKSPACE_LIMITS.MAX_BATCH_FILES} pages per batch.`,
      });
      return;
    }

    const added: ScannedPageItem[] = [];
    const errors: string[] = [];

    for (const file of incoming) {
      const check = await validateImageFile(file);
      if (!check.valid) {
        errors.push(check.reason || file.name);
        continue;
      }
      try {
        const detected = await detectDocumentQuadFromBlob(file);
        added.push({
          id: `${file.name}-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
          file,
          origUrl: URL.createObjectURL(file),
          origWidth: detected.width,
          origHeight: detected.height,
          quad: detected.quad,
          rotationDeg: 0,
          filter: 'magic',
          contrast: 55,
          sharpen: 35,
          processedBlob: null,
          processedUrl: null,
          processedSig: null,
          rawRectifiedUrl: null,
          rawRectifiedSig: null,
        });
      } catch (err) {
        errors.push(
          err instanceof Error ? err.message : `Could not read ${file.name}.`,
        );
      }
    }

    if (added.length) {
      setBuiltPdf(null);
      setPages((prev) => [...prev, ...added]);
      if (!activeId) {
        setActiveId(added[0].id);
      }
      setStatus(
        errors.length
          ? {
              type: 'warning',
              message: `Added ${added.length} page(s). Skipped: ${errors.join(' ')}`,
            }
          : null,
      );
    } else if (errors.length) {
      setStatus({ type: 'error', message: errors.join(' ') });
    }
  };

  useStagedToolFiles('document-scanner', (incoming) => {
    void addIncomingFiles(incoming);
  });

  const handleOpenCamera = async () => {
    if (!navigator.mediaDevices?.getUserMedia) {
      setStatus({
        type: 'error',
        message: 'Camera capture requires HTTPS or localhost with MediaDevices support.',
      });
      return;
    }
    stopCamera();
    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        video: {
          facingMode: 'environment',
          width: { ideal: 1920 },
          height: { ideal: 1080 },
        },
        audio: false,
      });
      streamRef.current = stream;
      setCameraOpen(true);
      window.requestAnimationFrame(() => {
        const video = videoRef.current;
        if (!video) return;
        video.srcObject = stream;
        void video.play().catch(() => {});
      });
    } catch (err) {
      stopCamera();
      setStatus({
        type: 'error',
        message:
          err instanceof Error
            ? `Camera unavailable: ${err.message}`
            : 'Camera access was denied.',
      });
    }
  };

  const handleCaptureCameraPage = async () => {
    const video = videoRef.current;
    if (!video || !video.videoWidth || !video.videoHeight) return;
    const canvas = document.createElement('canvas');
    canvas.width = video.videoWidth;
    canvas.height = video.videoHeight;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    ctx.drawImage(video, 0, 0, canvas.width, canvas.height);

    const blob = await new Promise<Blob | null>((resolve) =>
      canvas.toBlob(resolve, 'image/jpeg', 0.94),
    );
    if (!blob) return;

    const capturedFile = new File(
      [blob],
      `scan-camera-${pages.length + 1}.jpg`,
      { type: 'image/jpeg' },
    );
    await addIncomingFiles([capturedFile]);
  };

  const updateActivePage = (
    updater: (prev: ScannedPageItem) => ScannedPageItem,
  ) => {
    if (!activePage) return;
    setBuiltPdf(null);
    setPages((prev) => prev.map((p) => (p.id === activePage.id ? updater(p) : p)));
  };

  const handleAutoDetectCorners = async () => {
    if (!activePage) return;
    try {
      const detected = await detectDocumentQuadFromBlob(activePage.file);
      updateActivePage((p) => ({ ...p, quad: detected.quad }));
      setStatus({ type: 'info', message: 'Re-detected document corners.' });
    } catch (err) {
      setStatus({
        type: 'error',
        message: err instanceof Error ? err.message : 'Corner detection failed.',
      });
    }
  };

  const handleFullFrameCorners = () => {
    updateActivePage((p) => ({
      ...p,
      quad: [
        { x: 0.01, y: 0.01 },
        { x: 0.99, y: 0.01 },
        { x: 0.99, y: 0.99 },
        { x: 0.01, y: 0.99 },
      ],
    }));
  };

  const handleApplyFilterToAll = () => {
    if (!activePage) return;
    setBuiltPdf(null);
    setPages((prev) =>
      prev.map((p) => ({
        ...p,
        filter: activePage.filter,
        contrast: activePage.contrast,
        sharpen: activePage.sharpen,
      })),
    );
    setStatus({
      type: 'success',
      message: `Applied "${FILTER_PRESETS.find((f) => f.id === activePage.filter)?.label}" settings to all ${pages.length} page(s).`,
    });
  };

  const movePage = (idx: number, delta: number) => {
    const nextIdx = idx + delta;
    if (nextIdx < 0 || nextIdx >= pages.length) return;
    setBuiltPdf(null);
    setPages((prev) => {
      const copy = [...prev];
      const [moved] = copy.splice(idx, 1);
      copy.splice(nextIdx, 0, moved);
      return copy;
    });
  };

  const removePage = (id: string) => {
    setBuiltPdf(null);
    setPages((prev) => {
      const target = prev.find((p) => p.id === id);
      if (target) revokePageUrls(target);
      const next = prev.filter((p) => p.id !== id);
      if (activeId === id) {
        setActiveId(next[0]?.id ?? null);
      }
      return next;
    });
  };

  const handleStagePointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    const drag = dragHandleRef.current;
    const box = stageRef.current;
    if (!drag || !box || !activePage) return;
    const rect = box.getBoundingClientRect();
    if (!rect.width || !rect.height) return;

    const nx = Math.max(0.005, Math.min(0.995, (e.clientX - rect.left) / rect.width));
    const ny = Math.max(0.005, Math.min(0.995, (e.clientY - rect.top) / rect.height));

    if (drag.kind === 'corner') {
      const idx = drag.index;
      setLoupeState({
        active: true,
        normX: nx,
        normY: ny,
        side: nx < 0.45 ? 'right' : 'left',
      });
      updateActivePage((p) => ({
        ...p,
        quad: p.quad.map((pt, i) => (i === idx ? { x: nx, y: ny } : pt)) as DocQuad,
      }));
      return;
    }

    // Edge midpoint shift: moves both endpoints of that edge together
    const dx = nx - drag.lastX;
    const dy = ny - drag.lastY;
    drag.lastX = nx;
    drag.lastY = ny;
    const a = drag.side;
    const b = (drag.side + 1) % 4;
    updateActivePage((p) => ({
      ...p,
      quad: p.quad.map((pt, i) =>
        i === a || i === b
          ? {
              x: Math.max(0.005, Math.min(0.995, pt.x + dx)),
              y: Math.max(0.005, Math.min(0.995, pt.y + dy)),
            }
          : pt,
      ) as DocQuad,
    }));
  };

  const handleStagePointerUp = () => {
    dragHandleRef.current = null;
    setLoupeState((prev) => ({ ...prev, active: false }));
  };

  const processAllPages = async (): Promise<ScannedPageItem[]> => {
    const processedList: ScannedPageItem[] = [];
    for (let i = 0; i < pages.length; i++) {
      const updated = await ensureProcessedPage(pages[i]);
      processedList.push(updated);
      setProgress(Math.round(((i + 1) / pages.length) * 65));
    }
    setPages((prev) =>
      prev.map((old) => {
        const match = processedList.find((u) => u.id === old.id);
        if (!match) return old;
        if (old.processedUrl && old.processedUrl !== match.processedUrl) {
          URL.revokeObjectURL(old.processedUrl);
        }
        return match;
      }),
    );
    return processedList;
  };

  const handleExportPdf = async () => {
    if (!pages.length || busyExport) return;
    setBusyExport(true);
    setProgress(5);
    setStatus({
      type: 'info',
      message: 'Generating clean multi-page scanned PDF locally...',
    });

    try {
      const processedPages = await processAllPages();
      const pdfDoc = await PDFDocument.create();

      for (let i = 0; i < processedPages.length; i++) {
        const item = processedPages[i];
        const jpegBlob = item.processedBlob;
        if (!jpegBlob) continue;
        const jpegBytes = new Uint8Array(await jpegBlob.arrayBuffer());
        const embedded = await pdfDoc.embedJpg(jpegBytes);
        const { width: imgW, height: imgH } = embedded.scale(1);

        let pageW: number;
        let pageH: number;
        if (pdfLayout === 'fit') {
          pageW = imgW;
          pageH = imgH;
        } else {
          const [stdW, stdH] =
            pdfLayout === 'a4' ? PageSizes.A4 : PageSizes.Letter;
          if (imgW > imgH) {
            pageW = stdH;
            pageH = stdW;
          } else {
            pageW = stdW;
            pageH = stdH;
          }
        }

        const page = pdfDoc.addPage([pageW, pageH]);
        const margin = pdfLayout === 'fit' ? 0 : 18;
        const availW = Math.max(10, pageW - margin * 2);
        const availH = Math.max(10, pageH - margin * 2);
        const fitScale = Math.min(availW / imgW, availH / imgH);
        const drawW = imgW * fitScale;
        const drawH = imgH * fitScale;
        page.drawImage(embedded, {
          x: (pageW - drawW) / 2,
          y: (pageH - drawH) / 2,
          width: drawW,
          height: drawH,
        });

        setProgress(65 + Math.round(((i + 1) / processedPages.length) * 32));
      }

      const outBytes = await pdfDoc.save({ useObjectStreams: true });
      const outBuf = new Uint8Array(outBytes).buffer;
      const outBlob = new Blob([outBuf], { type: 'application/pdf' });
      const safeName = sanitizeOutputFilename(
        pdfName,
        'pdf',
        'scanned-document',
      );
      downloadBlob(outBlob, safeName);

      setBuiltPdf({
        blob: outBlob,
        bytes: outBuf,
        filename: safeName,
        pageCount: processedPages.length,
      });
      setProgress(100);
      setStatus({
        type: 'success',
        message: `Downloaded ${safeName} (${processedPages.length} page(s) · ${formatBytes(outBlob.size)}).`,
      });
    } catch (err) {
      setStatus({
        type: 'error',
        message:
          err instanceof Error ? err.message : 'Could not build scanned PDF.',
      });
    } finally {
      setBusyExport(false);
      setTimeout(() => setProgress(null), 1500);
    }
  };

  const handleDownloadAllZip = async () => {
    if (!pages.length || busyExport) return;
    setBusyExport(true);
    setProgress(5);
    setStatus({
      type: 'info',
      message: 'Packaging scanned pages into ZIP...',
    });

    try {
      const processedPages = await processAllPages();
      const entries: ZipEntryInput[] = [];
      for (let i = 0; i < processedPages.length; i++) {
        const item = processedPages[i];
        if (!item.processedBlob) continue;
        entries.push({
          name: sanitizeOutputFilename(
            `${sanitizeBaseName(pdfName)}-page-${i + 1}`,
            'jpg',
          ),
          data: new Uint8Array(await item.processedBlob.arrayBuffer()),
        });
      }
      const zipBlob = await createZipBlob(entries);
      const zipFilename = sanitizeOutputFilename(
        sanitizeBaseName(pdfName),
        'zip',
        'scanned-pages',
      );
      downloadBlob(zipBlob, zipFilename);
      setProgress(100);
      setStatus({
        type: 'success',
        message: `Downloaded ${zipFilename} (${entries.length} scanned image(s)).`,
      });
    } catch (err) {
      setStatus({
        type: 'error',
        message: err instanceof Error ? err.message : 'ZIP export failed.',
      });
    } finally {
      setBusyExport(false);
      setTimeout(() => setProgress(null), 1500);
    }
  };

  return (
    <div>
      <ToolHeader
        toolId="document-scanner"
        categoryLabel="PDF Tools"
        breadcrumbLabel="Document Scanner"
        title="Document Scanner (Perspective & Enhance)"
        description="Auto-detect document boundaries, drag corners with 2.5× magnifier precision, flatten lighting shadows, and export multi-page PDFs locally."
        onBack={onBack}
        onReset={resetWorkspace}
        hasContent={Boolean(pages.length || cameraOpen)}
      />

      <input
        ref={addFileInputRef}
        type="file"
        accept="image/*"
        multiple
        className="hidden"
        onChange={(e) => {
          if (e.target.files?.length) {
            void addIncomingFiles(e.target.files);
          }
          e.target.value = '';
        }}
      />

      <div className="rounded-xl border border-[#E5E7EB] bg-white p-5 sm:p-6 dark:border-[#23283B] dark:bg-[#131620]">
        {/* Empty State */}
        {pages.length === 0 ? (
          <div className="space-y-5">
            <div className="grid gap-4 md:grid-cols-[1.25fr_0.75fr]">
              <DropZone
                accept="image/*"
                multiple
                onFiles={addIncomingFiles}
                title="Drop photos of documents, notes, IDs, or receipts"
                subtitle="JPG, PNG, WebP · Auto edge detection & shadow removal in your browser"
              />

              <div className="flex flex-col justify-between rounded-xl border border-[#E5E7EB] bg-[#F7F8FA] p-5 dark:border-[#23283B] dark:bg-[#090B10]">
                <div>
                  <div className="mb-2 inline-flex h-10 w-10 items-center justify-center rounded-lg border border-[#E5E7EB] bg-white text-[#5146E5] dark:border-[#6366F1]/25 dark:bg-[#6366F1]/12 dark:text-[#A5B4FC]">
                    <Camera size={20} />
                  </div>
                  <h3 className="text-[15px] font-semibold text-[#172033] dark:text-white">
                    Scan using Camera
                  </h3>
                  <p className="mt-1 text-[12.5px] leading-relaxed text-[#667085] dark:text-[#A1AAC0]">
                    Snap single or multi-page documents straight from your phone
                    or laptop camera without saving raw photos first.
                  </p>
                </div>

                <button
                  type="button"
                  onClick={cameraOpen ? stopCamera : handleOpenCamera}
                  className={`mt-4 inline-flex w-full items-center justify-center gap-2 rounded-lg px-4 py-2.5 text-[13px] font-medium transition ${
                    cameraOpen
                      ? 'border border-rose-300 bg-rose-50 text-rose-700 hover:bg-rose-100 dark:border-rose-900/60 dark:bg-rose-950/30 dark:text-rose-300 dark:hover:bg-rose-950/50'
                      : 'bg-[#5146E5] text-white hover:bg-[#4338CA]'
                  }`}
                >
                  {cameraOpen ? <CameraOff size={15} /> : <Camera size={15} />}
                  {cameraOpen ? 'Close Camera' : 'Open Camera Scanner'}
                </button>
              </div>
            </div>

            <div className="grid gap-3 border-t border-[#E5E7EB] pt-4 text-[12.5px] sm:grid-cols-3 dark:border-[#23283B]">
              <div className="rounded-lg border border-[#E5E7EB] bg-[#F7F8FA] px-3.5 py-2.5 dark:border-[#23283B] dark:bg-[#090B10]">
                <span className="font-semibold text-[#172033] dark:text-white">
                  1. Auto Perspective Fix
                </span>
                <p className="mt-0.5 text-[#667085] dark:text-[#A1AAC0]">
                  Detects document edges automatically and provides a 2.5× magnifier for exact corners.
                </p>
              </div>
              <div className="rounded-lg border border-[#E5E7EB] bg-[#F7F8FA] px-3.5 py-2.5 dark:border-[#23283B] dark:bg-[#090B10]">
                <span className="font-semibold text-[#172033] dark:text-white">
                  2. Shadow-Free Paper
                </span>
                <p className="mt-0.5 text-[#667085] dark:text-[#A1AAC0]">
                  Flattens uneven phone lighting into clean white pages with Magic Color or B&amp;W.
                </p>
              </div>
              <div className="rounded-lg border border-[#E5E7EB] bg-[#F7F8FA] px-3.5 py-2.5 dark:border-[#23283B] dark:bg-[#090B10]">
                <span className="font-semibold text-[#172033] dark:text-white">
                  3. Multi-Page A4 PDF
                </span>
                <p className="mt-0.5 text-[#667085] dark:text-[#A1AAC0]">
                  Reorder pages, preview the full PDF, and compress or sign directly in BitsFlow.
                </p>
              </div>
            </div>
          </div>
        ) : null}

        {/* Live Camera Panel */}
        {cameraOpen && (
          <div className="mb-5 overflow-hidden rounded-xl border border-[#E5E7EB] bg-black dark:border-[#23283B]">
            <div className="relative">
              <video
                ref={videoRef}
                muted
                playsInline
                className="max-h-96 w-full object-contain"
              />
              <div className="pointer-events-none absolute inset-6 rounded-lg border-2 border-dashed border-indigo-400/75" />
            </div>
            <div className="flex flex-wrap items-center justify-between gap-2 bg-[#131620] px-4 py-3 text-white">
              <span className="text-[12px] text-[#A1AAC0]">
                Place sheet inside guide · Captured pages join your scan queue automatically
              </span>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={stopCamera}
                  className="rounded-lg border border-[#23283B] bg-[#090B10] px-3 py-2 text-[12.5px] font-medium text-[#E5E7EB] transition hover:bg-[#1B2030]"
                >
                  Done
                </button>
                <button
                  type="button"
                  onClick={handleCaptureCameraPage}
                  className="inline-flex items-center gap-2 rounded-lg bg-[#5146E5] px-4 py-2 text-[13px] font-medium text-white transition hover:bg-[#4338CA]"
                >
                  <Camera size={15} />
                  Capture Page
                </button>
              </div>
            </div>
          </div>
        )}

        {/* Active Scanner Studio */}
        {pages.length > 0 && activePage && (
          <>
            {/* Compact Top Action Bar */}
            <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-[#E5E7EB] bg-[#F7F8FA] p-3.5 dark:border-[#23283B] dark:bg-[#090B10]">
              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  onClick={() => addFileInputRef.current?.click()}
                  className="inline-flex items-center gap-1.5 rounded-lg border border-[#E5E7EB] bg-white px-3 py-2 text-[12.5px] font-medium text-[#172033] transition hover:bg-[#EEF2FF] dark:border-[#23283B] dark:bg-[#131620] dark:text-white dark:hover:bg-[#1B2030]"
                >
                  <Plus size={14} /> Add Photos
                </button>
                <button
                  type="button"
                  onClick={cameraOpen ? stopCamera : handleOpenCamera}
                  className={`inline-flex items-center gap-1.5 rounded-lg border px-3 py-2 text-[12.5px] font-medium transition ${
                    cameraOpen
                      ? 'border-rose-300 bg-rose-50 text-rose-700 hover:bg-rose-100 dark:border-rose-900/60 dark:bg-rose-950/30 dark:text-rose-300 dark:hover:bg-rose-950/50'
                      : 'border-[#E5E7EB] bg-white text-[#172033] hover:bg-[#EEF2FF] dark:border-[#23283B] dark:bg-[#131620] dark:text-white dark:hover:bg-[#1B2030]'
                  }`}
                >
                  {cameraOpen ? <CameraOff size={14} /> : <Camera size={14} />}
                  {cameraOpen ? 'Close Camera' : 'Camera'}
                </button>
                <span className="tabular-meta px-1.5 text-[12px] font-medium text-[#667085] dark:text-[#A1AAC0]">
                  {pages.length} page{pages.length === 1 ? '' : 's'}
                </span>
              </div>

              <div className="flex flex-wrap items-center gap-2">
                <select
                  aria-label="PDF page size"
                  value={pdfLayout}
                  onChange={(e) => setPdfLayout(e.target.value as PdfLayoutSize)}
                  className="rounded-lg border border-[#E5E7EB] bg-white px-2.5 py-2 text-[12.5px] font-medium text-[#172033] dark:border-[#23283B] dark:bg-[#131620] dark:text-white"
                >
                  <option value="a4">A4 Page</option>
                  <option value="letter">US Letter</option>
                  <option value="fit">Exact Scan Fit</option>
                </select>
                <input
                  type="text"
                  aria-label="Scanned PDF filename"
                  value={pdfName}
                  onChange={(e) => setPdfName(e.target.value)}
                  className="w-40 rounded-lg border border-[#E5E7EB] bg-white px-2.5 py-2 text-[12.5px] text-[#172033] dark:border-[#23283B] dark:bg-[#131620] dark:text-white"
                />
                <button
                  type="button"
                  disabled={busyExport}
                  onClick={handleExportPdf}
                  className="inline-flex items-center gap-1.5 rounded-lg bg-[#5146E5] px-4 py-2 text-[13px] font-medium text-white transition hover:bg-[#4338CA] disabled:opacity-45"
                >
                  <FileText size={14} />
                  {busyExport ? 'Exporting...' : 'Export PDF'}
                </button>
              </div>
            </div>

            {/* Compact Page Filmstrip (only when 2+ pages or scrollable) */}
            {pages.length > 1 && (
              <div className="mt-3.5 flex gap-2 overflow-x-auto pb-1.5">
                {pages.map((p, idx) => {
                  const isActive = p.id === activePage.id;
                  return (
                    <div
                      key={p.id}
                      className={`flex w-36 shrink-0 items-center gap-2 rounded-lg border p-1.5 transition ${
                        isActive
                          ? 'border-[#5146E5] bg-[#EEF2FF]/70 dark:border-[#6366F1] dark:bg-[#6366F1]/15'
                          : 'border-[#E5E7EB] bg-[#F7F8FA] hover:border-[#5146E5]/50 dark:border-[#23283B] dark:bg-[#090B10] dark:hover:border-[#6366F1]/50'
                      }`}
                    >
                      <button
                        type="button"
                        onClick={() => setActiveId(p.id)}
                        className="flex min-w-0 flex-1 items-center gap-2 text-left"
                      >
                        <img
                          src={p.processedUrl || p.origUrl}
                          alt={`Scanned page ${idx + 1}`}
                          className="h-12 w-10 shrink-0 rounded border border-[#E5E7EB] bg-white object-cover dark:border-[#23283B] dark:bg-[#131620]"
                        />
                        <div className="min-w-0">
                          <div className="text-[11.5px] font-semibold text-[#172033] dark:text-white">
                            Page {idx + 1}
                          </div>
                          <div className="truncate text-[10.5px] uppercase text-[#667085] dark:text-[#A1AAC0]">
                            {p.filter}
                          </div>
                        </div>
                      </button>
                      <div className="flex flex-col gap-0.5">
                        <div className="flex gap-0.5">
                          <button
                            type="button"
                            disabled={idx === 0}
                            onClick={() => movePage(idx, -1)}
                            title="Move left"
                            aria-label={`Move page ${idx + 1} left`}
                            className="rounded p-0.5 text-[#667085] hover:bg-white hover:text-[#172033] disabled:opacity-30 dark:text-[#A1AAC0] dark:hover:bg-[#1B2030] dark:hover:text-white"
                          >
                            <ArrowLeft size={11} />
                          </button>
                          <button
                            type="button"
                            disabled={idx === pages.length - 1}
                            onClick={() => movePage(idx, 1)}
                            title="Move right"
                            aria-label={`Move page ${idx + 1} right`}
                            className="rounded p-0.5 text-[#667085] hover:bg-white hover:text-[#172033] disabled:opacity-30 dark:text-[#A1AAC0] dark:hover:bg-[#1B2030] dark:hover:text-white"
                          >
                            <ArrowRight size={11} />
                          </button>
                        </div>
                        <button
                          type="button"
                          onClick={() => removePage(p.id)}
                          title="Delete page"
                          aria-label={`Remove page ${idx + 1}`}
                          className="self-end rounded p-0.5 text-rose-600 hover:bg-rose-100 dark:text-rose-400 dark:hover:bg-rose-950/50"
                        >
                          <Trash2 size={11} />
                        </button>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}

            {/* Main 2-Pane Scanner Stage + Inspector */}
            <div className="mt-4 grid gap-5 lg:grid-cols-[1.3fr_0.8fr]">
              {/* Left Interactive Canvas Stage */}
              <div className="rounded-xl border border-[#E5E7EB] bg-[#F7F8FA] p-4 dark:border-[#23283B] dark:bg-[#090B10]">
                <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
                  <div className="flex flex-wrap gap-1.5">
                    <button
                      type="button"
                      onClick={() => setStageView('preview')}
                      className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-[12.5px] font-medium transition ${
                        stageView === 'preview'
                          ? 'bg-[#5146E5] text-white'
                          : 'border border-[#E5E7EB] bg-white text-[#172033] hover:bg-[#F7F8FA] dark:border-[#23283B] dark:bg-[#131620] dark:text-[#E5E7EB] dark:hover:bg-[#1B2030]'
                      }`}
                    >
                      <Eye size={13} />
                      Scanned Result
                    </button>
                    <button
                      type="button"
                      onClick={() => setStageView('corners')}
                      className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-[12.5px] font-medium transition ${
                        stageView === 'corners'
                          ? 'bg-[#5146E5] text-white'
                          : 'border border-[#E5E7EB] bg-white text-[#172033] hover:bg-[#F7F8FA] dark:border-[#23283B] dark:bg-[#131620] dark:text-[#E5E7EB] dark:hover:bg-[#1B2030]'
                      }`}
                    >
                      <Crop size={13} />
                      Crop &amp; Edges
                    </button>
                  </div>

                  {stageView === 'corners' ? (
                    <div className="flex flex-wrap gap-1.5">
                      <button
                        type="button"
                        onClick={handleAutoDetectCorners}
                        className="inline-flex items-center gap-1 rounded-md border border-[#E5E7EB] bg-white px-2.5 py-1 text-[11.5px] font-medium text-[#172033] transition hover:bg-[#EEF2FF] dark:border-[#23283B] dark:bg-[#131620] dark:text-[#E5E7EB] dark:hover:bg-[#1B2030]"
                      >
                        <Wand2 size={12} /> Auto Edges
                      </button>
                      <button
                        type="button"
                        onClick={handleFullFrameCorners}
                        className="inline-flex items-center gap-1 rounded-md border border-[#E5E7EB] bg-white px-2.5 py-1 text-[11.5px] font-medium text-[#172033] transition hover:bg-[#EEF2FF] dark:border-[#23283B] dark:bg-[#131620] dark:text-[#E5E7EB] dark:hover:bg-[#1B2030]"
                      >
                        <Maximize2 size={12} /> Full Frame
                      </button>
                      <button
                        type="button"
                        onClick={() => setStageView('preview')}
                        className="inline-flex items-center gap-1 rounded-md bg-emerald-600 px-2.5 py-1 text-[11.5px] font-medium text-white transition hover:bg-emerald-700"
                      >
                        <Check size={12} /> Done Cropping
                      </button>
                    </div>
                  ) : (
                    <div className="flex items-center gap-2">
                      {activePage.filter !== 'original' && (
                        <button
                          type="button"
                          onClick={() => setCompareSplit((v) => !v)}
                          className={`inline-flex items-center gap-1 rounded-md border px-2.5 py-1 text-[11.5px] font-medium transition ${
                            compareSplit
                              ? 'border-[#5146E5] bg-[#EEF2FF] text-[#5146E5] dark:border-[#6366F1] dark:bg-[#6366F1]/20 dark:text-[#A5B4FC]'
                              : 'border-[#E5E7EB] bg-white text-[#172033] hover:bg-[#EEF2FF] dark:border-[#23283B] dark:bg-[#131620] dark:text-[#E5E7EB] dark:hover:bg-[#1B2030]'
                          }`}
                        >
                          <SplitSquareHorizontal size={12} />
                          {compareSplit ? 'Comparing Split' : 'Before / After'}
                        </button>
                      )}
                      {activePage.outWidth && (
                        <span className="tabular-meta text-[11px] text-[#667085] dark:text-[#A1AAC0]">
                          {activePage.outWidth}×{activePage.outHeight}px
                          {activePage.processedBlob
                            ? ` · ${formatBytes(activePage.processedBlob.size)}`
                            : ''}
                        </span>
                      )}
                    </div>
                  )}
                </div>

                {stageView === 'corners' ? (
                  <div className="flex flex-col items-center">
                    <div
                      ref={stageRef}
                      onPointerMove={handleStagePointerMove}
                      onPointerUp={handleStagePointerUp}
                      onPointerLeave={handleStagePointerUp}
                      className="relative inline-block touch-none select-none overflow-hidden rounded-lg border border-[#E5E7EB] bg-[#090B10] dark:border-[#23283B]"
                    >
                      <img
                        ref={sourceImgRef}
                        src={activePage.origUrl}
                        alt="Original photo for corner alignment"
                        draggable={false}
                        className="block max-h-[460px] w-auto object-contain"
                      />

                      {/* Dimmed outside mask + crisp quad polygon */}
                      <svg
                        viewBox="0 0 100 100"
                        preserveAspectRatio="none"
                        className="pointer-events-none absolute inset-0 h-full w-full"
                      >
                        <defs>
                          <mask id="doc-quad-hole">
                            <rect x="0" y="0" width="100" height="100" fill="white" />
                            <polygon
                              points={activePage.quad
                                .map((pt) => `${pt.x * 100},${pt.y * 100}`)
                                .join(' ')}
                              fill="black"
                            />
                          </mask>
                        </defs>
                        <rect
                          x="0"
                          y="0"
                          width="100"
                          height="100"
                          fill="rgba(9, 11, 16, 0.52)"
                          mask="url(#doc-quad-hole)"
                        />
                        <polygon
                          points={activePage.quad
                            .map((pt) => `${pt.x * 100},${pt.y * 100}`)
                            .join(' ')}
                          fill="none"
                          stroke="#6366F1"
                          strokeWidth="0.7"
                        />
                      </svg>

                      {/* 4 Edge Midpoint Handles */}
                      {[0, 1, 2, 3].map((side) => {
                        const p0 = activePage.quad[side];
                        const p1 = activePage.quad[(side + 1) % 4];
                        const mx = ((p0.x + p1.x) / 2) * 100;
                        const my = ((p0.y + p1.y) / 2) * 100;
                        const horizontal = side === 0 || side === 2;
                        return (
                          <button
                            key={`edge-${side}`}
                            type="button"
                            aria-label={`Adjust edge ${side + 1}`}
                            onPointerDown={(e) => {
                              e.stopPropagation();
                              const rect = stageRef.current?.getBoundingClientRect();
                              if (!rect) return;
                              dragHandleRef.current = {
                                kind: 'edge',
                                side: side as 0 | 1 | 2 | 3,
                                lastX: (e.clientX - rect.left) / rect.width,
                                lastY: (e.clientY - rect.top) / rect.height,
                              };
                              stageRef.current?.setPointerCapture(e.pointerId);
                            }}
                            style={{ left: `${mx}%`, top: `${my}%` }}
                            className={`absolute -translate-x-1/2 -translate-y-1/2 rounded-full border-2 border-[#6366F1] bg-white/90 shadow ${
                              horizontal
                                ? 'h-2.5 w-6 cursor-ns-resize'
                                : 'h-6 w-2.5 cursor-ew-resize'
                            }`}
                          />
                        );
                      })}

                      {/* 4 Transparent-Center Crosshair Corner Handles */}
                      {activePage.quad.map((pt, cornerIdx) => {
                        const labels = ['TL', 'TR', 'BR', 'BL'];
                        return (
                          <button
                            key={labels[cornerIdx]}
                            type="button"
                            aria-label={`Drag ${labels[cornerIdx]} corner`}
                            onPointerDown={(e) => {
                              e.stopPropagation();
                              dragHandleRef.current = { kind: 'corner', index: cornerIdx };
                              setLoupeState({
                                active: true,
                                normX: pt.x,
                                normY: pt.y,
                                side: pt.x < 0.45 ? 'right' : 'left',
                              });
                              stageRef.current?.setPointerCapture(e.pointerId);
                            }}
                            style={{
                              left: `${pt.x * 100}%`,
                              top: `${pt.y * 100}%`,
                            }}
                            className="absolute -translate-x-1/2 -translate-y-1/2 grid h-8 w-8 cursor-grab place-items-center rounded-full border-[2.5px] border-[#6366F1] bg-[#6366F1]/15 shadow-md active:cursor-grabbing"
                          >
                            <span className="h-1.5 w-1.5 rounded-full bg-white shadow" />
                          </button>
                        );
                      })}

                      {/* Live 2.5x Magnifier Loupe during corner drag */}
                      {loupeState.active && (
                        <div
                          className={`pointer-events-none absolute top-3 z-20 overflow-hidden rounded-full border-2 border-white shadow-xl dark:border-[#6366F1] ${
                            loupeState.side === 'left' ? 'left-3' : 'right-3'
                          }`}
                        >
                          <canvas
                            ref={loupeCanvasRef}
                            width={92}
                            height={92}
                            className="block h-[92px] w-[92px]"
                          />
                        </div>
                      )}
                    </div>
                    <p className="mt-2 text-[11.5px] text-[#667085] dark:text-[#A1AAC0]">
                      Drag any corner circle for 2.5× zoom precision or drag side pills to shift an entire margin.
                    </p>
                  </div>
                ) : (
                  <div className="space-y-3">
                    <div className="relative flex min-h-[340px] items-center justify-center overflow-hidden rounded-lg border border-[#E5E7EB] bg-white p-3 dark:border-[#23283B] dark:bg-[#131620]">
                      {compareSplit && activePage.rawRectifiedUrl && activePage.processedUrl ? (
                        <div className="relative flex max-h-[460px] w-full items-center justify-center overflow-hidden">
                          <img
                            src={activePage.processedUrl}
                            alt="Enhanced scanned document preview"
                            className="max-h-[450px] w-full object-contain"
                          />
                          <div
                            className="absolute inset-y-0 left-0 overflow-hidden border-r-2 border-[#5146E5] dark:border-[#6366F1]"
                            style={{ width: `${splitPos}%` }}
                          >
                            <img
                              src={activePage.rawRectifiedUrl}
                              alt="Uncleaned rectified scan"
                              className="h-full max-w-none object-contain"
                              style={{ width: `${10000 / Math.max(5, splitPos)}%` }}
                            />
                          </div>
                        </div>
                      ) : activePage.processedUrl ? (
                        <img
                          src={activePage.processedUrl}
                          alt="Enhanced scanned document preview"
                          className="max-h-[460px] w-full rounded object-contain"
                        />
                      ) : (
                        <span className="text-[13px] text-[#667085] dark:text-[#A1AAC0]">
                          Applying perspective &amp; lighting enhancement locally...
                        </span>
                      )}

                      {processingActive && (
                        <span className="absolute right-3 top-3 rounded-md bg-[#172033]/85 px-2.5 py-1 text-[11px] font-medium text-white dark:bg-[#6366F1]">
                          Refining scan...
                        </span>
                      )}
                    </div>

                    {compareSplit && (
                      <div className="flex items-center gap-3 px-1 text-[11.5px]">
                        <span className="font-medium text-[#667085] dark:text-[#A1AAC0]">
                          Raw Straightened
                        </span>
                        <input
                          type="range"
                          min={5}
                          max={95}
                          value={splitPos}
                          onChange={(e) => setSplitPos(Number(e.target.value))}
                          aria-label="Before and after split position"
                          className="flex-1 accent-[#5146E5]"
                        />
                        <span className="font-semibold text-[#5146E5] dark:text-[#A5B4FC]">
                          Enhanced Scan
                        </span>
                      </div>
                    )}
                  </div>
                )}
              </div>

              {/* Right Scan Inspector */}
              <div className="space-y-4">
                <div className="rounded-xl border border-[#E5E7EB] bg-[#F7F8FA] p-4 dark:border-[#23283B] dark:bg-[#090B10]">
                  <div className="mb-3 flex items-center justify-between">
                    <div className="flex items-center gap-1.5 text-[13px] font-semibold text-[#172033] dark:text-white">
                      <SlidersHorizontal size={14} />
                      <span>Scan Quality &amp; Look</span>
                    </div>
                    <button
                      type="button"
                      onClick={() =>
                        updateActivePage((p) => ({
                          ...p,
                          rotationDeg: (((p.rotationDeg + 90) % 360) as
                            | 0
                            | 90
                            | 180
                            | 270),
                        }))
                      }
                      className="inline-flex items-center gap-1 rounded-md border border-[#E5E7EB] bg-white px-2.5 py-1 text-[11.5px] font-medium text-[#172033] transition hover:bg-[#EEF2FF] dark:border-[#23283B] dark:bg-[#131620] dark:text-[#E5E7EB] dark:hover:bg-[#1B2030]"
                    >
                      <RotateCw size={12} /> {activePage.rotationDeg}°
                    </button>
                  </div>

                  <div className="space-y-2">
                    {FILTER_PRESETS.map((preset) => (
                      <button
                        key={preset.id}
                        type="button"
                        onClick={() =>
                          updateActivePage((p) => ({ ...p, filter: preset.id }))
                        }
                        className={`flex w-full items-start justify-between gap-2 rounded-lg border p-2.5 text-left transition ${
                          activePage.filter === preset.id
                            ? 'border-[#5146E5] bg-[#EEF2FF] text-[#172033] dark:border-[#6366F1] dark:bg-[#6366F1]/18 dark:text-white'
                            : 'border-[#E5E7EB] bg-white text-[#172033] hover:bg-[#F7F8FA] dark:border-[#23283B] dark:bg-[#131620] dark:text-[#E5E7EB] dark:hover:bg-[#1B2030]'
                        }`}
                      >
                        <div>
                          <div className="flex items-center gap-2 text-[12.5px] font-semibold">
                            <span>{preset.label}</span>
                            <span className="rounded bg-[#E5E7EB]/70 px-1.5 py-0.5 text-[10px] font-medium text-[#475467] dark:bg-[#23283B] dark:text-[#A1AAC0]">
                              {preset.badge}
                            </span>
                          </div>
                          <p className="mt-0.5 text-[11px] leading-snug text-[#667085] dark:text-[#A1AAC0]">
                            {preset.desc}
                          </p>
                        </div>
                      </button>
                    ))}
                  </div>

                  <div className="mt-4 space-y-3 border-t border-[#E5E7EB] pt-3.5 dark:border-[#23283B]">
                    <label className="block">
                      <div className="flex justify-between text-[12px] font-medium text-[#172033] dark:text-[#E5E7EB]">
                        <span>Paper Cleanliness &amp; Contrast</span>
                        <span className="tabular-meta">{activePage.contrast}%</span>
                      </div>
                      <input
                        type="range"
                        min={0}
                        max={100}
                        value={activePage.contrast}
                        onChange={(e) =>
                          updateActivePage((p) => ({
                            ...p,
                            contrast: Number(e.target.value),
                          }))
                        }
                        className="mt-1.5 w-full accent-[#5146E5]"
                      />
                    </label>

                    <label className="block">
                      <div className="flex justify-between text-[12px] font-medium text-[#172033] dark:text-[#E5E7EB]">
                        <span>Text Edge Sharpness</span>
                        <span className="tabular-meta">{activePage.sharpen}%</span>
                      </div>
                      <input
                        type="range"
                        min={0}
                        max={100}
                        value={activePage.sharpen}
                        onChange={(e) =>
                          updateActivePage((p) => ({
                            ...p,
                            sharpen: Number(e.target.value),
                          }))
                        }
                        className="mt-1.5 w-full accent-[#5146E5]"
                      />
                    </label>
                  </div>

                  {pages.length > 1 && (
                    <button
                      type="button"
                      onClick={handleApplyFilterToAll}
                      className="mt-3 inline-flex w-full items-center justify-center gap-1.5 rounded-lg border border-[#E5E7EB] bg-white px-3 py-1.5 text-[12px] font-medium text-[#172033] transition hover:bg-[#EEF2FF] dark:border-[#23283B] dark:bg-[#131620] dark:text-[#E5E7EB] dark:hover:bg-[#1B2030]"
                    >
                      <Sparkles size={13} />
                      Apply look to all {pages.length} pages
                    </button>
                  )}
                </div>

                <div className="grid grid-cols-2 gap-2">
                  <button
                    type="button"
                    disabled={!activePage.processedBlob}
                    onClick={() => {
                      if (!activePage.processedBlob) return;
                      downloadBlob(
                        activePage.processedBlob,
                        sanitizeOutputFilename(
                          `${sanitizeBaseName(activePage.file.name)}-scanned`,
                          'jpg',
                        ),
                      );
                    }}
                    className="inline-flex items-center justify-center gap-1.5 rounded-lg border border-[#E5E7EB] bg-white px-3 py-2.5 text-[12px] font-medium text-[#172033] transition hover:bg-[#F7F8FA] disabled:opacity-45 dark:border-[#23283B] dark:bg-[#131620] dark:text-white dark:hover:bg-[#1B2030]"
                  >
                    <Download size={13} /> Save Page JPG
                  </button>

                  <button
                    type="button"
                    disabled={busyExport}
                    onClick={handleDownloadAllZip}
                    className="inline-flex items-center justify-center gap-1.5 rounded-lg border border-[#E5E7EB] bg-white px-3 py-2.5 text-[12px] font-medium text-[#172033] transition hover:bg-[#F7F8FA] disabled:opacity-45 dark:border-[#23283B] dark:bg-[#131620] dark:text-white dark:hover:bg-[#1B2030]"
                  >
                    <Archive size={13} /> All Pages ZIP
                  </button>
                </div>
              </div>
            </div>
          </>
        )}

        <StatusBanner status={status} progress={progress} />

        {builtPdf && (
          <>
            <div className="mt-4 flex flex-col gap-3 rounded-xl border border-emerald-200 bg-emerald-50/70 p-4 sm:flex-row sm:items-center sm:justify-between dark:border-emerald-900/60 dark:bg-emerald-950/30">
              <div className="flex min-w-0 items-center gap-3">
                <div className="grid h-9 w-9 shrink-0 place-items-center rounded-lg bg-emerald-600 text-white">
                  <CheckCircle2 size={18} />
                </div>
                <div className="min-w-0">
                  <div className="truncate text-[14px] font-semibold text-[#116E4F] dark:text-emerald-200">
                    {builtPdf.filename}
                  </div>
                  <div className="tabular-meta text-[12px] text-[#116E4F]/85 dark:text-emerald-300/80">
                    {builtPdf.pageCount} page(s) · {formatBytes(builtPdf.blob.size)} · Scanned locally
                  </div>
                </div>
              </div>
              <div className="flex flex-wrap gap-2">
                <button
                  type="button"
                  onClick={() =>
                    setPreviewTarget({
                      name: builtPdf.filename,
                      bytes: builtPdf.bytes,
                      sizeBytes: builtPdf.blob.size,
                      onDownload: () =>
                        downloadBlob(builtPdf.blob, builtPdf.filename),
                    })
                  }
                  className="inline-flex items-center gap-1.5 rounded-lg border border-emerald-300 bg-white px-3.5 py-2 text-[12.5px] font-medium text-[#116E4F] transition hover:bg-emerald-50 dark:border-emerald-800 dark:bg-[#131620] dark:text-emerald-200 dark:hover:bg-[#1B2030]"
                >
                  <Eye size={14} /> Preview PDF
                </button>
                <button
                  type="button"
                  onClick={() => downloadBlob(builtPdf.blob, builtPdf.filename)}
                  className="inline-flex items-center gap-1.5 rounded-lg bg-emerald-600 px-4 py-2 text-[12.5px] font-medium text-white transition hover:bg-emerald-700"
                >
                  <Download size={14} /> Download PDF
                </button>
              </div>
            </div>

            <ChainWorkflowBar
              sourceLabel="Document Scanner"
              buildFiles={() => [
                new File([builtPdf.blob], builtPdf.filename, {
                  type: 'application/pdf',
                }),
              ]}
              actions={[
                { targetToolId: 'compress', label: 'Compress PDF' },
                { targetToolId: 'watermark', label: 'Add Watermark' },
                { targetToolId: 'sign', label: 'Sign PDF' },
                { targetToolId: 'metadata', label: 'Edit Metadata' },
                { targetToolId: 'organize', label: 'Organize Pages' },
              ]}
            />
          </>
        )}

        {activePage?.processedBlob && !builtPdf && (
          <ChainWorkflowBar
            sourceLabel="Document Scanner"
            buildFiles={async () => {
              const processed = await processAllPages();
              return processed
                .filter((p) => p.processedBlob)
                .map(
                  (p, idx) =>
                    new File(
                      [p.processedBlob!],
                      sanitizeOutputFilename(
                        `${sanitizeBaseName(p.file.name)}-scan-${idx + 1}`,
                        'jpg',
                      ),
                      { type: 'image/jpeg' },
                    ),
                );
            }}
            actions={[
              { targetToolId: 'exact-kb-image', label: 'Compress to Exact KB' },
              { targetToolId: 'image-studio', label: 'Batch Image Studio' },
              { targetToolId: 'image-exif-cleaner', label: 'Strip Metadata' },
            ]}
          />
        )}
      </div>

      <PdfPreviewModal
        target={previewTarget}
        onClose={() => setPreviewTarget(null)}
      />
    </div>
  );
};
