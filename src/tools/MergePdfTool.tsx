import React, { useMemo, useState } from 'react';
import { PDFDocument, PageSizes, StandardFonts, degrees, rgb } from 'pdf-lib';
import {
  ArrowDown,
  ArrowDownUp,
  ArrowUp,
  ArrowUpDown,
  CheckCircle2,
  Download,
  Eye,
  GripVertical,
  Layers,
  RotateCw,
  Trash2,
  X,
} from 'lucide-react';
import { ChainWorkflowBar } from '../components/ChainWorkflowBar';
import { DropZone } from '../components/DropZone';
import { PdfPreviewModal, PdfPreviewTarget } from '../components/PdfPreviewModal';
import { StatusBanner, StatusState } from '../components/StatusBanner';
import { ToolHeader } from '../components/ToolHeader';
import { validatePdfFile } from '../utils/fileValidation';
import {
  downloadBlob,
  formatBytes,
  sanitizeOutputFilename,
} from '../utils/format';
import { WORKSPACE_LIMITS } from '../utils/limits';
import {
  friendlyPdfError,
  getPdfJsDoc,
  loadPdfLibDoc,
  parseSingleRangeList,
  renderPageToDataUrl,
} from '../utils/pdfUtils';

interface MergeItem {
  id: string;
  file: File;
  bytes: ArrayBuffer;
  pageCount: number;
  thumbnailUrl?: string;
  pageRange: string;
  rotation: 0 | 90 | 180 | 270;
}

interface MergedResult {
  blob: Blob;
  bytes: ArrayBuffer;
  filename: string;
  pageCount: number;
}

type NormalizeMode = 'original' | 'a4' | 'letter';

