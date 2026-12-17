import React, { useEffect, useRef, useState } from 'react';
import { PDFDocument, PageSizes } from 'pdf-lib';
import {
  Archive,
  ArrowLeft,
  ArrowRight,
  Camera,
  CameraOff,
  CheckCircle2,
  Download,
  Eye,
  FileText,
  Maximize2,
  RotateCw,
  Scan,
  Sparkles,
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
  outWidth?: number;
  outHeight?: number;
}

type PdfLayoutSize = 'a4' | 'letter' | 'fit';

const FILTER_PRESETS: { id: DocScanFilter; label: string; desc: string }[] = [
  { id: 'magic', label: 'Magic Color', desc: 'Flatten shadows, brighten paper, keep ink vivid' },
  { id: 'bw', label: 'B&W Scan', desc: 'Crisp adaptive black & white text scan' },
  { id: 'grayscale', label: 'Grayscale', desc: 'Clean balanced monochrome tones' },
  { id: 'original', label: 'Original', desc: 'Perspective fix only, no color change' },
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

export const DocumentScannerTool: React.FC<{ onBack: () => void }> = ({
  onBack,
}) => {
  const [pages, setPages] = useState<ScannedPageItem[]>([]);
  const [activeId, setActiveId] = useState<string | null>(null);
  const [stageView, setStageView] = useState<'corners' | 'preview'>('preview');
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

  // Drag handle state for 4 corners
  const stageRef = useRef<HTMLDivElement | null>(null);
  const dragCornerIdxRef = useRef<number | null>(null);
  const pagesRef = useRef<ScannedPageItem[]>([]);
  pagesRef.current = pages;

  const activePage = pages.find((p) => p.id === activeId) ?? pages[0] ?? null;

  const revokePageUrls = (item: ScannedPageItem) => {
    URL.revokeObjectURL(item.origUrl);
    if (item.processedUrl) URL.revokeObjectURL(item.processedUrl);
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
  ): Promise<ScannedPageItem> => {
    const sig = computePageSignature(item);
    if (item.processedBlob && item.processedUrl && item.processedSig === sig) {
      return item;
    }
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
    const newUrl = URL.createObjectURL(res.blob);
    return {
      ...item,
      processedBlob: res.blob,
      processedUrl: newUrl,
      processedSig: sig,
      outWidth: res.width,
      outHeight: res.height,
    };
  };

  // Keep active page processed preview synced with minimal debounce
  useEffect(() => {
    if (!activePage) return;
    const targetSig = computePageSignature(activePage);
    if (
      activePage.processedBlob &&
      activePage.processedSig === targetSig
    ) {
      return;
    }

    let cancelled = false;
    const timer = window.setTimeout(async () => {
      setProcessingActive(true);
      try {
        const updated = await ensureProcessedPage(activePage);
        if (cancelled) {
          if (updated.processedUrl && updated.processedUrl !== activePage.processedUrl) {
            URL.revokeObjectURL(updated.processedUrl);
          }
          return;
        }
        setPages((prev) =>
          prev.map((p) => {
            if (p.id !== updated.id) return p;
            if (p.processedUrl && p.processedUrl !== updated.processedUrl) {
              URL.revokeObjectURL(p.processedUrl);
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
    }, 120);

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
  ]);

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
              message: `Added ${added.length} page(s) with automatic corner detection. Skipped: ${errors.join(' ')}`,
            }
          : {
              type: 'success',
              message: `Detected edges on ${added.length} page(s). Refine corners or filters anytime.`,
            },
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
    setStageView('corners');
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

  const handleCornerPointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    const idx = dragCornerIdxRef.current;
    const box = stageRef.current;
    if (idx === null || !box || !activePage) return;
    const rect = box.getBoundingClientRect();
    if (!rect.width || !rect.height) return;

    const nx = Math.max(0.01, Math.min(0.99, (e.clientX - rect.left) / rect.width));
    const ny = Math.max(0.01, Math.min(0.99, (e.clientY - rect.top) / rect.height));
    updateActivePage((p) => {
      const nextQuad = p.quad.map((pt, i) =>
        i === idx ? { x: nx, y: ny } : pt,
      ) as DocQuad;
      return { ...p, quad: nextQuad };
    });
  };

  const handleCornerPointerUp = () => {
    dragCornerIdxRef.current = null;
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
      message: 'Rectifying & enhancing all scanned pages locally into PDF...',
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
          // Auto-match page orientation to the scanned page's aspect ratio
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
      message: 'Processing all scanned pages into a ZIP archive...',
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
        description="Auto-detect document edges, fix skewed camera angles with 4-corner perspective warp, remove shadows, and export multi-page PDFs locally."
        onBack={onBack}
        onReset={resetWorkspace}
        hasContent={Boolean(pages.length || cameraOpen)}
      />

      <div className="rounded-xl border border-[#E5E7EB] bg-white p-5 sm:p-6 dark:border-[#23283B] dark:bg-[#131620]">
        <div className="grid gap-4 md:grid-cols-[1fr_auto]">
          <DropZone
            accept="image/*"
            multiple
            onFiles={addIncomingFiles}
            title={
              pages.length
                ? 'Drop more page photos to add'
                : 'Drop photos of documents, notes, or receipts'
            }
            subtitle="JPG, PNG, WebP · Auto edge detection & shadow removal in your browser"
            compact={pages.length > 0}
          />

          <div className="flex flex-col justify-center gap-2 rounded-xl border border-[#E5E7EB] bg-[#F7F8FA] p-4 md:w-56 dark:border-[#23283B] dark:bg-[#090B10]">
            <button
              type="button"
              onClick={cameraOpen ? stopCamera : handleOpenCamera}
              className={`inline-flex w-full items-center justify-center gap-2 rounded-lg px-4 py-2.5 text-[13px] font-medium transition ${
                cameraOpen
                  ? 'border border-rose-300 bg-rose-50 text-rose-700 hover:bg-rose-100 dark:border-rose-900/60 dark:bg-rose-950/30 dark:text-rose-300 dark:hover:bg-rose-950/50'
                  : 'bg-[#5146E5] text-white hover:bg-[#4338CA]'
              }`}
            >
              {cameraOpen ? <CameraOff size={15} /> : <Camera size={15} />}
              {cameraOpen ? 'Close Camera' : 'Scan with Camera'}
            </button>
            <p className="text-center text-[11.5px] leading-snug text-[#667085] dark:text-[#A1AAC0]">
              Capture live pages with rear camera directly in browser memory.
            </p>
          </div>
        </div>

        {cameraOpen && (
          <div className="mt-4 overflow-hidden rounded-xl border border-[#E5E7EB] bg-black dark:border-[#23283B]">
            <div className="relative">
              <video
                ref={videoRef}
                muted
                playsInline
                className="max-h-96 w-full object-contain"
              />
              <div className="pointer-events-none absolute inset-6 rounded-lg border-2 border-dashed border-indigo-400/70" />
            </div>
            <div className="flex flex-wrap items-center justify-between gap-2 bg-[#131620] px-4 py-3 text-white">
              <span className="text-[12px] text-[#A1AAC0]">
                Align document inside frame and tap Capture Page
              </span>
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
        )}

        {pages.length > 0 && activePage && (
          <>
            {/* Multi-page thumbnail strip */}
            <div className="mt-5">
              <div className="mb-2 flex items-center justify-between">
                <span className="text-[13px] font-semibold text-[#172033] dark:text-white">
                  Scanned pages ({pages.length})
                </span>
                <span className="text-[12px] text-[#667085] dark:text-[#A1AAC0]">
                  Click a page to refine perspective corners or filter
                </span>
              </div>

              <div className="flex gap-2.5 overflow-x-auto pb-2">
                {pages.map((p, idx) => {
                  const isActive = p.id === activePage.id;
                  return (
                    <div
                      key={p.id}
                      className={`w-32 shrink-0 rounded-lg border p-2 transition ${
                        isActive
                          ? 'border-[#5146E5] bg-[#EEF2FF]/70 dark:border-[#6366F1] dark:bg-[#6366F1]/15'
                          : 'border-[#E5E7EB] bg-[#F7F8FA] hover:border-[#5146E5]/50 dark:border-[#23283B] dark:bg-[#090B10] dark:hover:border-[#6366F1]/50'
                      }`}
                    >
                      <button
                        type="button"
                        onClick={() => setActiveId(p.id)}
                        className="block w-full text-left"
                      >
                        <img
                          src={p.processedUrl || p.origUrl}
                          alt={`Scanned page ${idx + 1}`}
                          className="h-24 w-full rounded border border-[#E5E7EB] bg-white object-contain dark:border-[#23283B] dark:bg-[#131620]"
                        />
                        <div className="mt-1.5 flex items-center justify-between text-[11px] font-semibold text-[#172033] dark:text-white">
                          <span>Page {idx + 1}</span>
                          <span className="uppercase text-[#667085] dark:text-[#A1AAC0]">
                            {p.filter}
                          </span>
                        </div>
                      </button>
                      <div className="mt-1.5 flex items-center justify-between gap-1">
                        <button
                          type="button"
                          disabled={idx === 0}
                          onClick={() => movePage(idx, -1)}
                          title="Move left"
                          aria-label={`Move page ${idx + 1} left`}
                          className="rounded border border-[#E5E7EB] bg-white p-1 text-[#667085] transition hover:bg-[#F7F8FA] hover:text-[#172033] disabled:opacity-30 dark:border-[#23283B] dark:bg-[#131620] dark:text-[#A1AAC0] dark:hover:bg-[#1B2030] dark:hover:text-white"
                        >
                          <ArrowLeft size={11} />
                        </button>
                        <button
                          type="button"
                          disabled={idx === pages.length - 1}
                          onClick={() => movePage(idx, 1)}
                          title="Move right"
                          aria-label={`Move page ${idx + 1} right`}
                          className="rounded border border-[#E5E7EB] bg-white p-1 text-[#667085] transition hover:bg-[#F7F8FA] hover:text-[#172033] disabled:opacity-30 dark:border-[#23283B] dark:bg-[#131620] dark:text-[#A1AAC0] dark:hover:bg-[#1B2030] dark:hover:text-white"
                        >
                          <ArrowRight size={11} />
                        </button>
                        <button
                          type="button"
                          onClick={() => removePage(p.id)}
                          title="Remove page"
                          aria-label={`Remove page ${idx + 1}`}
                          className="rounded border border-rose-200 bg-rose-50 p-1 text-rose-700 transition hover:bg-rose-100 dark:border-rose-900/50 dark:bg-rose-950/30 dark:text-rose-300 dark:hover:bg-rose-950/60"
                        >
                          <Trash2 size={11} />
                        </button>
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>

            {/* Active Page Editor */}
            <div className="mt-5 grid gap-6 lg:grid-cols-[1.2fr_0.85fr]">
              <div className="rounded-xl border border-[#E5E7EB] bg-[#F7F8FA] p-4 dark:border-[#23283B] dark:bg-[#090B10]">
                <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
                  <div className="flex gap-1.5">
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
                      Scanned Output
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
                      <Scan size={13} />
                      Adjust 4 Corners
                    </button>
                  </div>

                  {stageView === 'corners' ? (
                    <div className="flex flex-wrap gap-1.5">
                      <button
                        type="button"
                        onClick={handleAutoDetectCorners}
                        className="inline-flex items-center gap-1 rounded-md border border-[#E5E7EB] bg-white px-2.5 py-1 text-[11.5px] font-medium text-[#172033] transition hover:bg-[#EEF2FF] dark:border-[#23283B] dark:bg-[#131620] dark:text-[#E5E7EB] dark:hover:bg-[#1B2030]"
                      >
                        <Wand2 size={12} /> Auto Detect
                      </button>
                      <button
                        type="button"
                        onClick={handleFullFrameCorners}
                        className="inline-flex items-center gap-1 rounded-md border border-[#E5E7EB] bg-white px-2.5 py-1 text-[11.5px] font-medium text-[#172033] transition hover:bg-[#EEF2FF] dark:border-[#23283B] dark:bg-[#131620] dark:text-[#E5E7EB] dark:hover:bg-[#1B2030]"
                      >
                        <Maximize2 size={12} /> Full Frame
                      </button>
                    </div>
                  ) : (
                    activePage.outWidth && (
                      <span className="tabular-meta text-[11.5px] text-[#667085] dark:text-[#A1AAC0]">
                        {activePage.outWidth}×{activePage.outHeight}px
                        {activePage.processedBlob
                          ? ` · ${formatBytes(activePage.processedBlob.size)}`
                          : ''}
                      </span>
                    )
                  )}
                </div>

                {stageView === 'corners' ? (
                  <div className="flex justify-center">
                    <div
                      ref={stageRef}
                      onPointerMove={handleCornerPointerMove}
                      onPointerUp={handleCornerPointerUp}
                      onPointerLeave={handleCornerPointerUp}
                      className="relative inline-block touch-none select-none overflow-hidden rounded-lg border border-[#E5E7EB] bg-white dark:border-[#23283B] dark:bg-[#131620]"
                    >
                      <img
                        src={activePage.origUrl}
                        alt="Original photo for corner alignment"
                        draggable={false}
                        className="block max-h-[430px] w-auto object-contain"
                      />
                      <svg
                        viewBox="0 0 100 100"
                        preserveAspectRatio="none"
                        className="pointer-events-none absolute inset-0 h-full w-full"
                      >
                        <polygon
                          points={activePage.quad
                            .map((pt) => `${pt.x * 100},${pt.y * 100}`)
                            .join(' ')}
                          fill="rgba(81, 70, 229, 0.14)"
                          stroke="#6366F1"
                          strokeWidth="0.9"
                        />
                      </svg>
                      {activePage.quad.map((pt, cornerIdx) => {
                        const labels = ['TL', 'TR', 'BR', 'BL'];
                        return (
                          <button
                            key={labels[cornerIdx]}
                            type="button"
                            aria-label={`Drag ${labels[cornerIdx]} corner`}
                            onPointerDown={(e) => {
                              e.stopPropagation();
                              dragCornerIdxRef.current = cornerIdx;
                              stageRef.current?.setPointerCapture(e.pointerId);
                            }}
                            style={{
                              left: `${pt.x * 100}%`,
                              top: `${pt.y * 100}%`,
                            }}
                            className="absolute -translate-x-1/2 -translate-y-1/2 grid h-6 w-6 cursor-grab place-items-center rounded-full border-2 border-white bg-[#5146E5] text-[9px] font-bold text-white shadow-md active:cursor-grabbing dark:border-[#090B10] dark:bg-[#6366F1]"
                          >
                            {labels[cornerIdx]}
                          </button>
                        );
                      })}
                    </div>
                  </div>
                ) : (
                  <div className="relative flex min-h-[300px] items-center justify-center rounded-lg border border-[#E5E7EB] bg-white p-3 dark:border-[#23283B] dark:bg-[#131620]">
                    {activePage.processedUrl ? (
                      <img
                        src={activePage.processedUrl}
                        alt="Enhanced scanned document preview"
                        className="max-h-[430px] w-full rounded object-contain"
                      />
                    ) : (
                      <span className="text-[13px] text-[#667085] dark:text-[#A1AAC0]">
                        Processing perspective &amp; lighting locally...
                      </span>
                    )}
                    {processingActive && (
                      <span className="absolute right-3 top-3 rounded-md bg-[#172033]/85 px-2.5 py-1 text-[11px] font-medium text-white dark:bg-[#6366F1]">
                        Refining scan...
                      </span>
                    )}
                  </div>
                )}
              </div>

              {/* Filter & Export Controls */}
              <div className="space-y-4">
                <div className="rounded-xl border border-[#E5E7EB] bg-[#F7F8FA] p-4 dark:border-[#23283B] dark:bg-[#090B10]">
                  <div className="mb-2.5 flex items-center justify-between">
                    <span className="text-[12.5px] font-semibold text-[#172033] dark:text-white">
                      Scan Enhancement Preset
                    </span>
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
                      <RotateCw size={12} /> Rotate 90° ({activePage.rotationDeg}°)
                    </button>
                  </div>

                  <div className="grid grid-cols-2 gap-2">
                    {FILTER_PRESETS.map((preset) => (
                      <button
                        key={preset.id}
                        type="button"
                        onClick={() =>
                          updateActivePage((p) => ({ ...p, filter: preset.id }))
                        }
                        className={`rounded-lg border p-2.5 text-left transition ${
                          activePage.filter === preset.id
                            ? 'border-[#5146E5] bg-[#EEF2FF] text-[#5146E5] dark:border-[#6366F1] dark:bg-[#6366F1]/20 dark:text-[#A5B4FC]'
                            : 'border-[#E5E7EB] bg-white text-[#172033] hover:bg-[#F7F8FA] dark:border-[#23283B] dark:bg-[#131620] dark:text-[#E5E7EB] dark:hover:bg-[#1B2030]'
                        }`}
                      >
                        <div className="text-[12.5px] font-semibold">
                          {preset.label}
                        </div>
                        <div className="mt-0.5 text-[11px] leading-snug opacity-80">
                          {preset.desc}
                        </div>
                      </button>
                    ))}
                  </div>

                  <div className="mt-4 space-y-3">
                    <label className="block">
                      <div className="flex justify-between text-[12px] font-medium text-[#172033] dark:text-[#E5E7EB]">
                        <span>Contrast &amp; Paper Whiteness</span>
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
                        <span>Text Sharpness</span>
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
                      Apply preset to all {pages.length} pages
                    </button>
                  )}
                </div>

                <div className="rounded-xl border border-[#E5E7EB] bg-[#F7F8FA] p-4 dark:border-[#23283B] dark:bg-[#090B10]">
                  <div className="grid gap-3 sm:grid-cols-2">
                    <label className="block">
                      <span className="block text-[12px] font-semibold text-[#172033] dark:text-[#E5E7EB]">
                        PDF Page Size
                      </span>
                      <select
                        value={pdfLayout}
                        onChange={(e) =>
                          setPdfLayout(e.target.value as PdfLayoutSize)
                        }
                        className="mt-1.5 w-full rounded-lg border border-[#E5E7EB] bg-white px-2.5 py-2 text-[13px] text-[#172033] dark:border-[#23283B] dark:bg-[#131620] dark:text-white"
                      >
                        <option value="a4">A4 (Auto Portrait/Landscape)</option>
                        <option value="letter">US Letter</option>
                        <option value="fit">Exact Scan Fit</option>
                      </select>
                    </label>

                    <label className="block">
                      <span className="block text-[12px] font-semibold text-[#172033] dark:text-[#E5E7EB]">
                        Filename
                      </span>
                      <input
                        type="text"
                        value={pdfName}
                        onChange={(e) => setPdfName(e.target.value)}
                        className="mt-1.5 w-full rounded-lg border border-[#E5E7EB] bg-white px-2.5 py-2 text-[13px] text-[#172033] dark:border-[#23283B] dark:bg-[#131620] dark:text-white"
                      />
                    </label>
                  </div>

                  <div className="mt-3.5 space-y-2">
                    <button
                      type="button"
                      disabled={busyExport}
                      onClick={handleExportPdf}
                      className="inline-flex w-full items-center justify-center gap-2 rounded-lg bg-[#5146E5] px-4 py-2.5 text-[13.5px] font-medium text-white transition hover:bg-[#4338CA] disabled:opacity-45"
                    >
                      <FileText size={15} />
                      {busyExport
                        ? 'Building Scanned PDF...'
                        : `Export ${pages.length}-Page Scanned PDF`}
                    </button>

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
                        className="inline-flex items-center justify-center gap-1.5 rounded-lg border border-[#E5E7EB] bg-white px-3 py-2 text-[12px] font-medium text-[#172033] transition hover:bg-[#F7F8FA] disabled:opacity-45 dark:border-[#23283B] dark:bg-[#131620] dark:text-white dark:hover:bg-[#1B2030]"
                      >
                        <Download size={13} /> Save Page JPG
                      </button>

                      <button
                        type="button"
                        disabled={busyExport}
                        onClick={handleDownloadAllZip}
                        className="inline-flex items-center justify-center gap-1.5 rounded-lg border border-[#E5E7EB] bg-white px-3 py-2 text-[12px] font-medium text-[#172033] transition hover:bg-[#F7F8FA] disabled:opacity-45 dark:border-[#23283B] dark:bg-[#131620] dark:text-white dark:hover:bg-[#1B2030]"
                      >
                        <Archive size={13} /> All Pages ZIP
                      </button>
                    </div>
                  </div>
                </div>
              </div>
            </div>
          </>
        )}

        <StatusBanner status={status} progress={progress} />

        {builtPdf && (
          <>
            <div className="mt-4 flex flex-col gap-3 rounded-xl border border-emerald-200 bg-emerald-50/70 p-4 sm:flex-row sm:items-center sm:justify-between dark:border-emerald-900/60 dark:bg-emerald-950/30">
              <div className="flex items-center gap-3 min-w-0">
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
