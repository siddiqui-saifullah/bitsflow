import React, { useEffect, useRef, useState } from 'react';
import { PDFDocument, PageSizes } from 'pdf-lib';
import { ArrowDown, ArrowUp, Download, Eye, FileImage, Trash2, X } from 'lucide-react';
import { ChainWorkflowBar } from '../components/ChainWorkflowBar';
import { DropZone } from '../components/DropZone';
import { PdfPreviewModal, PdfPreviewTarget } from '../components/PdfPreviewModal';
import { StatusBanner, StatusState } from '../components/StatusBanner';
import { ToolHeader } from '../components/ToolHeader';
import { validateImageFile } from '../utils/fileValidation';
import {
  downloadBlob,
  formatBytes,
  sanitizeOutputFilename,
} from '../utils/format';
import { WORKSPACE_LIMITS } from '../utils/limits';
import { useStagedToolFiles } from '../utils/toolChain';

interface ImageItem {
  id: string;
  file: File;
  previewUrl: string;
}

type PageSizeOption = 'fit' | 'a4' | 'letter';

async function fileToPdfImageBytes(
  file: File,
): Promise<{ bytes: Uint8Array; isJpeg: boolean }> {
  if (file.type === 'image/jpeg' || /\.jpe?g$/i.test(file.name)) {
    return { bytes: new Uint8Array(await file.arrayBuffer()), isJpeg: true };
  }
  if (file.type === 'image/png' || /\.png$/i.test(file.name)) {
    return { bytes: new Uint8Array(await file.arrayBuffer()), isJpeg: false };
  }
  const url = URL.createObjectURL(file);
  try {
    const img = await new Promise<HTMLImageElement>((resolve, reject) => {
      const el = new Image();
      el.onload = () => resolve(el);
      el.onerror = () => reject(new Error(`Could not decode ${file.name}`));
      el.src = url;
    });
    const canvas = document.createElement('canvas');
    canvas.width = Math.min(
      WORKSPACE_LIMITS.MAX_IMAGE_DIMENSION,
      img.naturalWidth || 1200,
    );
    canvas.height = Math.min(
      WORKSPACE_LIMITS.MAX_IMAGE_DIMENSION,
      img.naturalHeight || 900,
    );
    const ctx = canvas.getContext('2d');
    if (!ctx) throw new Error('Canvas 2D context unavailable');
    ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
    const pngBlob = await new Promise<Blob>((resolve, reject) => {
      canvas.toBlob(
        (b) => (b ? resolve(b) : reject(new Error('PNG encoding failed'))),
        'image/png',
      );
    });
    return { bytes: new Uint8Array(await pngBlob.arrayBuffer()), isJpeg: false };
  } finally {
    URL.revokeObjectURL(url);
  }
}

