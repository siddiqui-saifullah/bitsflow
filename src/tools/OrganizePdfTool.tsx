import React, { useState } from 'react';
import { PDFDocument, degrees } from 'pdf-lib';
import {
  ArrowLeft,
  ArrowRight,
  CopyPlus,
  Download,
  Eye,
  RotateCcw,
  RotateCw,
  Trash2,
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
  sanitizeBaseName,
  sanitizeOutputFilename,
} from '../utils/format';
import {
  friendlyPdfError,
  getPdfJsDoc,
  loadPdfLibDoc,
  renderPageToDataUrl,
} from '../utils/pdfUtils';
import { useStagedToolFiles } from '../utils/toolChain';

interface PageCard {
  id: string;
  sourceIndex: number;
  label: number;
  rotationDelta: number;
  thumbUrl?: string;
}

export const OrganizePdfTool: React.FC<{ onBack: () => void }> = ({
  onBack,
}) => {
  const [file, setFile] = useState<File | null>(null);
  const [bytes, setBytes] = useState<ArrayBuffer | null>(null);
  const [cards, setCards] = useState<PageCard[]>([]);
  const [dragIdx, setDragIdx] = useState<number | null>(null);
  const [busy, setBusy] = useState(false);
  const [progress, setProgress] = useState<number | null>(null);
  const [status, setStatus] = useState<StatusState | null>(null);
  const [exportedResult, setExportedResult] = useState<{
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
    setCards([]);
    setExportedResult(null);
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

    setStatus({ type: 'info', message: 'Loading PDF pages...' });
    let proxy: Awaited<ReturnType<typeof getPdfJsDoc>> | null = null;
    try {
      const buf = await f.arrayBuffer();
      const doc = await loadPdfLibDoc(buf);
      const count = doc.getPageCount();

      const initialCards: PageCard[] = Array.from({ length: count }, (_, i) => ({
        id: `p-${i + 1}-${Math.random().toString(36).slice(2, 6)}`,
        sourceIndex: i,
        label: i + 1,
        rotationDelta: 0,
      }));
      setFile(f);
      setBytes(buf);
      setCards(initialCards);
      setExportedResult(null);
      setStatus({
        type: 'success',
        message: `Loaded ${count} pages. Rendering thumbnails progressively...`,
      });

      proxy = await getPdfJsDoc(buf);
      for (let i = 1; i <= count; i++) {
        const thumbUrl = await renderPageToDataUrl(proxy, i, 0.42, 'image/jpeg', 0.78);
        setCards((prev) =>
          prev.map((c) => (c.sourceIndex === i - 1 ? { ...c, thumbUrl } : c)),
        );
      }
      setStatus({
        type: 'success',
        message: `Loaded ${count} pages. Drag to reorder, rotate, duplicate, preview, or delete pages.`,
      });
    } catch (err) {
      resetWorkspace();
      setStatus({ type: 'error', message: friendlyPdfError(err) });
    } finally {
      if (proxy) await proxy.destroy().catch(() => {});
    }
  };

  useStagedToolFiles('organize', (incoming) => {
    void loadFile(incoming);
  });

  const moveCard = (from: number, to: number) => {
    if (
      from === to ||
      from < 0 ||
      to < 0 ||
      from >= cards.length ||
      to >= cards.length
    ) {
      return;
    }
    setCards((prev) => {
      const next = [...prev];
      const [item] = next.splice(from, 1);
      next.splice(to, 0, item);
      return next;
    });
  };

  const rotateCard = (id: string, delta: number) => {
    setCards((prev) =>
      prev.map((c) =>
        c.id === id
          ? { ...c, rotationDelta: (c.rotationDelta + delta + 360) % 360 }
          : c,
      ),
    );
  };

  const rotateAll = (delta: number) => {
    setCards((prev) =>
      prev.map((c) => ({
        ...c,
        rotationDelta: (c.rotationDelta + delta + 360) % 360,
      })),
    );
  };

  const duplicateCard = (idx: number) => {
    setCards((prev) => {
      const target = prev[idx];
      const copy: PageCard = {
        ...target,
        id: `${target.id}-dup-${Math.random().toString(36).slice(2, 6)}`,
      };
      const next = [...prev];
      next.splice(idx + 1, 0, copy);
      return next;
    });
  };

  const handleExport = async () => {
    if (!bytes || !file || !cards.length) return;
    setBusy(true);
    setProgress(20);
    setStatus({ type: 'info', message: 'Building reorganized PDF...' });
    try {
      const src = await loadPdfLibDoc(bytes);
      const out = await PDFDocument.create();
      out.setCreator('BitsFlow by Grawity');

      for (let i = 0; i < cards.length; i++) {
        const card = cards[i];
        const [copied] = await out.copyPages(src, [card.sourceIndex]);
        if (card.rotationDelta !== 0) {
          const cur = copied.getRotation().angle;
          copied.setRotation(degrees((cur + card.rotationDelta) % 360));
        }
        out.addPage(copied);
        setProgress(20 + Math.round(((i + 1) / cards.length) * 75));
      }

      const outBytes = await out.save();
      const buffer = new Uint8Array(outBytes).buffer;
      const outName = sanitizeOutputFilename(
        `${sanitizeBaseName(file.name)}-organized`,
        'pdf',
      );
      const blob = new Blob([buffer], { type: 'application/pdf' });
      downloadBlob(blob, outName);
      setExportedResult({ blob, bytes: buffer, filename: outName });
      setProgress(100);
      setStatus({
        type: 'success',
        message: `Downloaded ${outName} (${cards.length} pages · ${formatBytes(blob.size)}).`,
      });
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
        toolId="organize"
        categoryLabel="PDF Tools"
        breadcrumbLabel="Rotate & Reorder"
        title="Rotate & Reorder Pages"
        description="Visually rearrange, rotate 90°/180°/270°, duplicate, or delete individual pages in any PDF document."
        onBack={onBack}
        onReset={resetWorkspace}
        hasContent={Boolean(file)}
      />

      <div className="rounded-xl border border-[#E5E7EB] bg-white p-5 sm:p-6 dark:border-[#23283B] dark:bg-[#131620]">
        {!file ? (
          <DropZone
            accept="application/pdf,.pdf"
            title="Drop your PDF here"
            subtitle="or browse files · PDF only · Up to 150 MB"
            buttonText="Browse PDF file"
            onFiles={loadFile}
          />
        ) : (
          <>
            <div className="mb-4 flex flex-wrap items-center justify-between gap-2 rounded-lg border border-[#E5E7EB] bg-[#F7F8FA] p-3 dark:border-[#23283B] dark:bg-[#090B10]">
              <div className="tabular-meta text-[13px] text-[#667085] dark:text-[#A1AAC0]">
                <strong className="text-[#172033] dark:text-white">{file.name}</strong>{' '}
                · {cards.length} page(s) in output
              </div>
              <div className="flex flex-wrap gap-1.5">
                <button
                  type="button"
                  onClick={() => rotateAll(-90)}
                  className="inline-flex items-center gap-1 rounded-lg border border-[#E5E7EB] bg-white px-2.5 py-1.5 text-[12px] font-medium text-[#172033] transition hover:bg-[#F7F8FA] dark:border-[#23283B] dark:bg-[#131620] dark:text-[#E5E7EB] dark:hover:border-[#3B4963] dark:hover:bg-[#1B2030] dark:hover:text-white"
                >
                  <RotateCcw size={13} /> Rotate all left
                </button>
                <button
                  type="button"
                  onClick={() => rotateAll(90)}
                  className="inline-flex items-center gap-1 rounded-lg border border-[#E5E7EB] bg-white px-2.5 py-1.5 text-[12px] font-medium text-[#172033] transition hover:bg-[#F7F8FA] dark:border-[#23283B] dark:bg-[#131620] dark:text-[#E5E7EB] dark:hover:border-[#3B4963] dark:hover:bg-[#1B2030] dark:hover:text-white"
                >
                  <RotateCw size={13} /> Rotate all right
                </button>
                <button
                  type="button"
                  onClick={() => setCards((prev) => [...prev].reverse())}
                  className="rounded-lg border border-[#E5E7EB] bg-white px-2.5 py-1.5 text-[12px] font-medium text-[#172033] transition hover:bg-[#F7F8FA] dark:border-[#23283B] dark:bg-[#131620] dark:text-[#E5E7EB] dark:hover:border-[#3B4963] dark:hover:bg-[#1B2030] dark:hover:text-white"
                >
                  Reverse order
                </button>
              </div>
            </div>

            <div className="grid max-h-[460px] grid-cols-2 gap-3 overflow-y-auto rounded-lg border border-[#E5E7EB] bg-[#F7F8FA] p-3 sm:grid-cols-4 md:grid-cols-5 dark:border-[#23283B] dark:bg-[#090B10]">
              {cards.map((card, idx) => (
                <div
                  key={card.id}
                  draggable
                  onDragStart={() => setDragIdx(idx)}
                  onDragOver={(e) => e.preventDefault()}
                  onDrop={(e) => {
                    e.preventDefault();
                    if (dragIdx !== null) moveCard(dragIdx, idx);
                    setDragIdx(null);
                  }}
                  className="flex flex-col rounded-lg border border-[#E5E7EB] bg-white p-2.5 transition hover:border-[#5146E5] dark:border-[#23283B] dark:bg-[#131620] dark:hover:border-[#6366F1]"
                >
                  <div className="tabular-meta mb-2 flex items-center justify-between text-[12px] text-[#667085] dark:text-[#A1AAC0]">
                    <span className="font-semibold text-[#172033] dark:text-white">
                      #{idx + 1}
                    </span>
                    <div className="flex items-center gap-1">
                      <span>src {card.label}</span>
                      {bytes && (
                        <button
                          type="button"
                          onClick={() =>
                            setPreviewTarget({
                              name: file.name,
                              bytes,
                              sizeBytes: file.size,
                              initialPage: card.label,
                              rotation: card.rotationDelta,
                            })
                          }
                          title={`Preview page ${card.label}`}
                          aria-label={`Preview page ${card.label}`}
                          className="rounded p-0.5 text-[#667085] transition hover:bg-[#F7F8FA] hover:text-[#5146E5] dark:text-[#A1AAC0] dark:hover:bg-[#1B2030] dark:hover:text-[#818CF8]"
                        >
                          <Eye size={13} />
                        </button>
                      )}
                    </div>
                  </div>
                  <div className="grid h-32 place-items-center overflow-hidden rounded bg-[#F7F8FA] p-1 dark:bg-[#090B10]">
                    {card.thumbUrl ? (
                      <img
                        src={card.thumbUrl}
                        alt={`Page ${card.label}`}
                        className="max-h-28 max-w-full rounded border border-[#E5E7EB] bg-white object-contain transition-transform duration-200 dark:border-[#23283B]"
                        style={{ transform: `rotate(${card.rotationDelta}deg)` }}
                      />
                    ) : (
                      <div className="animate-pulse text-[11px] text-[#9CA3AF]">
                        Page {card.label}
                      </div>
                    )}
                  </div>
                  <div className="mt-2.5 flex items-center justify-between gap-1">
                    <button
                      type="button"
                      disabled={idx === 0}
                      onClick={() => moveCard(idx, idx - 1)}
                      title="Move left"
                      aria-label="Move page left"
                      className="rounded border border-[#E5E7EB] bg-white p-1 text-[#667085] transition hover:bg-[#F7F8FA] hover:text-[#172033] disabled:opacity-30 dark:border-[#23283B] dark:bg-[#090B10] dark:text-[#A1AAC0] dark:hover:bg-[#1B2030] dark:hover:text-white"
                    >
                      <ArrowLeft size={13} />
                    </button>
                    <button
                      type="button"
                      onClick={() => rotateCard(card.id, 90)}
                      title="Rotate 90°"
                      aria-label="Rotate page 90 degrees"
                      className="rounded border border-[#E5E7EB] bg-white p-1 text-[#667085] transition hover:bg-[#F7F8FA] hover:text-[#172033] dark:border-[#23283B] dark:bg-[#090B10] dark:text-[#A1AAC0] dark:hover:bg-[#1B2030] dark:hover:text-white"
                    >
                      <RotateCw size={13} />
                    </button>
                    <button
                      type="button"
                      onClick={() => duplicateCard(idx)}
                      title="Duplicate page"
                      aria-label="Duplicate page"
                      className="rounded border border-[#E5E7EB] bg-white p-1 text-[#667085] transition hover:bg-[#F7F8FA] hover:text-[#172033] dark:border-[#23283B] dark:bg-[#090B10] dark:text-[#A1AAC0] dark:hover:bg-[#1B2030] dark:hover:text-white"
                    >
                      <CopyPlus size={13} />
                    </button>
                    <button
                      type="button"
                      disabled={cards.length <= 1}
                      onClick={() =>
                        setCards((prev) => prev.filter((c) => c.id !== card.id))
                      }
                      title="Delete page"
                      aria-label="Delete page"
                      className="rounded border border-rose-200 bg-rose-50 p-1 text-rose-700 transition hover:bg-rose-100 disabled:opacity-30 dark:border-rose-900/50 dark:bg-rose-950/30 dark:text-rose-300 dark:hover:bg-rose-950/60 dark:hover:text-rose-200"
                    >
                      <Trash2 size={13} />
                    </button>
                    <button
                      type="button"
                      disabled={idx === cards.length - 1}
                      onClick={() => moveCard(idx, idx + 1)}
                      title="Move right"
                      aria-label="Move page right"
                      className="rounded border border-[#E5E7EB] bg-white p-1 text-[#667085] transition hover:bg-[#F7F8FA] hover:text-[#172033] disabled:opacity-30 dark:border-[#23283B] dark:bg-[#090B10] dark:text-[#A1AAC0] dark:hover:bg-[#1B2030] dark:hover:text-white"
                    >
                      <ArrowRight size={13} />
                    </button>
                  </div>
                </div>
              ))}
            </div>
          </>
        )}

        <div className="mt-6 flex flex-col items-stretch justify-between gap-3 border-t border-[#E5E7EB] pt-5 sm:flex-row sm:items-center dark:border-[#23283B]">
          <div className="text-[13px] text-[#667085] dark:text-[#A1AAC0]">
            {file
              ? `Ready to export ${cards.length} organized page(s).`
              : 'Select a PDF file above to organize pages.'}
          </div>
          <button
            type="button"
            disabled={!file || busy || !cards.length}
            onClick={handleExport}
            className="inline-flex items-center justify-center gap-2 rounded-lg bg-[#5146E5] px-5 py-2.5 text-[14px] font-medium text-white transition hover:bg-[#4338CA] disabled:cursor-not-allowed disabled:opacity-45"
          >
            <Download size={16} />
            {busy ? 'Saving PDF...' : 'Export Organized PDF'}
          </button>
        </div>

        <StatusBanner status={status} progress={progress} />

        {exportedResult && (
          <>
            <div className="mt-4 flex flex-wrap items-center justify-between gap-2 rounded-lg border border-emerald-200 bg-emerald-50/70 p-3.5 dark:border-emerald-900/60 dark:bg-emerald-950/30">
              <span className="tabular-meta text-[13px] font-medium text-[#116E4F] dark:text-emerald-200">
                {exportedResult.filename} ({formatBytes(exportedResult.blob.size)})
              </span>
              <div className="flex flex-wrap gap-2">
                <button
                  type="button"
                  onClick={() =>
                    setPreviewTarget({
                      name: exportedResult.filename,
                      bytes: exportedResult.bytes,
                      sizeBytes: exportedResult.blob.size,
                      onDownload: () =>
                        downloadBlob(exportedResult.blob, exportedResult.filename),
                    })
                  }
                  className="inline-flex items-center gap-1.5 rounded-lg border border-emerald-300 bg-white px-3 py-1.5 text-[12px] font-medium text-[#116E4F] transition hover:bg-emerald-50 dark:border-emerald-800 dark:bg-[#131620] dark:text-emerald-200 dark:hover:bg-[#1B2030]"
                >
                  <Eye size={14} /> Preview PDF
                </button>
                <button
                  type="button"
                  onClick={() =>
                    downloadBlob(exportedResult.blob, exportedResult.filename)
                  }
                  className="inline-flex items-center gap-1.5 rounded-lg bg-emerald-600 px-3.5 py-1.5 text-[12px] font-medium text-white transition hover:bg-emerald-700"
                >
                  <Download size={14} /> Download again
                </button>
              </div>
            </div>
            <ChainWorkflowBar
              sourceLabel="Rotate & Reorder PDF"
              buildFiles={() => [
                new File([exportedResult.blob], exportedResult.filename, {
                  type: 'application/pdf',
                }),
              ]}
              actions={[
                { targetToolId: 'compress', label: 'Compress PDF' },
                { targetToolId: 'watermark', label: 'Add Watermark' },
                { targetToolId: 'sign', label: 'Sign PDF' },
                { targetToolId: 'metadata', label: 'Edit Metadata' },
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
