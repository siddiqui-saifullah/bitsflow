import React, { useState } from 'react';
import { Download, Eye, Minimize2 } from 'lucide-react';
import { DropZone } from '../components/DropZone';
import { ChainWorkflowBar } from '../components/ChainWorkflowBar';
import { PdfPreviewModal, PdfPreviewTarget } from '../components/PdfPreviewModal';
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
import { friendlyPdfError, getPdfJsDoc } from '../utils/pdfUtils';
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
    desc: 'Strong compression for large scans and email attachments (up to 1050px / 62% JPEG).',
  },
};

export const CompressPdfTool: React.FC<{ onBack: () => void }> = ({
  onBack,
}) => {
  const [file, setFile] = useState<File | null>(null);
  const [bytes, setBytes] = useState<ArrayBuffer | null>(null);
  const [pageCount, setPageCount] = useState(0);
  const [mode, setMode] = useState<PdfCompressionMode>('smart');
  const [preset, setPreset] = useState<PdfCompressionPreset>('balanced');
  const [grayscale, setGrayscale] = useState(false);
  const [busy, setBusy] = useState(false);
  const [progress, setProgress] = useState<number | null>(null);
  const [status, setStatus] = useState<StatusState | null>(null);
  const [stats, setStats] = useState<{
    before: number;
    after: number;
    imagesCompressed: number;
  } | null>(null);
  const [compressedResult, setCompressedResult] = useState<{
    blob: Blob;
    bytes: ArrayBuffer;
    filename: string;
  } | null>(null);
  const [previewTarget, setPreviewTarget] = useState<PdfPreviewTarget | null>(
    null,
  );

  const resetWorkspace = () => {
    setFile(null);
    setBytes(null);
    setPageCount(0);
    setStats(null);
    setCompressedResult(null);
    setPreviewTarget(null);
    setProgress(null);
    setStatus(null);
  };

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
      setStats(null);
      setCompressedResult(null);
      setStatus({
        type: 'success',
        message: `Loaded "${f.name}" (${proxy.numPages} pages · ${formatBytes(f.size)}).`,
      });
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
    setProgress(6);
    setStats(null);
    setCompressedResult(null);
    setStatus({
      type: 'info',
      message:
        mode === 'smart'
          ? 'Optimizing embedded images while keeping vector text 100% sharp...'
          : 'Rendering and optimizing scanned pages at calibrated DPI...',
    });

    try {
      const res = await runCompressPdfDocument(bytes, {
        mode,
        preset,
        grayscale,
        onProgress: (pct) => setProgress(pct),
      });

      const blob = new Blob([res.bytes], { type: 'application/pdf' });
      const outName = sanitizeOutputFilename(
        `${sanitizeBaseName(file.name)}-compressed`,
        'pdf',
      );
      downloadBlob(blob, outName);

      setStats({
        before: file.size,
        after: blob.size,
        imagesCompressed: res.imagesCompressed,
      });
      setCompressedResult({ blob, bytes: res.bytes, filename: outName });
      setProgress(100);

      const savedPct = Math.round(((file.size - blob.size) / file.size) * 100);
      if (res.usedFallbackOriginal) {
        setStatus({
          type: 'warning',
          message: `This PDF is already tightly optimized in Smart Vector mode (${formatBytes(file.size)}). Try "Scan / Deep Flatten" mode if you want to rasterize pages.`,
        });
      } else {
        setStatus({
          type: savedPct > 0 ? 'success' : 'warning',
          message:
            savedPct > 0
              ? `Downloaded ${outName}: ${formatBytes(file.size)} → ${formatBytes(blob.size)} (${savedPct}% smaller${mode === 'smart' ? `, ${res.imagesCompressed} image(s) optimized with crisp vector text kept intact` : ''}).`
              : `Downloaded ${outName} (${formatBytes(blob.size)}).`,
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
        description="Smart vector-preserving PDF compression keeps text razor sharp while shrinking heavy images, or flatten scans for maximum reduction."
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

        {file && (
          <>
            <div className="mt-5 grid gap-3 sm:grid-cols-2">
              {(
                [
                  {
                    id: 'smart',
                    title: 'Smart Vector-Preserving (Recommended)',
                    desc: 'Recompresses oversized embedded images in-place while keeping selectable text, fonts, and links 100% sharp.',
                  },
                  {
                    id: 'scan',
                    title: 'Scan / Deep Flatten',
                    desc: 'Re-renders every page as an optimized JPEG at calibrated DPI. Best for heavy scanned PDFs.',
                  },
                ] as const
              ).map((m) => (
                <button
                  key={m.id}
                  type="button"
                  onClick={() => setMode(m.id)}
                  className={`rounded-lg border p-4 text-left transition ${
                    mode === m.id
                      ? 'border-[#5146E5] bg-[#5146E5]/6 ring-1 ring-[#5146E5] dark:border-[#6366F1] dark:bg-[#6366F1]/15'
                      : 'border-[#E5E7EB] bg-[#F7F8FA] hover:border-[#9CA3AF] dark:border-[#23283B] dark:bg-[#090B10] dark:hover:border-[#475569] dark:hover:bg-[#131C31]'
                  }`}
                >
                  <div className="text-[14px] font-semibold text-[#172033] dark:text-white">
                    {m.title}
                  </div>
                  <p className="mt-1 text-[12px] text-[#667085] dark:text-[#A1AAC0]">
                    {m.desc}
                  </p>
                </button>
              ))}
            </div>

            <div className="mt-4 grid gap-3 sm:grid-cols-3">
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

            <label className="mt-3.5 inline-flex cursor-pointer items-center gap-2 text-[13px] font-medium text-[#172033] dark:text-[#E5E7EB]">
              <input
                type="checkbox"
                checked={grayscale}
                onChange={(e) => setGrayscale(e.target.checked)}
                className="h-4 w-4 accent-[#5146E5]"
              />
              Convert images/pages to grayscale (extra 25–40% savings for black &amp; white documents)
            </label>

            {stats && (
              <div className="tabular-meta mt-4 grid grid-cols-3 gap-3 rounded-lg border border-[#E5E7EB] bg-[#F7F8FA] p-4 text-center dark:border-[#23283B] dark:bg-[#090B10]">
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
                  <div className="text-[15px] font-semibold text-[#15966A]">
                    {formatBytes(stats.after)}
                  </div>
                </div>
                <div>
                  <div className="text-[12px] text-[#667085] dark:text-[#A1AAC0]">
                    Change
                  </div>
                  <div className="text-[15px] font-semibold text-[#172033] dark:text-white">
                    {Math.round(((stats.after - stats.before) / stats.before) * 100)}%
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
                : 'Scan mode optimizes full-page rasters at calibrated DPI.'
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