export const ImagesToPdfTool: React.FC<{ onBack: () => void }> = ({
  onBack,
}) => {
  const [items, setItems] = useState<ImageItem[]>([]);
  const [pageSize, setPageSize] = useState<PageSizeOption>('a4');
  const [margin, setMargin] = useState<number>(24);
  const [outputName, setOutputName] = useState('images-document.pdf');
  const [busy, setBusy] = useState(false);
  const [progress, setProgress] = useState<number | null>(null);
  const [status, setStatus] = useState<StatusState | null>(null);
  const [builtResult, setBuiltResult] = useState<{
    blob: Blob;
    bytes: ArrayBuffer;
    filename: string;
    pageCount: number;
  } | null>(null);
  const [previewTarget, setPreviewTarget] = useState<PdfPreviewTarget | null>(
    null,
  );

  const itemsRef = useRef<ImageItem[]>([]);
  itemsRef.current = items;

  useEffect(() => {
    return () => {
      itemsRef.current.forEach((it) => URL.revokeObjectURL(it.previewUrl));
    };
  }, []);

  const resetWorkspace = () => {
    items.forEach((it) => URL.revokeObjectURL(it.previewUrl));
    setItems([]);
    setBuiltResult(null);
    setPreviewTarget(null);
    setProgress(null);
    setStatus(null);
  };

  const addImages = async (list: FileList | File[]) => {
    const incoming = Array.from(list);
    if (items.length + incoming.length > WORKSPACE_LIMITS.MAX_BATCH_FILES) {
      setStatus({
        type: 'warning',
        message: `Batch is limited to ${WORKSPACE_LIMITS.MAX_BATCH_FILES} images.`,
      });
      return;
    }

    const valid: ImageItem[] = [];
    const errors: string[] = [];
    for (const file of incoming) {
      const check = await validateImageFile(file);
      if (!check.valid) {
        errors.push(check.reason || file.name);
        continue;
      }
      valid.push({
        id: `${file.name}-${file.lastModified}-${Math.random().toString(36).slice(2, 6)}`,
        file,
        previewUrl: URL.createObjectURL(file),
      });
    }

    if (valid.length) {
      setItems((prev) => [...prev, ...valid]);
      setStatus(
        errors.length
          ? {
              type: 'warning',
              message: `Added ${valid.length} image(s). Skipped: ${errors.join(' ')}`,
            }
          : null,
      );
    } else if (errors.length) {
      setStatus({ type: 'error', message: errors.join(' ') });
    }
  };

  useStagedToolFiles('img-to-pdf', (incoming) => {
    void addImages(incoming);
  });

  const removeItem = (id: string) => {
    setItems((prev) => {
      const target = prev.find((x) => x.id === id);
      if (target) URL.revokeObjectURL(target.previewUrl);
      return prev.filter((x) => x.id !== id);
    });
  };

  const move = (from: number, to: number) => {
    if (to < 0 || to >= items.length) return;
    setItems((prev) => {
      const next = [...prev];
      const [moved] = next.splice(from, 1);
      next.splice(to, 0, moved);
      return next;
    });
  };

  const handleBuild = async () => {
    if (!items.length) return;
    setBusy(true);
    setProgress(8);
    setStatus({ type: 'info', message: 'Creating PDF from images...' });

    try {
      const doc = await PDFDocument.create();
      doc.setCreator('BitsFlow by Grawity');

      for (let i = 0; i < items.length; i++) {
        const item = items[i];
        const { bytes, isJpeg } = await fileToPdfImageBytes(item.file);
        const embedded = isJpeg
          ? await doc.embedJpg(bytes)
          : await doc.embedPng(bytes);

        if (pageSize === 'fit') {
          const page = doc.addPage([
            embedded.width + margin * 2,
            embedded.height + margin * 2,
          ]);
          page.drawImage(embedded, {
            x: margin,
            y: margin,
            width: embedded.width,
            height: embedded.height,
          });
        } else {
          const [baseW, baseH] =
            pageSize === 'a4' ? PageSizes.A4 : PageSizes.Letter;
          const isLandscape = embedded.width > embedded.height;
          const targetW = isLandscape ? baseH : baseW;
          const targetH = isLandscape ? baseW : baseH;
          const page = doc.addPage([targetW, targetH]);
          const availW = Math.max(40, targetW - margin * 2);
          const availH = Math.max(40, targetH - margin * 2);
          const scale = Math.min(availW / embedded.width, availH / embedded.height);
          const drawW = embedded.width * scale;
          const drawH = embedded.height * scale;
          page.drawImage(embedded, {
            x: (targetW - drawW) / 2,
            y: (targetH - drawH) / 2,
            width: drawW,
            height: drawH,
          });
        }

        setProgress(Math.round(((i + 1) / items.length) * 90));
      }

      const outBytes = await doc.save();
      const buffer = new Uint8Array(outBytes).buffer;
      const safeName = sanitizeOutputFilename(
        outputName,
        'pdf',
        'images-document',
      );
      const blob = new Blob([buffer], { type: 'application/pdf' });
      downloadBlob(blob, safeName);
      setBuiltResult({
        blob,
        bytes: buffer,
        filename: safeName,
        pageCount: doc.getPageCount(),
      });
      setProgress(100);
      setStatus({
        type: 'success',
        message: `Downloaded ${safeName} from ${items.length} image(s) (${formatBytes(blob.size)}).`,
      });
    } catch (err) {
      setStatus({
        type: 'error',
        message: err instanceof Error ? err.message : 'Failed to create PDF.',
      });
    } finally {
      setBusy(false);
      setTimeout(() => setProgress(null), 1400);
    }
  };

  return (
    <div>
      <ToolHeader
        toolId="img-to-pdf"
        categoryLabel="PDF Tools"
        breadcrumbLabel="Images to PDF"
        title="Images to PDF"
        description="Convert PNG, JPG, WebP, or SVG images into a single A4, Letter, or auto-fit PDF document."
        onBack={onBack}
        onReset={resetWorkspace}
        hasContent={items.length > 0}
      />

      <div className="rounded-xl border border-[#E5E7EB] bg-white p-5 sm:p-6 dark:border-[#23283B] dark:bg-[#131620]">
        <DropZone
          accept="image/*"
          multiple
          compact={items.length > 0}
          title="Drop your images here"
          subtitle="or browse files · PNG, JPG, WebP, GIF, BMP, SVG · Up to 35 MB per image"
          buttonText={items.length ? 'Add more images' : 'Browse images'}
          onFiles={addImages}
        />

        {items.length > 0 && (
          <>
            <div className="mt-5 mb-2.5 flex items-center justify-between">
              <span className="tabular-meta text-[13px] font-semibold text-[#172033] dark:text-white">
                {items.length} image(s) queued
              </span>
              <button
                type="button"
                onClick={resetWorkspace}
                className="inline-flex items-center gap-1 rounded-lg border border-rose-200 bg-rose-50 px-2.5 py-1 text-[12px] font-medium text-rose-700 transition hover:bg-rose-100 dark:border-rose-900/50 dark:bg-rose-950/30 dark:text-rose-300 dark:hover:border-rose-800/70 dark:hover:bg-rose-950/60 dark:hover:text-rose-200"
              >
                <Trash2 size={13} /> Clear
              </button>
            </div>

            <div className="space-y-2">
              {items.map((item, idx) => (
                <div
                  key={item.id}
                  className="flex items-center justify-between gap-3 rounded-lg border border-[#E5E7EB] bg-[#F7F8FA] p-2.5 dark:border-[#23283B] dark:bg-[#090B10]"
                >
                  <div className="flex min-w-0 items-center gap-3">
                    <img
                      src={item.previewUrl}
                      alt={item.file.name}
                      className="h-11 w-11 shrink-0 rounded border border-[#E5E7EB] bg-white object-cover dark:border-[#23283B]"
                    />
                    <div className="min-w-0">
                      <div className="truncate text-[13px] font-medium text-[#172033] dark:text-white">
                        {item.file.name}
                      </div>
                      <div className="tabular-meta text-[12px] text-[#667085] dark:text-[#A1AAC0]">
                        {formatBytes(item.file.size)}
                      </div>
                    </div>
                  </div>
                  <div className="flex items-center gap-1">
                    <button
                      type="button"
                      disabled={idx === 0}
                      onClick={() => move(idx, idx - 1)}
                      aria-label="Move image up"
                      className="rounded-lg border border-[#E5E7EB] bg-white p-1.5 text-[#667085] transition hover:bg-[#F7F8FA] hover:text-[#172033] disabled:opacity-30 dark:border-[#23283B] dark:bg-[#131620] dark:text-[#A1AAC0] dark:hover:bg-[#1B2030] dark:hover:text-white"
                    >
                      <ArrowUp size={14} />
                    </button>
                    <button
                      type="button"
                      disabled={idx === items.length - 1}
                      onClick={() => move(idx, idx + 1)}
                      aria-label="Move image down"
                      className="rounded-lg border border-[#E5E7EB] bg-white p-1.5 text-[#667085] transition hover:bg-[#F7F8FA] hover:text-[#172033] disabled:opacity-30 dark:border-[#23283B] dark:bg-[#131620] dark:text-[#A1AAC0] dark:hover:bg-[#1B2030] dark:hover:text-white"
                    >
                      <ArrowDown size={14} />
                    </button>
                    <button
                      type="button"
                      onClick={() => removeItem(item.id)}
                      aria-label={`Remove ${item.file.name}`}
                      className="rounded-lg border border-rose-200 bg-rose-50 p-1.5 text-rose-700 transition hover:bg-rose-100 dark:border-rose-900/50 dark:bg-rose-950/30 dark:text-rose-300 dark:hover:bg-rose-950/60 dark:hover:text-rose-200"
                    >
                      <X size={14} />
                    </button>
                  </div>
                </div>
              ))}
            </div>

            <div className="mt-5 grid gap-3 sm:grid-cols-3">
              <label className="rounded-lg border border-[#E5E7EB] bg-[#F7F8FA] p-3.5 dark:border-[#23283B] dark:bg-[#090B10]">
                <span className="block text-[12px] font-semibold text-[#172033] dark:text-[#E5E7EB]">
                  Page size
                </span>
                <select
                  value={pageSize}
                  onChange={(e) => setPageSize(e.target.value as PageSizeOption)}
                  className="mt-1.5 w-full rounded-lg border border-[#E5E7EB] bg-white px-2.5 py-2 text-[13px] text-[#172033] dark:border-[#23283B] dark:bg-[#131620] dark:text-white"
                >
                  <option value="a4">A4 (Auto orientation)</option>
                  <option value="letter">US Letter (Auto orientation)</option>
                  <option value="fit">Fit page to image dimensions</option>
                </select>
              </label>

              <label className="rounded-lg border border-[#E5E7EB] bg-[#F7F8FA] p-3.5 dark:border-[#23283B] dark:bg-[#090B10]">
                <span className="block text-[12px] font-semibold text-[#172033] dark:text-[#E5E7EB]">
                  Page margin
                </span>
                <select
                  value={margin}
                  onChange={(e) => setMargin(Number(e.target.value))}
                  className="mt-1.5 w-full rounded-lg border border-[#E5E7EB] bg-white px-2.5 py-2 text-[13px] text-[#172033] dark:border-[#23283B] dark:bg-[#131620] dark:text-white"
                >
                  <option value={0}>No margin (0 pt)</option>
                  <option value={24}>Small (24 pt)</option>
                  <option value={48}>Standard (48 pt)</option>
                </select>
              </label>

              <label className="rounded-lg border border-[#E5E7EB] bg-[#F7F8FA] p-3.5 dark:border-[#23283B] dark:bg-[#090B10]">
                <span className="block text-[12px] font-semibold text-[#172033] dark:text-[#E5E7EB]">
                  Output filename
                </span>
                <input
                  type="text"
                  value={outputName}
                  onChange={(e) => setOutputName(e.target.value)}
                  className="mt-1.5 w-full rounded-lg border border-[#E5E7EB] bg-white px-2.5 py-2 text-[13px] text-[#172033] dark:border-[#23283B] dark:bg-[#131620] dark:text-white"
                />
              </label>
            </div>
          </>
        )}

        <div className="mt-6 flex flex-col items-stretch justify-between gap-3 border-t border-[#E5E7EB] pt-5 sm:flex-row sm:items-center dark:border-[#23283B]">
          <div className="text-[13px] text-[#667085] dark:text-[#A1AAC0]">
            {items.length
              ? `Ready to generate PDF from ${items.length} image(s).`
              : 'Select at least 1 image above to create a PDF.'}
          </div>
          <button
            type="button"
            disabled={!items.length || busy}
            onClick={handleBuild}
            className="inline-flex items-center justify-center gap-2 rounded-lg bg-[#5146E5] px-5 py-2.5 text-[14px] font-medium text-white transition hover:bg-[#4338CA] disabled:cursor-not-allowed disabled:opacity-45"
          >
            <FileImage size={16} />
            {busy ? 'Creating PDF...' : 'Create PDF'}
          </button>
        </div>

        <StatusBanner status={status} progress={progress} />

        {builtResult && (
          <>
            <div className="mt-4 flex flex-wrap items-center justify-between gap-2 rounded-lg border border-emerald-200 bg-emerald-50/70 p-3.5 dark:border-emerald-900/60 dark:bg-emerald-950/30">
              <span className="tabular-meta text-[13px] font-medium text-[#116E4F] dark:text-emerald-200">
                {builtResult.filename} ({builtResult.pageCount} pages ·{' '}
                {formatBytes(builtResult.blob.size)})
              </span>
              <div className="flex flex-wrap gap-2">
                <button
                  type="button"
                  onClick={() =>
                    setPreviewTarget({
                      name: builtResult.filename,
                      bytes: builtResult.bytes,
                      sizeBytes: builtResult.blob.size,
                      onDownload: () =>
                        downloadBlob(builtResult.blob, builtResult.filename),
                    })
                  }
                  className="inline-flex items-center gap-1.5 rounded-lg border border-emerald-300 bg-white px-3 py-1.5 text-[12px] font-medium text-[#116E4F] transition hover:bg-emerald-50 dark:border-emerald-800 dark:bg-[#131620] dark:text-emerald-200 dark:hover:bg-[#1B2030]"
                >
                  <Eye size={14} /> Preview PDF
                </button>
                <button
                  type="button"
                  onClick={() =>
                    downloadBlob(builtResult.blob, builtResult.filename)
                  }
                  className="inline-flex items-center gap-1.5 rounded-lg bg-emerald-600 px-3.5 py-1.5 text-[12px] font-medium text-white transition hover:bg-emerald-700"
                >
                  <Download size={14} /> Download again
                </button>
              </div>
            </div>
            <ChainWorkflowBar
              sourceLabel="Images to PDF"
              buildFiles={() => [
                new File([builtResult.blob], builtResult.filename, {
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
      </div>

      <PdfPreviewModal
        target={previewTarget}
        onClose={() => setPreviewTarget(null)}
      />
    </div>
  );
};
