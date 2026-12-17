import React, { useEffect, useState } from 'react';
import { Download, Eye, Gauge } from 'lucide-react';
import { ChainWorkflowBar } from '../components/ChainWorkflowBar';
import { DropZone } from '../components/DropZone';
import { StatusBanner, StatusState } from '../components/StatusBanner';
import { ToolHeader } from '../components/ToolHeader';
import { validateImageFile } from '../utils/fileValidation';
import {
  downloadBlob,
  formatBytes,
  sanitizeBaseName,
  sanitizeOutputFilename,
} from '../utils/format';
import {
  loadImageFromFile,
  TargetCompressResult,
} from '../utils/imageUtils';
import { useStagedToolFiles } from '../utils/toolChain';
import { runCompressImageToTarget } from '../utils/workerClient';

const TARGET_PRESETS_KB = [20, 50, 100, 200];

export const ExactKbImageTool: React.FC<{ onBack: () => void }> = ({ onBack }) => {
  const [file, setFile] = useState<File | null>(null);
  const [previewUrl, setPreviewUrl] = useState<string | null>(null);
  const [origDims, setOrigDims] = useState<{ w: number; h: number } | null>(null);
  const [targetKb, setTargetKb] = useState<number>(50);
  const [format, setFormat] = useState<'image/jpeg' | 'image/webp'>('image/jpeg');
  const [busy, setBusy] = useState(false);
  const [splitPos, setSplitPos] = useState(50);
  const [compareMode, setCompareMode] = useState<'side' | 'split'>('side');
  const [status, setStatus] = useState<StatusState | null>(null);
  const [result, setResult] = useState<
    (TargetCompressResult & { outUrl: string; filename: string }) | null
  >(null);

  useEffect(() => {
    return () => {
      if (previewUrl) URL.revokeObjectURL(previewUrl);
      if (result?.outUrl) URL.revokeObjectURL(result.outUrl);
    };
  }, [previewUrl, result]);

  const resetWorkspace = () => {
    if (previewUrl) URL.revokeObjectURL(previewUrl);
    if (result?.outUrl) URL.revokeObjectURL(result.outUrl);
    setFile(null);
    setPreviewUrl(null);
    setOrigDims(null);
    setResult(null);
    setStatus(null);
  };

  const handleFiles = async (fileList: FileList | File[]) => {
    const picked = Array.from(fileList)[0];
    if (!picked) return;
    const check = await validateImageFile(picked);
    if (!check.valid) {
      setStatus({ type: 'error', message: check.reason || 'Invalid image file.' });
      return;
    }
    try {
      const loaded = await loadImageFromFile(picked);
      if (previewUrl) URL.revokeObjectURL(previewUrl);
      if (result?.outUrl) URL.revokeObjectURL(result.outUrl);
      setFile(picked);
      setPreviewUrl(loaded.url);
      setOrigDims({ w: loaded.width, h: loaded.height });
      setResult(null);
      setStatus(null);
    } catch (err) {
      setStatus({
        type: 'error',
        message: err instanceof Error ? err.message : 'Unable to read image.',
      });
    }
  };

  useStagedToolFiles('exact-kb-image', (incoming) => {
    void handleFiles(incoming);
  });

  const handleCompress = async () => {
    if (!file || busy) return;
    const clampedKb = Math.max(5, Math.min(20_000, Number(targetKb) || 50));
    setBusy(true);
    setStatus({
      type: 'info',
      message: `Calibrating compression to fit under ${clampedKb} KB...`,
    });

    try {
      const targetBytes = Math.round(clampedKb * 1024 * 0.97); // 3% safety margin under exact KB
      const compressed = await runCompressImageToTarget(
        file,
        targetBytes,
        format,
      );
      const ext = format === 'image/webp' ? 'webp' : 'jpg';
      const filename = sanitizeOutputFilename(
        `${sanitizeBaseName(file.name)}-${clampedKb}kb`,
        ext,
      );
      const outUrl = URL.createObjectURL(compressed.blob);
      if (result?.outUrl) URL.revokeObjectURL(result.outUrl);

      setResult({ ...compressed, outUrl, filename });
      setStatus({
        type: compressed.hitTarget ? 'success' : 'warning',
        message: compressed.hitTarget
          ? `Compressed to ${formatBytes(compressed.blob.size)} (under ${clampedKb} KB target).`
          : `Closest achievable size is ${formatBytes(compressed.blob.size)} at minimum quality/scale.`,
      });
    } catch (err) {
      setStatus({
        type: 'error',
        message: err instanceof Error ? err.message : 'Compression failed.',
      });
    } finally {
      setBusy(false);
    }
  };

  return (
    <div>
      <ToolHeader
        toolId="exact-kb-image"
        categoryLabel="Image Tools"
        breadcrumbLabel="Exact KB Compressor"
        title="Exact KB Image Compressor"
        description="Compress photos, passport pictures, and signatures under exact KB file-size limits for portals and forms."
        onBack={onBack}
        onReset={resetWorkspace}
        hasContent={Boolean(file)}
      />

      <div className="rounded-xl border border-[#E5E7EB] bg-white p-5 sm:p-6 dark:border-[#23283B] dark:bg-[#131620]">
        <DropZone
          accept="image/png,image/jpeg,image/webp,image/bmp,image/gif,image/svg+xml"
          compact={Boolean(file)}
          title="Drop an image to compress to exact KB"
          subtitle="JPG, PNG, WebP, BMP, GIF, or SVG · Processed 100% locally via Canvas"
          buttonText={file ? 'Replace image' : 'Select image'}
          onFiles={handleFiles}
        />

        {file && (
          <div className="mt-5 grid gap-4 sm:grid-cols-2">
            <div className="rounded-lg border border-[#E5E7EB] bg-[#F7F8FA] p-4 dark:border-[#23283B] dark:bg-[#090B10]">
              <div className="text-[12px] font-semibold text-[#172033] dark:text-[#E5E7EB]">
                Target maximum size (KB)
              </div>
              <div className="mt-2 flex flex-wrap gap-1.5">
                {TARGET_PRESETS_KB.map((kb) => (
                  <button
                    key={kb}
                    type="button"
                    onClick={() => setTargetKb(kb)}
                    className={`tabular-meta rounded-lg px-3 py-1.5 text-[12px] font-medium transition ${
                      targetKb === kb
                        ? 'bg-[#5146E5] text-white'
                        : 'border border-[#E5E7EB] bg-white text-[#172033] hover:bg-[#F1F3F6] dark:border-[#23283B] dark:bg-[#131620] dark:text-[#E5E7EB] dark:hover:bg-[#1B2030]'
                    }`}
                  >
                    {kb} KB
                  </button>
                ))}
              </div>
              <input
                type="number"
                min={5}
                max={20000}
                value={targetKb}
                onChange={(e) => setTargetKb(Number(e.target.value))}
                aria-label="Custom target size in KB"
                className="tabular-meta mt-3 w-full rounded-lg border border-[#E5E7EB] bg-white px-3 py-2 text-[13px] text-[#172033] dark:border-[#23283B] dark:bg-[#131620] dark:text-white"
              />
            </div>

            <div className="rounded-lg border border-[#E5E7EB] bg-[#F7F8FA] p-4 dark:border-[#23283B] dark:bg-[#090B10]">
              <label className="block">
                <span className="text-[12px] font-semibold text-[#172033] dark:text-[#E5E7EB]">
                  Output format
                </span>
                <select
                  value={format}
                  onChange={(e) =>
                    setFormat(e.target.value as 'image/jpeg' | 'image/webp')
                  }
                  className="mt-2 w-full rounded-lg border border-[#E5E7EB] bg-white px-3 py-2 text-[13px] text-[#172033] dark:border-[#23283B] dark:bg-[#131620] dark:text-white"
                >
                  <option value="image/jpeg">JPG (Recommended for forms)</option>
                  <option value="image/webp">WebP (Higher detail per KB)</option>
                </select>
              </label>
              <div className="tabular-meta mt-3 text-[12px] text-[#667085] dark:text-[#A1AAC0]">
                Source: <strong className="text-[#172033] dark:text-white">{file.name}</strong>{' '}
                ({formatBytes(file.size)}
                {origDims ? ` · ${origDims.w}×${origDims.h}px` : ''})
              </div>
            </div>
          </div>
        )}

        <div className="mt-6 flex flex-col items-stretch justify-between gap-3 border-t border-[#E5E7EB] pt-5 sm:flex-row sm:items-center dark:border-[#23283B]">
          <div className="tabular-meta text-[13px] text-[#667085] dark:text-[#A1AAC0]">
            {file
              ? `Target limit: ${targetKb || 50} KB`
              : 'Upload an image to calibrate its output file size.'}
          </div>
          <button
            type="button"
            disabled={!file || busy}
            onClick={handleCompress}
            className="inline-flex items-center justify-center gap-2 rounded-lg bg-[#5146E5] px-5 py-2.5 text-[14px] font-medium text-white transition hover:bg-[#4338CA] disabled:cursor-not-allowed disabled:opacity-45"
          >
            <Gauge size={16} />
            {busy ? 'Compressing...' : `Compress under ${targetKb || 50} KB`}
          </button>
        </div>

        <StatusBanner status={status} />

        {result && previewUrl && (
          <div className="mt-5 space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <span className="inline-flex items-center gap-1.5 text-[13px] font-semibold text-[#172033] dark:text-white">
                <Eye size={14} /> Visual Quality Comparison
              </span>
              <div className="flex gap-1.5">
                {(
                  [
                    { id: 'side', label: 'Side-by-side' },
                    { id: 'split', label: 'Split slider' },
                  ] as const
                ).map((m) => (
                  <button
                    key={m.id}
                    type="button"
                    onClick={() => setCompareMode(m.id)}
                    className={`rounded-lg px-2.5 py-1 text-[12px] font-medium transition ${
                      compareMode === m.id
                        ? 'bg-[#5146E5] text-white'
                        : 'border border-[#E5E7EB] bg-[#F7F8FA] text-[#172033] hover:bg-[#F1F3F6] dark:border-[#23283B] dark:bg-[#090B10] dark:text-[#E5E7EB] dark:hover:bg-[#1B2030]'
                    }`}
                  >
                    {m.label}
                  </button>
                ))}
              </div>
            </div>

            {compareMode === 'split' ? (
              <div className="rounded-lg border border-[#E5E7EB] bg-[#F7F8FA] p-3 dark:border-[#23283B] dark:bg-[#090B10]">
                <div className="relative mx-auto h-64 max-w-xl overflow-hidden rounded bg-white dark:bg-[#131620]">
                  <img
                    src={result.outUrl}
                    alt="Compressed"
                    className="h-full w-full object-contain"
                  />
                  <div
                    className="absolute inset-y-0 left-0 overflow-hidden border-r-2 border-[#5146E5]"
                    style={{ width: `${splitPos}%` }}
                  >
                    <img
                      src={previewUrl}
                      alt="Original"
                      className="h-full max-w-none object-contain"
                      style={{ width: '100%' }}
                    />
                  </div>
                </div>
                <div className="mt-2.5 flex items-center gap-3 text-[12px]">
                  <span className="font-medium text-[#667085] dark:text-[#A1AAC0]">
                    Original ({formatBytes(file?.size ?? 0)})
                  </span>
                  <input
                    type="range"
                    min={5}
                    max={95}
                    value={splitPos}
                    onChange={(e) => setSplitPos(Number(e.target.value))}
                    aria-label="Comparison split position"
                    className="flex-1 accent-[#5146E5]"
                  />
                  <span className="font-semibold text-[#15966A] dark:text-emerald-300">
                    Compressed ({formatBytes(result.blob.size)})
                  </span>
                </div>
              </div>
            ) : (
              <div className="grid gap-4 sm:grid-cols-2">
                <div className="rounded-lg border border-[#E5E7EB] bg-[#F7F8FA] p-3 dark:border-[#23283B] dark:bg-[#090B10]">
                  <div className="tabular-meta mb-2 flex items-center justify-between text-[12px] text-[#667085] dark:text-[#A1AAC0]">
                    <span className="font-semibold text-[#172033] dark:text-white">
                      Original
                    </span>
                    <span>
                      {formatBytes(file?.size ?? 0)} · {origDims?.w}×{origDims?.h}px
                    </span>
                  </div>
                  <img
                    src={previewUrl}
                    alt="Original"
                    className="h-48 w-full rounded bg-white object-contain dark:bg-[#131620]"
                  />
                </div>

                <div className="rounded-lg border border-emerald-200 bg-emerald-50/50 p-3 dark:border-emerald-900/60 dark:bg-emerald-950/20">
                  <div className="tabular-meta mb-2 flex items-center justify-between text-[12px]">
                    <span className="font-semibold text-[#116E4F] dark:text-emerald-200">
                      Compressed ({Math.round(result.qualityUsed * 100)}% quality)
                    </span>
                    <span className="font-semibold text-[#15966A] dark:text-emerald-300">
                      {formatBytes(result.blob.size)} · {result.width}×{result.height}px
                    </span>
                  </div>
                  <img
                    src={result.outUrl}
                    alt="Compressed"
                    className="h-48 w-full rounded bg-white object-contain dark:bg-[#131620]"
                  />
                </div>
              </div>
            )}

            <button
              type="button"
              onClick={() => downloadBlob(result.blob, result.filename)}
              className="inline-flex w-full items-center justify-center gap-1.5 rounded-lg bg-emerald-600 px-4 py-2.5 text-[13px] font-medium text-white transition hover:bg-emerald-700"
            >
              <Download size={15} />
              Download {result.filename} ({formatBytes(result.blob.size)})
            </button>

            <ChainWorkflowBar
              sourceLabel="Exact KB Compressor"
              buildFiles={() => [
                new File([result.blob], result.filename, {
                  type: result.blob.type || format,
                }),
              ]}
              actions={[
                { targetToolId: 'img-to-pdf', label: 'Convert to PDF' },
                { targetToolId: 'image-exif-cleaner', label: 'Strip EXIF Metadata' },
                { targetToolId: 'image-watermark-blur', label: 'Watermark / Redact' },
              ]}
            />
          </div>
        )}
      </div>
    </div>
  );
};
