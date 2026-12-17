import React, { useEffect, useRef, useState } from 'react';
import { Archive, Download, Eye, SlidersHorizontal, Trash2, X } from 'lucide-react';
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
  canvasToBlob,
  drawImageCrisp,
  encodeCanvasToCompactPng,
} from '../utils/imageUtils';
import { WORKSPACE_LIMITS } from '../utils/limits';
import { createZipBlob, ZipEntryInput } from '../utils/zipUtils';

interface ProcessedImage {
  id: string;
  originalName: string;
  originalSize: number;
  origUrl: string;
  outBlob: Blob;
  outUrl: string;
  width: number;
  height: number;
}

export const ImageStudioTool: React.FC<{ onBack: () => void }> = ({
  onBack,
}) => {
  const [files, setFiles] = useState<File[]>([]);
  const [format, setFormat] = useState<'image/webp' | 'image/jpeg' | 'image/png'>(
    'image/webp',
  );
  const [quality, setQuality] = useState(0.84);
  const [maxWidth, setMaxWidth] = useState<number>(1920);
  const [pngQuantize, setPngQuantize] = useState(true);
  const [results, setResults] = useState<ProcessedImage[]>([]);
  const [inspectItem, setInspectItem] = useState<ProcessedImage | null>(null);
  const [busy, setBusy] = useState(false);
  const [progress, setProgress] = useState<number | null>(null);
  const [status, setStatus] = useState<StatusState | null>(null);

  const resultsRef = useRef<ProcessedImage[]>([]);
  resultsRef.current = results;

  const revokeResults = (list: ProcessedImage[]) => {
    list.forEach((r) => {
      URL.revokeObjectURL(r.outUrl);
      URL.revokeObjectURL(r.origUrl);
    });
  };

  useEffect(() => {
    return () => {
      revokeResults(resultsRef.current);
    };
  }, []);

  const resetWorkspace = () => {
    revokeResults(results);
    setFiles([]);
    setResults([]);
    setProgress(null);
    setStatus(null);
  };

  const ext =
    format === 'image/webp' ? 'webp' : format === 'image/jpeg' ? 'jpg' : 'png';

  const handleFiles = async (list: FileList | File[]) => {
    const incoming = Array.from(list);
    if (files.length + incoming.length > WORKSPACE_LIMITS.MAX_BATCH_FILES) {
      setStatus({
        type: 'warning',
        message: `Batch is limited to ${WORKSPACE_LIMITS.MAX_BATCH_FILES} images.`,
      });
      return;
    }

    const valid: File[] = [];
    const errors: string[] = [];
    for (const f of incoming) {
      const check = await validateImageFile(f);
      if (!check.valid) {
        errors.push(check.reason || f.name);
        continue;
      }
      valid.push(f);
    }

    if (valid.length) {
      revokeResults(results);
      setFiles((prev) => [...prev, ...valid]);
      setResults([]);
      setStatus({
        type: errors.length ? 'warning' : 'info',
        message: errors.length
          ? `Added ${valid.length} image(s). Skipped: ${errors.join(' ')}`
          : `${files.length + valid.length} image(s) queued.`,
      });
    } else if (errors.length) {
      setStatus({ type: 'error', message: errors.join(' ') });
    }
  };

  const handleProcess = async () => {
    if (!files.length) return;
    setBusy(true);
    setProgress(5);
    revokeResults(results);
    setResults([]);
    setStatus({ type: 'info', message: 'Processing images locally...' });

    try {
      const processed: ProcessedImage[] = [];
      for (let i = 0; i < files.length; i++) {
        const file = files[i];
        const objUrl = URL.createObjectURL(file);
        try {
          const img = await new Promise<HTMLImageElement>((resolve, reject) => {
            const el = new Image();
            el.onload = () => resolve(el);
            el.onerror = () => reject(new Error(`Failed to decode ${file.name}`));
            el.src = objUrl;
          });

          const ratio =
            maxWidth > 0 && img.naturalWidth > maxWidth
              ? maxWidth / img.naturalWidth
              : 1;
          const targetW = Math.min(
            WORKSPACE_LIMITS.MAX_IMAGE_DIMENSION,
            Math.max(1, Math.round(img.naturalWidth * ratio)),
          );
          const targetH = Math.min(
            WORKSPACE_LIMITS.MAX_IMAGE_DIMENSION,
            Math.max(1, Math.round(img.naturalHeight * ratio)),
          );

          const canvas = drawImageCrisp(
            img,
            img.naturalWidth,
            img.naturalHeight,
            targetW,
            targetH,
            format === 'image/jpeg',
          );

          let blob =
            format === 'image/png' && pngQuantize
              ? await encodeCanvasToCompactPng(canvas)
              : await canvasToBlob(canvas, format, quality);

          // Keep original bytes if output is same format and grew larger without resize
          if (
            blob.size >= file.size &&
            ratio === 1 &&
            file.type === format
          ) {
            blob = file;
          }

          processed.push({
            id: `${file.name}-${Math.random().toString(36).slice(2, 6)}`,
            originalName: file.name,
            originalSize: file.size,
            origUrl: URL.createObjectURL(file),
            outBlob: blob,
            outUrl: URL.createObjectURL(blob),
            width: targetW,
            height: targetH,
          });
          setProgress(Math.round(((i + 1) / files.length) * 100));
        } finally {
          URL.revokeObjectURL(objUrl);
        }
      }

      setResults(processed);
      const totalBefore = processed.reduce((s, r) => s + r.originalSize, 0);
      const totalAfter = processed.reduce((s, r) => s + r.outBlob.size, 0);
      const saved = Math.round(((totalBefore - totalAfter) / totalBefore) * 100);
      setStatus({
        type: 'success',
        message: `Processed ${processed.length} image(s): ${formatBytes(totalBefore)} → ${formatBytes(totalAfter)} (${saved > 0 ? `${saved}% saved` : 'converted'}).`,
      });
    } catch (err) {
      setStatus({
        type: 'error',
        message: err instanceof Error ? err.message : 'Image processing failed.',
      });
    } finally {
      setBusy(false);
      setTimeout(() => setProgress(null), 1400);
    }
  };

  const downloadZip = async () => {
    const entries: ZipEntryInput[] = [];
    for (const r of results) {
      entries.push({
        name: sanitizeOutputFilename(sanitizeBaseName(r.originalName), ext),
        data: new Uint8Array(await r.outBlob.arrayBuffer()),
      });
    }
    const zip = await createZipBlob(entries);
    downloadBlob(zip, sanitizeOutputFilename(`bitsflow-images-${ext}`, 'zip'));
  };

  return (
    <div>
      <ToolHeader
        toolId="image-studio"
        categoryLabel="Image Tools"
        breadcrumbLabel="Image Studio"
        title="Image Studio"
        description="Batch resize, compress, and convert PNG, JPG, WebP, and SVG images directly in your browser."
        onBack={onBack}
        onReset={resetWorkspace}
        hasContent={files.length > 0}
      />

      <div className="rounded-xl border border-[#E5E7EB] bg-white p-5 sm:p-6 dark:border-[#253045] dark:bg-[#111827]">
        <DropZone
          accept="image/*"
          multiple
          compact={files.length > 0}
          title="Drop your images here"
          subtitle="or browse files · PNG, JPG, WebP, GIF, BMP, SVG · Up to 35 MB each"
          buttonText={files.length ? 'Add more images' : 'Browse images'}
          onFiles={handleFiles}
        />

        {files.length > 0 && (
          <>
            <div className="mt-5 flex items-center justify-between">
              <span className="tabular-meta text-[13px] font-semibold text-[#172033] dark:text-white">
                {files.length} image(s) queued
              </span>
              <button
                type="button"
                onClick={resetWorkspace}
                className="inline-flex items-center gap-1 rounded-lg border border-rose-200 bg-rose-50 px-2.5 py-1 text-[12px] font-medium text-rose-700 transition hover:bg-rose-100 dark:border-rose-900/50 dark:bg-rose-950/30 dark:text-rose-300 dark:hover:border-rose-800/70 dark:hover:bg-rose-950/60 dark:hover:text-rose-200"
              >
                <Trash2 size={13} /> Clear
              </button>
            </div>

            <div className="mt-3 grid gap-3 sm:grid-cols-3">
              <label className="rounded-lg border border-[#E5E7EB] bg-[#F7F8FA] p-3.5 dark:border-[#253045] dark:bg-[#0B1120]">
                <span className="block text-[12px] font-semibold text-[#172033] dark:text-[#E5E7EB]">
                  Target format
                </span>
                <select
                  value={format}
                  onChange={(e) =>
                    setFormat(
                      e.target.value as 'image/webp' | 'image/jpeg' | 'image/png',
                    )
                  }
                  className="mt-1.5 w-full rounded-lg border border-[#E5E7EB] bg-white px-2.5 py-2 text-[13px] text-[#172033] dark:border-[#253045] dark:bg-[#111827] dark:text-white"
                >
                  <option value="image/webp">WebP (Smallest)</option>
                  <option value="image/jpeg">JPG (Universal)</option>
                  <option value="image/png">PNG (Lossless)</option>
                </select>
              </label>

              <label className="rounded-lg border border-[#E5E7EB] bg-[#F7F8FA] p-3.5 dark:border-[#253045] dark:bg-[#0B1120]">
                <span className="block text-[12px] font-semibold text-[#172033] dark:text-[#E5E7EB]">
                  Max width (px, 0 = original)
                </span>
                <input
                  type="number"
                  min={0}
                  max={WORKSPACE_LIMITS.MAX_IMAGE_DIMENSION}
                  step={100}
                  value={maxWidth}
                  onChange={(e) =>
                    setMaxWidth(
                      Math.min(
                        WORKSPACE_LIMITS.MAX_IMAGE_DIMENSION,
                        Math.max(0, Number(e.target.value)),
                      ),
                    )
                  }
                  className="tabular-meta mt-1.5 w-full rounded-lg border border-[#E5E7EB] bg-white px-2.5 py-2 text-[13px] text-[#172033] dark:border-[#253045] dark:bg-[#111827] dark:text-white"
                />
              </label>

              <div className="rounded-lg border border-[#E5E7EB] bg-[#F7F8FA] p-3.5 dark:border-[#253045] dark:bg-[#0B1120]">
                {format === 'image/png' ? (
                  <label className="flex cursor-pointer items-center gap-2 text-[12.5px] font-semibold text-[#172033] dark:text-[#E5E7EB]">
                    <input
                      type="checkbox"
                      checked={pngQuantize}
                      onChange={(e) => setPngQuantize(e.target.checked)}
                      className="h-4 w-4 accent-[#5146E5]"
                    />
                    Smart 256-color PNG compression
                  </label>
                ) : (
                  <label className="block">
                    <span className="tabular-meta block text-[12px] font-semibold text-[#172033] dark:text-[#E5E7EB]">
                      Quality ({Math.round(quality * 100)}%)
                    </span>
                    <input
                      type="range"
                      min={0.3}
                      max={1}
                      step={0.04}
                      value={quality}
                      onChange={(e) => setQuality(Number(e.target.value))}
                      className="mt-3 w-full accent-[#5146E5]"
                    />
                  </label>
                )}
              </div>
            </div>
          </>
        )}

        <div className="mt-6 flex flex-wrap items-center justify-between gap-3 border-t border-[#E5E7EB] pt-5 dark:border-[#253045]">
          <div className="text-[13px] text-[#667085] dark:text-[#9CA3AF]">
            {files.length
              ? `Ready to optimize ${files.length} image(s).`
              : 'Select 1 or more images above to optimize or convert.'}
          </div>
          <div className="flex flex-wrap gap-2.5">
            {results.length > 1 && (
              <button
                type="button"
                onClick={downloadZip}
                className="inline-flex items-center gap-2 rounded-lg border border-[#E5E7EB] bg-white px-4 py-2.5 text-[14px] font-medium text-[#172033] transition hover:bg-[#F7F8FA] dark:border-[#253045] dark:bg-[#0B1120] dark:text-white dark:hover:border-[#3B4963] dark:hover:bg-[#1A2234]"
              >
                <Archive size={16} />
                Download ZIP
              </button>
            )}
            <button
              type="button"
              disabled={!files.length || busy}
              onClick={handleProcess}
              className="inline-flex items-center gap-2 rounded-lg bg-[#5146E5] px-5 py-2.5 text-[14px] font-medium text-white transition hover:bg-[#4338CA] disabled:cursor-not-allowed disabled:opacity-45"
            >
              <SlidersHorizontal size={16} />
              {busy ? 'Processing...' : 'Optimize Images'}
            </button>
          </div>
        </div>

        <StatusBanner status={status} progress={progress} />

        {results.length > 0 && (
          <div className="mt-5 space-y-2">
            {results.map((r) => {
              const diff = Math.round(
                ((r.originalSize - r.outBlob.size) / r.originalSize) * 100,
              );
              const outFilename = sanitizeOutputFilename(
                sanitizeBaseName(r.originalName),
                ext,
              );
              return (
                <div
                  key={r.id}
                  className="flex items-center justify-between gap-3 rounded-lg border border-[#E5E7EB] bg-[#F7F8FA] p-3 dark:border-[#253045] dark:bg-[#0B1120]"
                >
                  <div className="flex min-w-0 items-center gap-3">
                    <img
                      src={r.outUrl}
                      alt={r.originalName}
                      className="h-11 w-11 shrink-0 rounded border border-[#E5E7EB] bg-white object-cover dark:border-[#253045]"
                    />
                    <div className="min-w-0">
                      <div className="truncate text-[13px] font-semibold text-[#172033] dark:text-white">
                        {outFilename}
                      </div>
                      <div className="tabular-meta text-[12px] text-[#667085] dark:text-[#9CA3AF]">
                        {r.width}×{r.height} · {formatBytes(r.originalSize)} →{' '}
                        <span className="font-medium text-[#15966A]">
                          {formatBytes(r.outBlob.size)}
                        </span>{' '}
                        {diff > 0 && (
                          <span className="text-[#15966A]">(-{diff}%)</span>
                        )}
                      </div>
                    </div>
                  </div>
                  <div className="flex shrink-0 items-center gap-1.5">
                    <button
                      type="button"
                      onClick={() => setInspectItem(r)}
                      className="inline-flex items-center gap-1 rounded-lg border border-[#E5E7EB] bg-white px-2.5 py-1.5 text-[12px] font-medium text-[#172033] transition hover:bg-[#F7F8FA] dark:border-[#253045] dark:bg-[#111827] dark:text-white dark:hover:border-[#3B4963] dark:hover:bg-[#1A2234]"
                    >
                      <Eye size={14} /> Compare
                    </button>
                    <button
                      type="button"
                      onClick={() => downloadBlob(r.outBlob, outFilename)}
                      className="inline-flex items-center gap-1.5 rounded-lg border border-[#E5E7EB] bg-white px-3 py-1.5 text-[12px] font-medium text-[#172033] transition hover:bg-[#F7F8FA] dark:border-[#253045] dark:bg-[#111827] dark:text-white dark:hover:border-[#3B4963] dark:hover:bg-[#1A2234]"
                    >
                      <Download size={14} /> Download
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>

      {inspectItem && (
        <div
          role="dialog"
          aria-modal="true"
          className="fixed inset-0 z-50 flex items-center justify-center bg-[#0B1120]/70 p-4 backdrop-blur-[2px]"
          onClick={() => setInspectItem(null)}
        >
          <div
            className="w-full max-w-4xl rounded-xl border border-[#E5E7EB] bg-white p-5 shadow-2xl dark:border-[#253045] dark:bg-[#111827]"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="mb-4 flex items-center justify-between">
              <h3 className="truncate text-[15px] font-semibold text-[#172033] dark:text-white">
                Compare: {inspectItem.originalName}
              </h3>
              <button
                type="button"
                onClick={() => setInspectItem(null)}
                className="rounded-lg border border-[#E5E7EB] p-1.5 text-[#667085] transition hover:bg-[#F7F8FA] hover:text-[#172033] dark:border-[#253045] dark:text-[#9CA3AF] dark:hover:bg-[#1A2234] dark:hover:text-white"
              >
                <X size={16} />
              </button>
            </div>
            <div className="grid gap-4 sm:grid-cols-2">
              <div className="rounded-lg border border-[#E5E7EB] bg-[#F7F8FA] p-3 dark:border-[#253045] dark:bg-[#0B1120]">
                <div className="tabular-meta mb-2 text-[12px] font-semibold text-[#172033] dark:text-white">
                  Original ({formatBytes(inspectItem.originalSize)})
                </div>
                <img
                  src={inspectItem.origUrl}
                  alt="Original"
                  className="max-h-72 w-full rounded bg-white object-contain dark:bg-[#111827]"
                />
              </div>
              <div className="rounded-lg border border-emerald-200 bg-emerald-50/40 p-3 dark:border-emerald-900/60 dark:bg-emerald-950/20">
                <div className="tabular-meta mb-2 text-[12px] font-semibold text-[#15966A] dark:text-emerald-300">
                  Optimized ({formatBytes(inspectItem.outBlob.size)} · {inspectItem.width}×{inspectItem.height}px)
                </div>
                <img
                  src={inspectItem.outUrl}
                  alt="Optimized"
                  className="max-h-72 w-full rounded bg-white object-contain dark:bg-[#111827]"
                />
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