export const MergePdfTool: React.FC<{ onBack: () => void }> = ({ onBack }) => {
  const [items, setItems] = useState<MergeItem[]>([]);
  const [busy, setBusy] = useState(false);
  const [progress, setProgress] = useState<number | null>(null);
  const [status, setStatus] = useState<StatusState | null>(null);
  const [dragIdx, setDragIdx] = useState<number | null>(null);
  const [dragOverIdx, setDragOverIdx] = useState<number | null>(null);

  const [outputName, setOutputName] = useState('merged-document.pdf');
  const [normalizeSize, setNormalizeSize] = useState<NormalizeMode>('original');
  const [addPageNumbers, setAddPageNumbers] = useState(false);
  const [previewTarget, setPreviewTarget] = useState<PdfPreviewTarget | null>(null);
  const [mergedResult, setMergedResult] = useState<MergedResult | null>(null);

  const clearMergedResult = () => setMergedResult(null);

  const resetWorkspace = () => {
    setItems([]);
    setProgress(null);
    setStatus(null);
    setPreviewTarget(null);
    setMergedResult(null);
    setDragIdx(null);
    setDragOverIdx(null);
  };

  const renderFirstPageThumb = async (itemId: string, bytes: ArrayBuffer) => {
    let proxy: Awaited<ReturnType<typeof getPdfJsDoc>> | null = null;
    try {
      proxy = await getPdfJsDoc(bytes);
      const url = await renderPageToDataUrl(proxy, 1, 0.35, 'image/jpeg', 0.8);
      setItems((prev) =>
        prev.map((x) => (x.id === itemId ? { ...x, thumbnailUrl: url } : x)),
      );
    } catch {
      // Leave fallback PDF badge if thumbnail render fails
    } finally {
      if (proxy) await proxy.destroy().catch(() => {});
    }
  };

  const handleAddFiles = async (fileList: FileList | File[]) => {
    const incoming = Array.from(fileList);
    if (items.length + incoming.length > WORKSPACE_LIMITS.MAX_BATCH_FILES) {
      setStatus({
        type: 'warning',
        message: `Queue is limited to ${WORKSPACE_LIMITS.MAX_BATCH_FILES} PDF files per merge.`,
      });
      return;
    }

    const added: MergeItem[] = [];
    const skipped: string[] = [];

    for (const file of incoming) {
      const check = await validatePdfFile(file);
      if (!check.valid) {
        skipped.push(check.reason || file.name);
        continue;
      }
      const duplicate = [...items, ...added].some(
        (x) =>
          x.file.name === file.name &&
          x.file.size === file.size &&
          x.file.lastModified === file.lastModified,
      );
      if (duplicate) {
        skipped.push(`"${file.name}" is already in the queue.`);
        continue;
      }

      try {
        const bytes = await file.arrayBuffer();
        const doc = await loadPdfLibDoc(bytes);
        const pageCount = doc.getPageCount();
        const id = `${file.name}-${file.lastModified}-${Math.random().toString(36).slice(2, 7)}`;

        added.push({
          id,
          file,
          bytes,
          pageCount,
          pageRange: '',
          rotation: 0,
        });
      } catch (err) {
        skipped.push(`${file.name}: ${friendlyPdfError(err)}`);
      }
    }

    if (added.length) {
      clearMergedResult();
      setItems((prev) => [...prev, ...added]);
      for (const item of added) {
        void renderFirstPageThumb(item.id, item.bytes);
      }
      setStatus(
        skipped.length
          ? {
              type: 'warning',
              message: `Added ${added.length} file(s). Skipped: ${skipped.join(' ')}`,
            }
          : null,
      );
    } else if (skipped.length) {
      setStatus({ type: 'warning', message: skipped.join(' ') });
    }
  };

  const moveItem = (from: number, to: number) => {
    if (
      from === to ||
      from < 0 ||
      to < 0 ||
      from >= items.length ||
      to >= items.length
    ) {
      return;
    }
    clearMergedResult();
    setItems((prev) => {
      const next = [...prev];
      const [moved] = next.splice(from, 1);
      next.splice(to, 0, moved);
      return next;
    });
  };

  const openPdfPreview = (
    name: string,
    bytes: ArrayBuffer,
    sizeBytes: number,
    rotation = 0,
    onDownload?: () => void,
  ) => {
    setPreviewTarget({ name, bytes, sizeBytes, rotation, onDownload });
  };

  const rangeEvaluation = useMemo(() => {
    const map = new Map<string, { selectedCount: number; error: string | null }>();
    let totalSelected = 0;
    let hasError = false;
    for (const item of items) {
      try {
        const indices = parseSingleRangeList(item.pageRange, item.pageCount);
        map.set(item.id, { selectedCount: indices.length, error: null });
        totalSelected += indices.length;
      } catch (err) {
        hasError = true;
        map.set(item.id, {
          selectedCount: 0,
          error: err instanceof Error ? err.message : 'Invalid page range.',
        });
      }
    }
    return { map, totalSelected, hasError };
  }, [items]);

  const handleMerge = async () => {
    if (busy || items.length < 2 || rangeEvaluation.hasError) return;
    setBusy(true);
    setProgress(8);
    setMergedResult(null);
    setStatus({ type: 'info', message: 'Merging PDFs locally...' });

    try {
      const merged = await PDFDocument.create();
      merged.setCreator('BitsFlow by Grawity');
      merged.setProducer('BitsFlow PDF Engine');

      for (let i = 0; i < items.length; i++) {
        const item = items[i];
        setStatus({
          type: 'info',
          message: `Processing ${i + 1} of ${items.length}: ${item.file.name}`,
        });
        const src = await loadPdfLibDoc(item.bytes);
        const indices = parseSingleRangeList(item.pageRange, item.pageCount);

        if (merged.getPageCount() + indices.length > WORKSPACE_LIMITS.MAX_PDF_PAGES) {
          throw new Error(
            `Combined document exceeds the ${WORKSPACE_LIMITS.MAX_PDF_PAGES}-page browser safety limit.`,
          );
        }

        if (normalizeSize === 'original') {
          const copied = await merged.copyPages(src, indices);
          for (const page of copied) {
            if (item.rotation !== 0) {
              const currentAngle = page.getRotation().angle;
              page.setRotation(degrees((currentAngle + item.rotation) % 360));
            }
            merged.addPage(page);
          }
        } else {
          const targetSize =
            normalizeSize === 'a4' ? PageSizes.A4 : PageSizes.Letter;
          for (const idx of indices) {
            const srcPage = src.getPage(idx);
            const [embedded] = await merged.embedPages([srcPage]);
            const outPage = merged.addPage(targetSize);
            const [targetW, targetH] = targetSize;
            const scale = Math.min(
              targetW / embedded.width,
              targetH / embedded.height,
            );
            const drawW = embedded.width * scale;
            const drawH = embedded.height * scale;
            outPage.drawPage(embedded, {
              x: (targetW - drawW) / 2,
              y: (targetH - drawH) / 2,
              width: drawW,
              height: drawH,
            });
            if (item.rotation !== 0) {
              outPage.setRotation(degrees(item.rotation));
            }
          }
        }

        setProgress(Math.round(((i + 1) / items.length) * 84));
      }

      if (addPageNumbers) {
        const font = await merged.embedFont(StandardFonts.Helvetica);
        const total = merged.getPageCount();
        merged.getPages().forEach((page, idx) => {
          const { width } = page.getSize();
          const label = `${idx + 1} / ${total}`;
          const textWidth = font.widthOfTextAtSize(label, 9);
          page.drawText(label, {
            x: (width - textWidth) / 2,
            y: 18,
            size: 9,
            font,
            color: rgb(0.35, 0.4, 0.48),
          });
        });
      }

      const rawBytes = await merged.save();
      const buffer = new Uint8Array(rawBytes).buffer;
      const safeName = sanitizeOutputFilename(
        outputName,
        'pdf',
        'merged-document',
      );
      const blob = new Blob([buffer], { type: 'application/pdf' });
      const totalOutPages = merged.getPageCount();
      downloadBlob(blob, safeName);

      setMergedResult({
        blob,
        bytes: buffer,
        filename: safeName,
        pageCount: totalOutPages,
      });
      setProgress(100);
      setStatus({
        type: 'success',
        message: `Merged ${safeName} (${totalOutPages} pages · ${formatBytes(blob.size)}) directly in your browser.`,
      });
    } catch (err) {
      setStatus({ type: 'error', message: friendlyPdfError(err) });
    } finally {
      setBusy(false);
      setTimeout(() => setProgress(null), 1500);
    }
  };

  const totalSize = items.reduce((sum, x) => sum + x.file.size, 0);
  const totalPages = items.reduce((sum, x) => sum + x.pageCount, 0);

  return (
    <div>
      <ToolHeader
        toolId="merge"
        categoryLabel="PDF Tools"
        breadcrumbLabel="Merge"
        title="Merge PDF"
        description="Combine multiple PDFs in order, filter page ranges per file, rotate documents, and normalize page sizes."
        onBack={onBack}
        onReset={resetWorkspace}
        hasContent={items.length > 0}
      />

      <div className="rounded-xl border border-[#E5E7EB] bg-white p-5 sm:p-6 dark:border-[#23283B] dark:bg-[#131620]">
        <DropZone
          accept="application/pdf,.pdf"
          multiple
          compact={items.length > 0}
          title="Drop your PDF files here"
          subtitle="Select 2 or more PDFs · Up to 150 MB per file · Drag rows below to reorder"
          buttonText={items.length ? 'Add more PDFs' : 'Browse PDF files'}
          onFiles={handleAddFiles}
        />

        {items.length > 0 && (
          <>
            <div className="mt-6 mb-3 flex flex-wrap items-center justify-between gap-2">
              <div className="text-[14px] font-semibold text-[#172033] dark:text-white">
                Document queue{' '}
                <span className="tabular-meta ml-1.5 text-[13px] font-normal text-[#667085] dark:text-[#A1AAC0]">
                  {items.length} file{items.length === 1 ? '' : 's'} ·{' '}
                  {rangeEvaluation.totalSelected !== totalPages
                    ? `${rangeEvaluation.totalSelected} of ${totalPages}`
                    : totalPages}{' '}
                  pages · {formatBytes(totalSize)}
                </span>
              </div>
              <div className="flex flex-wrap items-center gap-1.5">
                <button
                  type="button"
                  onClick={() => {
                    clearMergedResult();
                    setItems((prev) =>
                      [...prev].sort((a, b) =>
                        a.file.name.localeCompare(b.file.name),
                      ),
                    );
                  }}
                  className="inline-flex items-center gap-1 rounded-lg border border-[#E5E7EB] bg-white px-2.5 py-1.5 text-[12px] font-medium text-[#172033] transition hover:bg-[#F7F8FA] dark:border-[#23283B] dark:bg-[#090B10] dark:text-[#E5E7EB] dark:hover:border-[#3B4963] dark:hover:bg-[#1B2030] dark:hover:text-white"
                >
                  <ArrowDownUp size={13} /> Sort A–Z
                </button>
                <button
                  type="button"
                  onClick={() => {
                    clearMergedResult();
                    setItems((prev) => [...prev].reverse());
                  }}
                  className="inline-flex items-center gap-1 rounded-lg border border-[#E5E7EB] bg-white px-2.5 py-1.5 text-[12px] font-medium text-[#172033] transition hover:bg-[#F7F8FA] dark:border-[#23283B] dark:bg-[#090B10] dark:text-[#E5E7EB] dark:hover:border-[#3B4963] dark:hover:bg-[#1B2030] dark:hover:text-white"
                >
                  <ArrowUpDown size={13} /> Reverse
                </button>
                <button
                  type="button"
                  onClick={resetWorkspace}
                  className="inline-flex items-center gap-1 rounded-lg border border-rose-200 bg-rose-50 px-2.5 py-1.5 text-[12px] font-medium text-rose-700 transition hover:bg-rose-100 dark:border-rose-900/50 dark:bg-rose-950/30 dark:text-rose-300 dark:hover:border-rose-800/70 dark:hover:bg-rose-950/60 dark:hover:text-rose-200"
                >
                  <Trash2 size={13} /> Clear all
                </button>
              </div>
            </div>

            <div className="space-y-2.5">
              {items.map((item, idx) => {
                const rangeInfo = rangeEvaluation.map.get(item.id);
                const isDropTarget =
                  dragOverIdx === idx && dragIdx !== null && dragIdx !== idx;

                return (
                  <div
                    key={item.id}
                    draggable
                    onDragStart={(e) => {
                      const target = e.target as HTMLElement | null;
                      if (target?.closest('input, button')) {
                        e.preventDefault();
                        return;
                      }
                      setDragIdx(idx);
                      setDragOverIdx(idx);
                    }}
                    onDragOver={(e) => {
                      e.preventDefault();
                      if (dragIdx !== null && dragOverIdx !== idx) {
                        setDragOverIdx(idx);
                      }
                    }}
                    onDragEnd={() => {
                      setDragIdx(null);
                      setDragOverIdx(null);
                    }}
                    onDrop={(e) => {
                      e.preventDefault();
                      if (dragIdx !== null) {
                        moveItem(dragIdx, idx);
                      } else if (e.dataTransfer.files?.length) {
                        void handleAddFiles(e.dataTransfer.files);
                      }
                      setDragIdx(null);
                      setDragOverIdx(null);
                    }}
                    className={`flex flex-col gap-3 rounded-lg border p-3 transition sm:flex-row sm:items-center ${
                      dragIdx === idx
                        ? 'border-[#5146E5]/50 bg-[#5146E5]/5 opacity-70 dark:bg-[#6366F1]/10'
                        : isDropTarget
                          ? 'border-[#5146E5] bg-[#5146E5]/5 ring-2 ring-[#5146E5]/20 dark:border-[#818CF8] dark:bg-[#6366F1]/10'
                          : 'border-[#E5E7EB] bg-[#F7F8FA] dark:border-[#23283B] dark:bg-[#090B10]'
                    }`}
                  >
                    <div className="flex min-w-0 flex-1 items-center gap-3">
                      <span
                        title="Drag to reorder"
                        className="cursor-grab text-[#9CA3AF] hover:text-[#172033] active:cursor-grabbing dark:hover:text-white"
                      >
                        <GripVertical size={16} />
                      </span>

                      <span className="tabular-meta grid h-6 w-6 shrink-0 place-items-center rounded-md border border-[#E5E7EB] bg-white text-[11px] font-semibold text-[#667085] dark:border-[#23283B] dark:bg-[#131620] dark:text-[#A1AAC0]">
                        {idx + 1}
                      </span>

                      {item.thumbnailUrl ? (
                        <button
                          type="button"
                          onClick={() =>
                            void openPdfPreview(
                              item.file.name,
                              item.bytes,
                              item.file.size,
                              item.rotation,
                            )
                          }
                          title="Click to preview pages"
                          className="shrink-0 rounded border border-[#E5E7EB] bg-white p-0.5 transition hover:border-[#5146E5] dark:border-[#23283B] dark:bg-[#131620] dark:hover:border-[#818CF8]"
                        >
                          <img
                            src={item.thumbnailUrl}
                            alt={`First page of ${item.file.name}`}
                            className="h-12 w-10 object-contain"
                            style={{ transform: `rotate(${item.rotation}deg)` }}
                          />
                        </button>
                      ) : (
                        <div className="grid h-12 w-10 shrink-0 place-items-center rounded border border-[#E5E7EB] bg-white text-[11px] font-semibold text-[#667085] dark:border-[#23283B] dark:bg-[#131620]">
                          PDF
                        </div>
                      )}

                      <div className="min-w-0 flex-1">
                        <div className="truncate text-[14px] font-medium text-[#172033] dark:text-[#F3F4F6]">
                          {item.file.name}
                        </div>
                        <div className="tabular-meta mt-0.5 text-[12px] text-[#667085] dark:text-[#A1AAC0]">
                          {item.pageCount} page{item.pageCount === 1 ? '' : 's'} ·{' '}
                          {formatBytes(item.file.size)}
                          {item.pageRange.trim() && !rangeInfo?.error && (
                            <span className="ml-2 font-medium text-[#15966A] dark:text-[#34D399]">
                              · {rangeInfo?.selectedCount} selected
                            </span>
                          )}
                          {item.rotation !== 0 && (
                            <span className="ml-2 font-medium text-[#5146E5] dark:text-[#818CF8]">
                              · Rotated {item.rotation}°
                            </span>
                          )}
                        </div>
                        {rangeInfo?.error && (
                          <div className="mt-0.5 text-[11px] font-medium text-rose-600 dark:text-rose-400">
                            {rangeInfo.error}
                          </div>
                        )}
                      </div>
                    </div>

                    <div className="flex flex-wrap items-center gap-1.5">
                      <input
                        type="text"
                        value={item.pageRange}
                        onChange={(e) => {
                          const val = e.target.value;
                          clearMergedResult();
                          setItems((prev) =>
                            prev.map((x) =>
                              x.id === item.id ? { ...x, pageRange: val } : x,
                            ),
                          );
                        }}
                        placeholder={`All (1-${item.pageCount})`}
                        aria-label={`Page range for ${item.file.name}`}
                        className={`tabular-meta w-28 rounded-lg border bg-white px-2.5 py-1.5 text-[12px] text-[#172033] placeholder:text-[#9CA3AF] dark:bg-[#131620] dark:text-[#F3F4F6] ${
                          rangeInfo?.error
                            ? 'border-rose-400 focus:border-rose-500 focus:outline-none dark:border-rose-500'
                            : 'border-[#E5E7EB] dark:border-[#23283B]'
                        }`}
                      />
                      <button
                        type="button"
                        onClick={() =>
                          void openPdfPreview(
                            item.file.name,
                            item.bytes,
                            item.file.size,
                            item.rotation,
                          )
                        }
                        title="Preview pages"
                        aria-label={`Preview ${item.file.name}`}
                        className="rounded-lg border border-[#E5E7EB] bg-white p-1.5 text-[#667085] transition hover:bg-[#F7F8FA] hover:text-[#172033] dark:border-[#23283B] dark:bg-[#131620] dark:text-[#A1AAC0] dark:hover:border-[#3B4963] dark:hover:bg-[#1B2030] dark:hover:text-white"
                      >
                        <Eye size={15} />
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          clearMergedResult();
                          setItems((prev) =>
                            prev.map((x) =>
                              x.id === item.id
                                ? {
                                    ...x,
                                    rotation: ((x.rotation + 90) % 360) as
                                      | 0
                                      | 90
                                      | 180
                                      | 270,
                                  }
                                : x,
                            ),
                          );
                        }}
                        title="Rotate 90°"
                        aria-label={`Rotate ${item.file.name} 90 degrees`}
                        className="rounded-lg border border-[#E5E7EB] bg-white p-1.5 text-[#667085] transition hover:bg-[#F7F8FA] hover:text-[#172033] dark:border-[#23283B] dark:bg-[#131620] dark:text-[#A1AAC0] dark:hover:border-[#3B4963] dark:hover:bg-[#1B2030] dark:hover:text-white"
                      >
                        <RotateCw size={15} />
                      </button>
                      <button
                        type="button"
                        disabled={idx === 0}
                        onClick={() => moveItem(idx, idx - 1)}
                        title="Move up"
                        aria-label="Move file up"
                        className="rounded-lg border border-[#E5E7EB] bg-white p-1.5 text-[#667085] transition hover:bg-[#F7F8FA] hover:text-[#172033] disabled:opacity-35 dark:border-[#23283B] dark:bg-[#131620] dark:text-[#A1AAC0] dark:hover:border-[#3B4963] dark:hover:bg-[#1B2030] dark:hover:text-white"
                      >
                        <ArrowUp size={15} />
                      </button>
                      <button
                        type="button"
                        disabled={idx === items.length - 1}
                        onClick={() => moveItem(idx, idx + 1)}
                        title="Move down"
                        aria-label="Move file down"
                        className="rounded-lg border border-[#E5E7EB] bg-white p-1.5 text-[#667085] transition hover:bg-[#F7F8FA] hover:text-[#172033] disabled:opacity-35 dark:border-[#23283B] dark:bg-[#131620] dark:text-[#A1AAC0] dark:hover:border-[#3B4963] dark:hover:bg-[#1B2030] dark:hover:text-white"
                      >
                        <ArrowDown size={15} />
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          clearMergedResult();
                          setItems((prev) => prev.filter((x) => x.id !== item.id));
                        }}
                        title="Remove file"
                        aria-label={`Remove ${item.file.name}`}
                        className="rounded-lg border border-rose-200 bg-rose-50 p-1.5 text-rose-700 transition hover:bg-rose-100 dark:border-rose-900/50 dark:bg-rose-950/30 dark:text-rose-300 dark:hover:border-rose-800/70 dark:hover:bg-rose-950/60 dark:hover:text-rose-200"
                      >
                        <X size={15} />
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>

            <div className="mt-5 grid gap-3 sm:grid-cols-3">
              <label className="rounded-lg border border-[#E5E7EB] bg-[#F7F8FA] p-3.5 dark:border-[#23283B] dark:bg-[#090B10]">
                <span className="block text-[12px] font-semibold text-[#172033] dark:text-[#E5E7EB]">
                  Output filename
                </span>
                <input
                  type="text"
                  value={outputName}
                  onChange={(e) => {
                    clearMergedResult();
                    setOutputName(e.target.value);
                  }}
                  className="mt-1.5 w-full rounded-lg border border-[#E5E7EB] bg-white px-3 py-2 text-[13px] text-[#172033] dark:border-[#23283B] dark:bg-[#131620] dark:text-white"
                />
              </label>

              <label className="rounded-lg border border-[#E5E7EB] bg-[#F7F8FA] p-3.5 dark:border-[#23283B] dark:bg-[#090B10]">
                <span className="block text-[12px] font-semibold text-[#172033] dark:text-[#E5E7EB]">
                  Page size normalization
                </span>
                <select
                  value={normalizeSize}
                  onChange={(e) => {
                    clearMergedResult();
                    setNormalizeSize(e.target.value as NormalizeMode);
                  }}
                  className="mt-1.5 w-full rounded-lg border border-[#E5E7EB] bg-white px-3 py-2 text-[13px] text-[#172033] dark:border-[#23283B] dark:bg-[#131620] dark:text-white"
                >
                  <option value="original">Keep original page sizes</option>
                  <option value="a4">Fit all pages to A4</option>
                  <option value="letter">Fit all pages to US Letter</option>
                </select>
              </label>

              <label className="flex cursor-pointer items-center gap-3 rounded-lg border border-[#E5E7EB] bg-[#F7F8FA] p-3.5 dark:border-[#23283B] dark:bg-[#090B10]">
                <input
                  type="checkbox"
                  checked={addPageNumbers}
                  onChange={(e) => {
                    clearMergedResult();
                    setAddPageNumbers(e.target.checked);
                  }}
                  className="h-4 w-4 accent-[#5146E5]"
                />
                <div>
                  <span className="block text-[13px] font-semibold text-[#172033] dark:text-white">
                    Stamp page numbers
                  </span>
                  <span className="block text-[12px] text-[#667085] dark:text-[#A1AAC0]">
                    Adds 1 / N footer to merged pages
                  </span>
                </div>
              </label>
            </div>
          </>
        )}

        <div className="mt-6 flex flex-col items-stretch justify-between gap-3 border-t border-[#E5E7EB] pt-5 sm:flex-row sm:items-center dark:border-[#23283B]">
          <div className="tabular-meta text-[13px] text-[#667085] dark:text-[#A1AAC0]">
            {items.length < 2
              ? 'Add at least 2 valid PDF files to enable merging.'
              : rangeEvaluation.hasError
                ? 'Fix invalid page range syntax before merging.'
                : `Ready to combine ${items.length} files (${rangeEvaluation.totalSelected} output pages).`}
          </div>
          <button
            type="button"
            disabled={items.length < 2 || busy || rangeEvaluation.hasError}
            onClick={handleMerge}
            className="inline-flex items-center justify-center gap-2 rounded-lg bg-[#5146E5] px-5 py-2.5 text-[14px] font-medium text-white transition hover:bg-[#4338CA] disabled:cursor-not-allowed disabled:opacity-45"
          >
            <Layers size={16} />
            {busy ? 'Merging PDFs...' : 'Merge PDFs'}
          </button>
        </div>

        <StatusBanner status={status} progress={progress} />

        {mergedResult && (
          <>
            <div className="mt-4 flex flex-col gap-3 rounded-xl border border-emerald-200 bg-emerald-50/70 p-4 sm:flex-row sm:items-center sm:justify-between dark:border-emerald-900/60 dark:bg-emerald-950/30">
              <div className="flex items-center gap-3 min-w-0">
                <div className="grid h-9 w-9 shrink-0 place-items-center rounded-lg bg-emerald-600 text-white">
                  <CheckCircle2 size={18} />
                </div>
                <div className="min-w-0">
                  <div className="truncate text-[14px] font-semibold text-[#116E4F] dark:text-emerald-200">
                    {mergedResult.filename}
                  </div>
                  <div className="tabular-meta text-[12px] text-[#116E4F]/85 dark:text-emerald-300/80">
                    {mergedResult.pageCount} page
                    {mergedResult.pageCount === 1 ? '' : 's'} ·{' '}
                    {formatBytes(mergedResult.blob.size)} · Generated locally
                  </div>
                </div>
              </div>

              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  onClick={() =>
                    openPdfPreview(
                      mergedResult.filename,
                      mergedResult.bytes,
                      mergedResult.blob.size,
                      0,
                      () => downloadBlob(mergedResult.blob, mergedResult.filename),
                    )
                  }
                  className="inline-flex items-center gap-1.5 rounded-lg border border-emerald-300 bg-white px-3.5 py-2 text-[13px] font-medium text-[#116E4F] transition hover:bg-emerald-50 dark:border-emerald-800 dark:bg-[#131620] dark:text-emerald-200 dark:hover:bg-[#1B2030]"
                >
                  <Eye size={15} />
                  Preview merged PDF
                </button>
                <button
                  type="button"
                  onClick={() =>
                    downloadBlob(mergedResult.blob, mergedResult.filename)
                  }
                  className="inline-flex items-center gap-1.5 rounded-lg bg-emerald-600 px-4 py-2 text-[13px] font-medium text-white transition hover:bg-emerald-700"
                >
                  <Download size={15} />
                  Download PDF
                </button>
              </div>
            </div>
            <ChainWorkflowBar
              sourceLabel="Merge PDF"
              buildFiles={() => [
                new File([mergedResult.blob], mergedResult.filename, {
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
