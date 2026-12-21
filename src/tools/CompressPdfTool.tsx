import React, { useEffect, useState } from 'react';
import {
  ChevronLeft,
  ChevronRight,
  Download,
  Eye,
  Minimize2,
  SplitSquareHorizontal,
} from 'lucide-react';
import { ChainWorkflowBar } from '../components/ChainWorkflowBar';
import { DropZone } from '../components/DropZone';
import { PdfPreviewModal, PdfPreviewTarget } from '../components/PdfPreviewModal';
import { SplitCompareView } from '../components/SplitCompareView';
import { StatusBanner, StatusState } from '../components/StatusBanner';
import { ToolHeader } from '../components/ToolHeader';
import { validatePdfFile } from '../utils/fileValidation';
import {
  downloadBlob,
  formatBytes,
  sanitizeBaseName,
  sanitizeOutputFilename,
} from '../utils/format';
import {
  PdfCompressionMode,
  PdfCompressionPreset,
} from '../utils/pdfCompression';
import { friendlyPdfError, getPdfJsDoc, renderPageToDataUrl } from '../utils/pdfUtils';
import { useStagedToolFiles } from '../utils/toolChain';
import { runCompressPdfDocument } from '../utils/workerClient';

const PRESETS: Record<
  PdfCompressionPreset,
  { label: string; desc: string }
> = {
  high: {
    label: 'High Clarity',
    desc: 'Light compression preserving crisp photos and fine details (up to 2200px / 86% JPEG).',
  },
  balanced: {
    label: 'Recommended Balance',
    desc: 'Best size-to-quality ratio for reports, forms, and slides (up to 1500px / 76% JPEG).',
  },
  max: {
    label: 'Maximum Shrink',
    desc: 'Strong compression for large scans, charts, and email limits (up to 1050px / 62% JPEG).',
  },
};

const TARGET_SIZE_PRESETS: { label: string; kb: number | null }[] = [
  { label: 'Auto', kb: null },
  { label: '≤ 500 KB', kb: 500 },
  { label: '≤ 1 MB', kb: 1024 },
  { label: '≤ 2 MB', kb: 2048 },
  { label: '≤ 5 MB', kb: 5120 },
];

interface PageThumbPreview {
  pageNumber: number;
  url: string;
}

export const CompressPdfTool: React.FC<{ onBack: () => void }> = ({
  onBack,
}) => {
  const [file, setFile] = useState<File | null>(null);
  const [bytes, setBytes] = useState<ArrayBuffer | null>(null);
  const [pageCount, setPageCount] = useState(0);
  const [sourceThumbs, setSourceThumbs] = useState<PageThumbPreview[]>([]);
  const [mode, setMode] = useState<PdfCompressionMode>('hybrid');
  const [preset, setPreset] = useState<PdfCompressionPreset>('balanced');
  const [targetSizeKb, setTargetSizeKb] = useState<number | null>(null);
  const [grayscale, setGrayscale] = useState(false);
  const [busy, setBusy] = useState(false);
  const [progress, setProgress] = useState<number | null>(null);
  const [status, setStatus] = useState<StatusState | null>(null);
  const [stats, setStats] = useState<{
    before: number;
    after: number;
    imagesCompressed: number;
    avgSsim?: number;
    usedFallbackOriginal?: boolean;
    actualModeUsed?: 'smart' | 'scan';
  } | null>(null);
  const [compressedResult, setCompressedResult] = useState<{
    blob: Blob;
    bytes: ArrayBuffer;
    filename: string;
  } | null>(null);
  const [compareOpen, setCompareOpen] = useState(false);
  const [comparePage, setComparePage] = useState(1);
  const [compareMode, setCompareMode] = useState<'split' | 'side'>('split');
  const [compareUrls, setCompareUrls] = useState<{ orig: string; comp: string } | null>(null);
  const [compareBusy, setCompareBusy] = useState(false);
  const [previewTarget, setPreviewTarget] = useState<PdfPreviewTarget | null>(
    null,
  );

  const resetWorkspace = () => {
    setFile(null);
    setBytes(null);
    setPageCount(0);
    setSourceThumbs([]);
    setStats(null);
    setCompressedResult(null);
    setCompareOpen(false);
    setComparePage(1);
    setCompareUrls(null);
    setPreviewTarget(null);
    setProgress(null);
    setStatus(null);
  };

  useEffect(() => {
    if (!compareOpen || !bytes || !compressedResult?.bytes) return;
    let cancelled = false;
    setCompareBusy(true);

    const renderBoth = async () => {
      let origProxy: Awaited<ReturnType<typeof getPdfJsDoc>> | null = null;
      let compProxy: Awaited<ReturnType<typeof getPdfJsDoc>> | null = null;
      try {
        [origProxy, compProxy] = await Promise.all([
          getPdfJsDoc(bytes),
          getPdfJsDoc(compressedResult.bytes),
        ]);
        const targetPage = Math.max(1, Math.min(origProxy.numPages, comparePage));
        const [origUrl, compUrl] = await Promise.all([
          renderPageToDataUrl(origProxy, targetPage, 1.3, 'image/png', 0.92),
          renderPageToDataUrl(compProxy, targetPage, 1.3, 'image/png', 0.92),
        ]);
        if (!cancelled) {
          setCompareUrls({ orig: origUrl, comp: compUrl });
        }
      } catch {
        if (!cancelled) setCompareUrls(null);
      } finally {
        if (origProxy) await origProxy.destroy().catch(() => {});
        if (compProxy) await compProxy.destroy().catch(() => {});
        if (!cancelled) setCompareBusy(false);
      }
    };

    void renderBoth();
    return () => {
      cancelled = true;
    };
  }, [compareOpen, comparePage, bytes, compressedResult]);

  const loadFile = async (files: FileList | File[]) => {
    const f = files[0];
    if (!f) return;
    const check = await validatePdfFile(f);
    if (!check.valid) {
      setStatus({ type: 'error', message: check.reason || 'Invalid PDF file.' });
      return;
    }

    let proxy: Awaited<ReturnType<typeof getPdfJsDoc>> | null = null;
    try {
      const buf = await f.arrayBuffer();
      proxy = await getPdfJsDoc(buf);
      setFile(f);
      setBytes(buf);
      setPageCount(proxy.numPages);
      setSourceThumbs([]);
      setStats(null);
      setCompressedResult(null);
      setCompareOpen(false);
      setCompareUrls(null);
      setStatus({
        type: 'success',
        message: `Loaded "${f.name}" (${proxy.numPages} pages · ${formatBytes(f.size)}).`,
      });

      const previewCount = Math.min(proxy.numPages, 4);
      const thumbs: PageThumbPreview[] = [];
      for (let p = 1; p <= previewCount; p++) {
        const url = await renderPageToDataUrl(proxy, p, 0.42, 'image/jpeg', 0.8);
        thumbs.push({ pageNumber: p, url });
      }
      setSourceThumbs(thumbs);
    } catch (err) {
      resetWorkspace();
      setStatus({ type: 'error', message: friendlyPdfError(err) });
    } finally {
      if (proxy) await proxy.destroy().catch(() => {});
    }
  };

  useStagedToolFiles('compress', (incoming) => {
    void loadFile(incoming);
  });

  const handleCompress = async () => {
    if (!bytes || !file || busy) return;
    setBusy(true);
    setProgress(5);
    setStats(null);
    setCompressedResult(null);
    setCompareOpen(false);
    setCompareUrls(null);
    setStatus({
      type: 'info',
      message:
        mode === 'smart'
          ? 'Optimizing embedded images & streams while keeping vector text 100% sharp...'
          : mode === 'hybrid'
            ? 'Running Hybrid Auto-Optimize (vector streams first, adaptive page pass if needed)...'
            : 'Rendering and compressing pages at calibrated DPI...',
    });

    try {
      const res = await runCompressPdfDocument(bytes, {
        mode,
        preset,
        grayscale,
        targetTotalBytes:
          targetSizeKb && targetSizeKb > 0 ? targetSizeKb * 1024 : undefined,
        onProgress: (pct) => setProgress(pct),
      });

      const keptOriginal =
        res.usedFallbackOriginal || res.bytes.byteLength >= file.size;
      const outBytes = keptOriginal ? bytes : res.bytes;
      const blob = new Blob([outBytes], { type: 'application/pdf' });
      const outName = sanitizeOutputFilename(
        `${sanitizeBaseName(file.name)}-compressed`,
        'pdf',
      );

      setStats({
        before: file.size,
        after: blob.size,
        imagesCompressed: res.imagesCompressed,
        avgSsim: res.avgSsim,
        usedFallbackOriginal: keptOriginal,
        actualModeUsed: res.actualModeUsed,
      });
      setComparePage(1);
      setCompareUrls(null);
      setProgress(100);

      if (keptOriginal) {
        setCompressedResult(null);
        setStatus({
          type: 'warning',
          message:
            mode === 'smart'
              ? `Already compact in Smart Vector mode (${formatBytes(file.size)} kept — no bloated file downloaded). Switch to Hybrid or Scan / Maximum Shrink for stronger reduction.`
              : preset !== 'max' || !grayscale
                ? `Output matched or exceeded original (${formatBytes(file.size)} kept — no bloated file downloaded). Try Maximum Shrink, a smaller Target Limit, or Grayscale.`
                : `This PDF is already more compact than raster re-encoding allows (original ${formatBytes(file.size)} kept — no bloated file downloaded).`,
        });
      } else {
        downloadBlob(blob, outName);
        setCompressedResult({ blob, bytes: outBytes, filename: outName });
        const savedPct = Math.round(((file.size - blob.size) / file.size) * 100);
        const engineNote =
          res.actualModeUsed === 'smart'
            ? `${res.imagesCompressed} image(s) optimized with crisp vector text kept intact`
            : 'calibrated scan optimization';
        setStatus({
          type: 'success',
          message: `Downloaded ${outName}: ${formatBytes(file.size)} → ${formatBytes(blob.size)} (${savedPct}% smaller · ${engineNote}).`,
        });
      }
    } catch (err) {
      setStatus({ type: 'error', message: friendlyPdfError(err) });
    } finally {
      setBusy(false);
      setTimeout(() => setProgress(null), 1500);
    }
  };

  return (
    <div>
      <ToolHeader
        toolId="compress"
        categoryLabel="PDF Tools"
        breadcrumbLabel="Compress"
        title="Compress PDF"
        description="Hybrid optimization keeps vector text razor sharp when possible and automatically calibrates DPI/quality or exact target MB limits when needed."
        onBack={onBack}
        onReset={resetWorkspace}
        hasContent={Boolean(file)}
      />

      <div className="rounded-xl border border-[#E5E7EB] bg-white p-5 sm:p-6 dark:border-[#23283B] dark:bg-[#131620]">
        <DropZone
          accept="application/pdf,.pdf"
          compact={Boolean(file)}
          title={file ? file.name : 'Drop your PDF here'}
          subtitle={
            file
              ? `${pageCount} pages · Original size: ${formatBytes(file.size)}`
              : 'or browse files · PDF only · Up to 150 MB / 500 pages'
          }
          buttonText={file ? 'Replace PDF' : 'Browse PDF file'}
          onFiles={loadFile}
        />

        {file && sourceThumbs.length > 0 && (
          <div className="mt-4 rounded-xl border border-[#E5E7EB] bg-[#F7F8FA] p-3.5 dark:border-[#23283B] dark:bg-[#090B10]">
            <div className="mb-2.5 flex flex-wrap items-center justify-between gap-2">
              <span className="tabular-meta text-[12px] font-semibold text-[#172033] dark:text-white">
                Instant Page Preview ({sourceThumbs.length}
                {pageCount > sourceThumbs.length ? ` of ${pageCount}` : ''} pages)
              </span>
              {bytes && (
                <button
                  type="button"
                  onClick={() =>
                    setPreviewTarget({
                      name: file.name,
                      bytes,
                      sizeBytes: file.size,
                    })
                  }
                  className="inline-flex items-center gap-1 text-[12px] font-medium text-[#5146E5] hover:underline dark:text-[#818CF8]"
                >
                  <Eye size={13} /> Open full viewer
                </button>
              )}
            </div>
            <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-4">
              {sourceThumbs.map((t) => (
                <button
                  key={t.pageNumber}
                  type="button"
                  onClick={() =>
                    bytes &&
                    setPreviewTarget({
                      name: file.name,
                      bytes,
                      sizeBytes: file.size,
                      initialPage: t.pageNumber,
                    })
                  }
                  className="group overflow-hidden rounded-lg border border-[#E5E7EB] bg-white p-1.5 text-left transition hover:border-[#5146E5] dark:border-[#23283B] dark:bg-[#131620] dark:hover:border-[#6366F1]"
                >
                  <img
                    src={t.url}
                    alt={`Page ${t.pageNumber}`}
                    className="h-28 w-full rounded object-contain bg-white"
                  />
                  <div className="tabular-meta mt-1 text-center text-[11px] font-medium text-[#667085] dark:text-[#A1AAC0]">
                    Page {t.pageNumber}
                  </div>
                </button>
              ))}
            </div>
          </div>
        )}

        {file && (
          <>
            <div className="mt-5 grid gap-3 sm:grid-cols-3">
              {(
                [
                  {
                    id: 'hybrid',
                    title: 'Hybrid Auto (Recommended)',
                    desc: 'Preserves vector text when embedded compression saves >=20%; automatically benchmarks adaptive scan compression otherwise.',
                  },
                  {
                    id: 'smart',
                    title: 'Smart Vector Only',
                    desc: 'Losslessly strips thumbs & optimizes embedded JPG/PNG/ICC streams while keeping 100% selectable text.',
                  },
                  {
                    id: 'scan',
                    title: 'Scan / Deep Flatten',
                    desc: 'Re-renders pages at calibrated DPI with clean paper whitening for maximum size shrinkage.',
                  },
                ] as const
              ).map((m) => (
                <button
                  key={m.id}
                  type="button"
                  onClick={() => setMode(m.id)}
                  className={`rounded-lg border p-3.5 text-left transition ${
                    mode === m.id
                      ? 'border-[#5146E5] bg-[#5146E5]/6 ring-1 ring-[#5146E5] dark:border-[#6366F1] dark:bg-[#6366F1]/15'
                      : 'border-[#E5E7EB] bg-[#F7F8FA] hover:border-[#9CA3AF] dark:border-[#23283B] dark:bg-[#090B10] dark:hover:border-[#475569] dark:hover:bg-[#131C31]'
                  }`}
                >
                  <div className="text-[13.5px] font-semibold text-[#172033] dark:text-white">
                    {m.title}
                  </div>
                  <p className="mt-1 text-[11.5px] leading-relaxed text-[#667085] dark:text-[#A1AAC0]">
                    {m.desc}
                  </p>
                </button>
              ))}
            </div>

            <div className="mt-3.5 grid gap-3 sm:grid-cols-3">
              {(Object.keys(PRESETS) as PdfCompressionPreset[]).map((key) => {
                const item = PRESETS[key];
                const active = preset === key;
                return (
                  <button
                    key={key}
                    type="button"
                    onClick={() => setPreset(key)}
                    className={`rounded-lg border p-3.5 text-left transition ${
                      active
                        ? 'border-[#5146E5] bg-[#5146E5]/6 ring-1 ring-[#5146E5] dark:border-[#6366F1] dark:bg-[#6366F1]/15'
                        : 'border-[#E5E7EB] bg-[#F7F8FA] hover:border-[#9CA3AF] dark:border-[#23283B] dark:bg-[#090B10] dark:hover:border-[#475569] dark:hover:bg-[#131C31]'
                    }`}
                  >
                    <div className="text-[13.5px] font-semibold text-[#172033] dark:text-white">
                      {item.label}
                    </div>
                    <p className="mt-1 text-[11.5px] text-[#667085] dark:text-[#A1AAC0]">
                      {item.desc}
                    </p>
                  </button>
                );
              })}
            </div>

            <div className="mt-3.5 flex flex-col gap-3 rounded-lg border border-[#E5E7EB] bg-[#F7F8FA] p-3.5 sm:flex-row sm:items-center sm:justify-between dark:border-[#23283B] dark:bg-[#090B10]">
              <div className="flex flex-wrap items-center gap-1.5">
                <span className="mr-1 text-[12px] font-semibold text-[#172033] dark:text-[#E5E7EB]">
                  Target limit:
                </span>
                {TARGET_SIZE_PRESETS.map((opt) => (
                  <button
                    key={opt.label}
                    type="button"
                    onClick={() => setTargetSizeKb(opt.kb)}
                    className={`tabular-meta rounded-md px-2.5 py-1 text-[12px] font-medium transition ${
                      targetSizeKb === opt.kb
                        ? 'bg-[#5146E5] text-white'
                        : 'border border-[#E5E7EB] bg-white text-[#172033] hover:bg-[#F1F3F6] dark:border-[#23283B] dark:bg-[#131620] dark:text-[#E5E7EB] dark:hover:bg-[#1B2030]'
                    }`}
                  >
                    {opt.label}
                  </button>
                ))}
                <input
                  type="number"
                  min={100}
                  max={150000}
                  step={100}
                  value={targetSizeKb ?? ''}
                  onChange={(e) => {
                    const v = Number(e.target.value);
                    setTargetSizeKb(v > 0 ? v : null);
                  }}
                  placeholder="Custom KB"
                  aria-label="Custom target size in KB"
                  className="tabular-meta w-24 rounded-md border border-[#E5E7EB] bg-white px-2.5 py-1 text-[12px] text-[#172033] placeholder:text-[#9CA3AF] dark:border-[#23283B] dark:bg-[#131620] dark:text-white"
                />
              </div>

              <label className="inline-flex cursor-pointer items-center gap-2 text-[12.5px] font-medium text-[#172033] dark:text-[#E5E7EB]">
                <input
                  type="checkbox"
                  checked={grayscale}
                  onChange={(e) => setGrayscale(e.target.checked)}
                  className="h-4 w-4 accent-[#5146E5]"
                />
                Grayscale (extra 25–40% savings)
              </label>
            </div>

            {stats && (
              <div className="tabular-meta mt-4 grid grid-cols-2 gap-3 rounded-lg border border-[#E5E7EB] bg-[#F7F8FA] p-4 text-center sm:grid-cols-4 dark:border-[#23283B] dark:bg-[#090B10]">
                <div>
                  <div className="text-[12px] text-[#667085] dark:text-[#A1AAC0]">
                    Original
                  </div>
                  <div className="text-[15px] font-semibold text-[#172033] dark:text-white">
                    {formatBytes(stats.before)}
                  </div>
                </div>
                <div>
                  <div className="text-[12px] text-[#667085] dark:text-[#A1AAC0]">
                    Compressed
                  </div>
                  <div
                    className={`text-[15px] font-semibold ${
                      stats.usedFallbackOriginal || stats.after >= stats.before
                        ? 'text-[#B45309] dark:text-amber-300'
                        : 'text-[#15966A] dark:text-emerald-400'
                    }`}
                  >
                    {stats.usedFallbackOriginal || stats.after >= stats.before
                      ? 'Original kept'
                      : formatBytes(stats.after)}
                  </div>
                </div>
                <div>
                  <div className="text-[12px] text-[#667085] dark:text-[#A1AAC0]">
                    Change
                  </div>
                  <div
                    className={`text-[15px] font-semibold ${
                      stats.usedFallbackOriginal || stats.after >= stats.before
                        ? 'text-[#667085] dark:text-[#A1AAC0]'
                        : 'text-[#15966A] dark:text-emerald-400'
                    }`}
                  >
                    {stats.usedFallbackOriginal || stats.after >= stats.before
                      ? '0% (Original)'
                      : `${Math.round(((stats.after - stats.before) / stats.before) * 100)}%`}
                  </div>
                </div>
                <div>
                  <div className="text-[12px] text-[#667085] dark:text-[#A1AAC0]">
                    Visual Fidelity
                  </div>
                  <div className="text-[15px] font-semibold text-[#5146E5] dark:text-[#A5B4FC]">
                    {((stats.avgSsim ?? 1) * 100).toFixed(1)}% SSIM
                  </div>
                </div>
              </div>
            )}
          </>
        )}

        <div className="mt-6 flex flex-col items-stretch justify-between gap-3 border-t border-[#E5E7EB] pt-5 sm:flex-row sm:items-center dark:border-[#23283B]">
          <div className="text-[13px] text-[#667085] dark:text-[#A1AAC0]">
            {file
              ? mode === 'smart'
                ? 'Smart mode preserves crisp vector text while optimizing embedded images.'
                : mode === 'hybrid'
                  ? 'Hybrid mode picks the cleanest smaller PDF automatically (never bloats original).'
                  : 'Scan mode optimizes full-page rasters at calibrated DPI with clean paper whitening.'
              : 'Select a PDF file above to enable compression.'}
          </div>
          <div className="flex flex-wrap items-center gap-2">
            {file && bytes && (
              <button
                type="button"
                onClick={() =>
                  setPreviewTarget({
                    name: file.name,
                    bytes,
                    sizeBytes: file.size,
                  })
                }
                className="inline-flex items-center justify-center gap-1.5 rounded-lg border border-[#E5E7EB] bg-white px-4 py-2.5 text-[13px] font-medium text-[#172033] transition hover:bg-[#F7F8FA] dark:border-[#23283B] dark:bg-[#090B10] dark:text-[#E5E7EB] dark:hover:bg-[#1B2030]"
              >
                <Eye size={15} /> Preview source
              </button>
            )}
            <button
              type="button"
              disabled={!file || busy}
              onClick={handleCompress}
              className="inline-flex items-center justify-center gap-2 rounded-lg bg-[#5146E5] px-5 py-2.5 text-[14px] font-medium text-white transition hover:bg-[#4338CA] disabled:cursor-not-allowed disabled:opacity-45"
            >
              <Minimize2 size={16} />
              {busy ? 'Compressing...' : 'Compress & Download'}
            </button>
          </div>
        </div>

        <StatusBanner status={status} progress={progress} />

        {compressedResult && (
          <>
            <div className="mt-4 flex flex-wrap items-center justify-between gap-2 rounded-lg border border-emerald-200 bg-emerald-50/70 p-3.5 dark:border-emerald-900/60 dark:bg-emerald-950/30">
              <span className="tabular-meta text-[13px] font-medium text-[#116E4F] dark:text-emerald-200">
                {compressedResult.filename} ({formatBytes(compressedResult.blob.size)})
              </span>
              <div className="flex flex-wrap gap-2">
                <button
                  type="button"
                  onClick={() => setCompareOpen((v) => !v)}
                  className={`inline-flex items-center gap-1.5 rounded-lg border px-3 py-1.5 text-[12px] font-medium transition ${
                    compareOpen
                      ? 'border-[#5146E5] bg-[#EEF2FF] text-[#5146E5] dark:border-[#6366F1] dark:bg-[#6366F1]/20 dark:text-[#A5B4FC]'
                      : 'border-emerald-300 bg-white text-[#116E4F] hover:bg-emerald-50 dark:border-emerald-800 dark:bg-[#131620] dark:text-emerald-200 dark:hover:bg-[#1B2030]'
                  }`}
                >
                  <SplitSquareHorizontal size={14} />{' '}
                  {compareOpen ? 'Hide Split Compare' : 'Split Compare'}
                </button>
                <button
                  type="button"
                  onClick={() =>
                    setPreviewTarget({
                      name: compressedResult.filename,
                      bytes: compressedResult.bytes,
                      sizeBytes: compressedResult.blob.size,
                      onDownload: () =>
                        downloadBlob(compressedResult.blob, compressedResult.filename),
                    })
                  }
                  className="inline-flex items-center gap-1.5 rounded-lg border border-emerald-300 bg-white px-3 py-1.5 text-[12px] font-medium text-[#116E4F] transition hover:bg-emerald-50 dark:border-emerald-800 dark:bg-[#131620] dark:text-emerald-200 dark:hover:bg-[#1B2030]"
                >
                  <Eye size={14} /> Preview compressed
                </button>
                <button
                  type="button"
                  onClick={() =>
                    downloadBlob(compressedResult.blob, compressedResult.filename)
                  }
                  className="inline-flex items-center gap-1.5 rounded-lg bg-emerald-600 px-3.5 py-1.5 text-[12px] font-medium text-white transition hover:bg-emerald-700"
                >
                  <Download size={14} /> Download again
                </button>
              </div>
            </div>

            {compareOpen && (
              <div className="mt-4 rounded-xl border border-[#E5E7EB] bg-[#F7F8FA] p-4 dark:border-[#23283B] dark:bg-[#090B10]">
                <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
                  <div className="flex items-center gap-2">
                    <span className="text-[13px] font-semibold text-[#172033] dark:text-white">
                      Visual Quality Check
                    </span>
                    {pageCount > 1 && (
                      <div className="inline-flex items-center gap-1 rounded-lg border border-[#E5E7EB] bg-white px-1.5 py-0.5 text-[12px] dark:border-[#23283B] dark:bg-[#131620]">
                        <button
                          type="button"
                          disabled={comparePage <= 1}
                          onClick={() => setComparePage((p) => Math.max(1, p - 1))}
                          aria-label="Previous page"
                          className="rounded p-1 text-[#667085] hover:text-[#172033] disabled:opacity-30 dark:text-[#A1AAC0] dark:hover:text-white"
                        >
                          <ChevronLeft size={13} />
                        </button>
                        <span className="tabular-meta px-1 font-medium text-[#172033] dark:text-white">
                          Page {comparePage}/{pageCount}
                        </span>
                        <button
                          type="button"
                          disabled={comparePage >= pageCount}
                          onClick={() => setComparePage((p) => Math.min(pageCount, p + 1))}
                          aria-label="Next page"
                          className="rounded p-1 text-[#667085] hover:text-[#172033] disabled:opacity-30 dark:text-[#A1AAC0] dark:hover:text-white"
                        >
                          <ChevronRight size={13} />
                        </button>
                      </div>
                    )}
                  </div>

                  <div className="flex gap-1.5">
                    {(['split', 'side'] as const).map((m) => (
                      <button
                        key={m}
                        type="button"
                        onClick={() => setCompareMode(m)}
                        className={`rounded-lg px-2.5 py-1 text-[12px] font-medium transition ${
                          compareMode === m
                            ? 'bg-[#5146E5] text-white'
                            : 'border border-[#E5E7EB] bg-white text-[#172033] hover:bg-[#F7F8FA] dark:border-[#23283B] dark:bg-[#131620] dark:text-[#E5E7EB] dark:hover:bg-[#1B2030]'
                        }`}
                      >
                        {m === 'split' ? 'Split slider' : 'Side-by-side'}
                      </button>
                    ))}
                  </div>
                </div>

                {compareBusy || !compareUrls ? (
                  <div className="rounded-lg border border-[#E5E7EB] bg-white p-10 text-center text-[13px] text-[#667085] dark:border-[#23283B] dark:bg-[#131620] dark:text-[#A1AAC0]">
                    Rendering page {comparePage} comparison locally...
                  </div>
                ) : compareMode === 'split' ? (
                  <SplitCompareView
                    leftSrc={compareUrls.orig}
                    leftAlt={`Original page ${comparePage}`}
                    leftLabel={`Original (${formatBytes(file?.size ?? 0)})`}
                    rightSrc={compareUrls.comp}
                    rightAlt={`Compressed page ${comparePage}`}
                    rightLabel={`Compressed (${formatBytes(compressedResult.blob.size)})`}
                    maxHeightClass="max-h-[420px]"
                  />
                ) : (
                  <div className="grid gap-3 sm:grid-cols-2">
                    <div className="rounded-lg border border-[#E5E7EB] bg-white p-2.5 dark:border-[#23283B] dark:bg-[#131620]">
                      <div className="mb-1.5 text-[11.5px] font-semibold text-[#667085] dark:text-[#A1AAC0]">
                        Original
                      </div>
                      <img
                        src={compareUrls.orig}
                        alt={`Original page ${comparePage}`}
                        className="max-h-72 w-full object-contain"
                      />
                    </div>
                    <div className="rounded-lg border border-emerald-200 bg-white p-2.5 dark:border-emerald-900/60 dark:bg-[#131620]">
                      <div className="mb-1.5 text-[11.5px] font-semibold text-[#15966A] dark:text-emerald-300">
                        Compressed
                      </div>
                      <img
                        src={compareUrls.comp}
                        alt={`Compressed page ${comparePage}`}
                        className="max-h-72 w-full object-contain"
                      />
                    </div>
                  </div>
                )}
              </div>
            )}
            <ChainWorkflowBar
              sourceLabel="Compress PDF"
              buildFiles={() => [
                new File([compressedResult.blob], compressedResult.filename, {
                  type: 'application/pdf',
                }),
              ]}
              actions={[
                { targetToolId: 'watermark', label: 'Add Watermark' },
                { targetToolId: 'sign', label: 'Sign PDF' },
                { targetToolId: 'metadata', label: 'Edit Metadata' },
                { targetToolId: 'organize', label: 'Organize Pages' },
              ]}
            />
          </>
        )}
      </div>

      <PdfPreviewModal
        target={previewTarget}
        onClose={() => setPreviewTarget(null)}
      />
    </div>
  );
};
