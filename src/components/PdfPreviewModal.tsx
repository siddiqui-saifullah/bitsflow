import React, { useEffect, useState } from 'react';
import { createPortal } from 'react-dom';
import {
  ArrowLeft,
  ArrowRight,
  Download,
  LayoutGrid,
  Maximize2,
  X,
  ZoomIn,
} from 'lucide-react';
import { formatBytes } from '../utils/format';
import {
  friendlyPdfError,
  getPdfJsDoc,
  renderPageToDataUrl,
} from '../utils/pdfUtils';

export interface PdfPreviewTarget {
  name: string;
  bytes: ArrayBuffer;
  sizeBytes?: number;
  rotation?: number;
  initialPage?: number;
  onDownload?: () => void;
}

interface PdfPreviewModalProps {
  target: PdfPreviewTarget | null;
  onClose: () => void;
}

const BATCH_SIZE = 20;

export const PdfPreviewModal: React.FC<PdfPreviewModalProps> = ({
  target,
  onClose,
}) => {
  const [totalPages, setTotalPages] = useState(0);
  const [loadedLimit, setLoadedLimit] = useState(BATCH_SIZE);
  const [thumbs, setThumbs] = useState<string[]>([]);
  const [renderingThumbs, setRenderingThumbs] = useState(false);
  const [activePage, setActivePage] = useState<number | null>(null);
  const [zoomScale, setZoomScale] = useState<number>(1.25);
  const [zoomedUrl, setZoomedUrl] = useState<string | null>(null);
  const [pageJump, setPageJump] = useState('');
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!target) return;
    setTotalPages(0);
    setLoadedLimit(BATCH_SIZE);
    setThumbs([]);
    setActivePage(target.initialPage ?? null);
    setZoomedUrl(null);
    setPageJump('');
    setError(null);
  }, [target]);

  // Progressive background thumbnail streaming
  useEffect(() => {
    if (!target) return;
    let cancelled = false;

    const streamThumbs = async () => {
      setRenderingThumbs(true);
      let proxy: Awaited<ReturnType<typeof getPdfJsDoc>> | null = null;
      try {
        proxy = await getPdfJsDoc(target.bytes);
        if (cancelled) return;
        setTotalPages(proxy.numPages);

        const end = Math.min(proxy.numPages, loadedLimit);
        const start = thumbs.length + 1;
        for (let p = start; p <= end; p++) {
          if (cancelled) break;
          const url = await renderPageToDataUrl(
            proxy,
            p,
            0.42,
            'image/jpeg',
            0.8,
            target.rotation ?? 0,
          );
          if (cancelled) break;
          setThumbs((prev) => (prev.length === p - 1 ? [...prev, url] : prev));
        }
      } catch (err) {
        if (!cancelled) setError(friendlyPdfError(err));
      } finally {
        if (proxy) {
          await proxy.destroy().catch(() => {});
        }
        if (!cancelled) setRenderingThumbs(false);
      }
    };

    void streamThumbs();
    return () => {
      cancelled = true;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [target, loadedLimit]);

  // High-res single-page reader rendering
  useEffect(() => {
    if (!target || activePage === null) return;
    let cancelled = false;
    setZoomedUrl(null);

    const renderReaderPage = async () => {
      let proxy: Awaited<ReturnType<typeof getPdfJsDoc>> | null = null;
      try {
        proxy = await getPdfJsDoc(target.bytes);
        if (cancelled) return;
        setTotalPages(proxy.numPages);
        const clamped = Math.max(1, Math.min(proxy.numPages, activePage));
        const url = await renderPageToDataUrl(
          proxy,
          clamped,
          zoomScale,
          'image/png',
          0.92,
          target.rotation ?? 0,
        );
        if (!cancelled) setZoomedUrl(url);
      } catch (err) {
        if (!cancelled) setError(friendlyPdfError(err));
      } finally {
        if (proxy) {
          await proxy.destroy().catch(() => {});
        }
      }
    };

    void renderReaderPage();
    return () => {
      cancelled = true;
    };
  }, [target, activePage, zoomScale]);

  // Keyboard navigation (Esc, Left, Right)
  useEffect(() => {
    if (!target) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        onClose();
      } else if (activePage !== null && e.key === 'ArrowLeft' && activePage > 1) {
        setActivePage(activePage - 1);
      } else if (
        activePage !== null &&
        e.key === 'ArrowRight' &&
        totalPages > 0 &&
        activePage < totalPages
      ) {
        setActivePage(activePage + 1);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [target, activePage, totalPages, onClose]);

  if (!target || typeof document === 'undefined') return null;

  const handlePageJump = (e: React.FormEvent) => {
    e.preventDefault();
    const num = Number(pageJump);
    if (Number.isInteger(num) && num >= 1 && num <= totalPages) {
      setActivePage(num);
      setPageJump('');
    }
  };

  return createPortal(
    <div
      role="dialog"
      aria-modal="true"
      aria-label={`Preview ${target.name}`}
      className="bf-fade-in fixed inset-0 z-50 flex items-center justify-center bg-[#090b10]/75 p-3 sm:p-5"
      onClick={onClose}
    >
      <div
        className="bf-pop-in flex max-h-[90vh] w-full max-w-5xl flex-col overflow-hidden rounded-xl border border-[#E5E7EB] bg-white p-4 sm:p-5 shadow-2xl dark:border-[#23283B] dark:bg-[#131620]"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header Bar */}
        <div className="mb-3.5 flex flex-wrap items-center justify-between gap-3 border-b border-[#E5E7EB] pb-3 dark:border-[#23283B]">
          <div className="min-w-0">
            <h3 className="truncate text-[15px] font-semibold text-[#172033] dark:text-white">
              {target.name}
            </h3>
            <p className="tabular-meta text-[12px] text-[#667085] dark:text-[#A1AAC0]">
              {totalPages > 0 ? `${totalPages} page${totalPages === 1 ? '' : 's'}` : 'Loading PDF...'}
              {target.sizeBytes ? ` · ${formatBytes(target.sizeBytes)}` : ''}
              {activePage !== null
                ? ` · Page ${activePage} of ${totalPages || '?'}`
                : totalPages > 0
                  ? ` · ${thumbs.length}/${totalPages} rendered`
                  : ''}
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {totalPages > 1 && (
              <form onSubmit={handlePageJump} className="flex items-center gap-1">
                <input
                  type="number"
                  min={1}
                  max={totalPages}
                  value={pageJump}
                  onChange={(e) => setPageJump(e.target.value)}
                  placeholder="Go to #"
                  aria-label="Jump to page number"
                  className="tabular-meta w-20 rounded-lg border border-[#E5E7EB] bg-[#F7F8FA] px-2.5 py-1 text-[12px] text-[#172033] dark:border-[#23283B] dark:bg-[#090B10] dark:text-white"
                />
              </form>
            )}

            <div className="flex rounded-lg border border-[#E5E7EB] bg-[#F7F8FA] p-0.5 dark:border-[#23283B] dark:bg-[#090B10]">
              <button
                type="button"
                onClick={() => setActivePage(null)}
                className={`inline-flex items-center gap-1 rounded-md px-2.5 py-1 text-[12px] font-medium transition ${
                  activePage === null
                    ? 'bg-white text-[#172033] shadow-2xs dark:bg-[#1B2030] dark:text-white'
                    : 'text-[#667085] hover:text-[#172033] dark:text-[#A1AAC0] dark:hover:text-white'
                }`}
              >
                <LayoutGrid size={13} /> Grid
              </button>
              <button
                type="button"
                onClick={() => setActivePage((p) => p ?? 1)}
                className={`inline-flex items-center gap-1 rounded-md px-2.5 py-1 text-[12px] font-medium transition ${
                  activePage !== null
                    ? 'bg-white text-[#172033] shadow-2xs dark:bg-[#1B2030] dark:text-white'
                    : 'text-[#667085] hover:text-[#172033] dark:text-[#A1AAC0] dark:hover:text-white'
                }`}
              >
                <Maximize2 size={13} /> Reader
              </button>
            </div>

            {target.onDownload && (
              <button
                type="button"
                onClick={target.onDownload}
                className="inline-flex items-center gap-1.5 rounded-lg bg-emerald-600 px-3 py-1.5 text-[12px] font-medium text-white transition hover:bg-emerald-700"
              >
                <Download size={13} /> Download
              </button>
            )}

            <button
              type="button"
              onClick={onClose}
              aria-label="Close preview"
              className="rounded-lg border border-[#E5E7EB] p-1.5 text-[#667085] transition hover:bg-[#F7F8FA] hover:text-[#172033] dark:border-[#23283B] dark:text-[#A1AAC0] dark:hover:bg-[#1B2030] dark:hover:text-white"
            >
              <X size={16} />
            </button>
          </div>
        </div>

        {error && (
          <div className="mb-3 rounded-lg border border-rose-200 bg-rose-50 px-3.5 py-2 text-[12.5px] text-rose-800 dark:border-rose-900/60 dark:bg-rose-950/30 dark:text-rose-200">
            {error}
          </div>
        )}

        {/* Body */}
        {activePage !== null ? (
          <div className="flex flex-1 flex-col overflow-hidden rounded-lg border border-[#E5E7EB] bg-[#F7F8FA] dark:border-[#23283B] dark:bg-[#090B10]">
            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#E5E7EB] bg-white px-3 py-2 dark:border-[#23283B] dark:bg-[#131620]">
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  disabled={activePage <= 1}
                  onClick={() => setActivePage((p) => Math.max(1, (p ?? 1) - 1))}
                  className="inline-flex items-center gap-1 rounded-lg border border-[#E5E7EB] bg-white px-2.5 py-1 text-[12px] font-medium text-[#172033] transition hover:bg-[#F7F8FA] disabled:opacity-40 dark:border-[#23283B] dark:bg-[#090B10] dark:text-white dark:hover:bg-[#1B2030]"
                >
                  <ArrowLeft size={13} /> Prev
                </button>
                <span className="tabular-meta text-[12px] font-medium text-[#667085] dark:text-[#A1AAC0]">
                  {activePage} / {totalPages || '?'}
                </span>
                <button
                  type="button"
                  disabled={totalPages > 0 && activePage >= totalPages}
                  onClick={() =>
                    setActivePage((p) => Math.min(totalPages || 1, (p ?? 1) + 1))
                  }
                  className="inline-flex items-center gap-1 rounded-lg border border-[#E5E7EB] bg-white px-2.5 py-1 text-[12px] font-medium text-[#172033] transition hover:bg-[#F7F8FA] disabled:opacity-40 dark:border-[#23283B] dark:bg-[#090B10] dark:text-white dark:hover:bg-[#1B2030]"
                >
                  Next <ArrowRight size={13} />
                </button>
              </div>

              <div className="flex items-center gap-1">
                <ZoomIn size={14} className="mr-1 text-[#667085] dark:text-[#A1AAC0]" />
                {[
                  { label: 'Fit', scale: 1.0 },
                  { label: '125%', scale: 1.25 },
                  { label: '175%', scale: 1.75 },
                ].map((z) => (
                  <button
                    key={z.label}
                    type="button"
                    onClick={() => setZoomScale(z.scale)}
                    className={`rounded-md px-2 py-1 text-[11px] font-medium transition ${
                      zoomScale === z.scale
                        ? 'bg-[#5146E5] text-white'
                        : 'border border-[#E5E7EB] bg-[#F7F8FA] text-[#172033] hover:bg-[#F1F3F6] dark:border-[#23283B] dark:bg-[#090B10] dark:text-[#E5E7EB] dark:hover:bg-[#1B2030]'
                    }`}
                  >
                    {z.label}
                  </button>
                ))}
              </div>
            </div>

            <div className="flex flex-1 items-start justify-center overflow-auto p-4">
              {zoomedUrl ? (
                <img
                  src={zoomedUrl}
                  alt={`Page ${activePage}`}
                  className="rounded bg-white shadow-md"
                />
              ) : (
                <div className="grid h-64 place-items-center text-[13px] text-[#667085] dark:text-[#A1AAC0]">
                  Rendering page {activePage}...
                </div>
              )}
            </div>
          </div>
        ) : (
          <div className="min-h-[240px] flex-1 overflow-y-auto pr-1">
            <div className="grid grid-cols-2 gap-3 sm:grid-cols-4 md:grid-cols-5">
              {thumbs.map((src, i) => (
                <button
                  key={i}
                  type="button"
                  onClick={() => setActivePage(i + 1)}
                  className="group rounded-lg border border-[#E5E7EB] bg-[#F7F8FA] p-2 text-center transition hover:border-[#5146E5] dark:border-[#23283B] dark:bg-[#090B10] dark:hover:border-[#818CF8]"
                >
                  <img
                    src={src}
                    alt={`Page ${i + 1}`}
                    className="mx-auto h-36 w-full rounded bg-white object-contain"
                  />
                  <span className="tabular-meta mt-1.5 block text-[12px] text-[#667085] group-hover:text-[#5146E5] dark:text-[#A1AAC0] dark:group-hover:text-[#818CF8]">
                    Page {i + 1}
                  </span>
                </button>
              ))}
              {(renderingThumbs || (thumbs.length === 0 && !error)) &&
                Array.from({
                  length: Math.max(
                    1,
                    Math.min(
                      4,
                      (totalPages ? Math.min(totalPages, loadedLimit) : 4) -
                        thumbs.length,
                    ),
                  ),
                }).map((_, idx) => (
                  <div
                    key={`skel-${idx}`}
                    className="grid h-44 animate-pulse place-items-center rounded-lg border border-[#E5E7EB] bg-[#F7F8FA] text-[11px] text-[#9CA3AF] dark:border-[#23283B] dark:bg-[#090B10]"
                  >
                    Rendering...
                  </div>
                ))}
            </div>

            {totalPages > loadedLimit && (
              <div className="mt-4 flex justify-center">
                <button
                  type="button"
                  disabled={renderingThumbs}
                  onClick={() => setLoadedLimit((n) => n + BATCH_SIZE)}
                  className="rounded-lg border border-[#E5E7EB] bg-white px-4 py-2 text-[13px] font-medium text-[#172033] transition hover:bg-[#F7F8FA] disabled:opacity-50 dark:border-[#23283B] dark:bg-[#090B10] dark:text-white dark:hover:bg-[#1B2030]"
                >
                  {renderingThumbs
                    ? 'Rendering...'
                    : `Load next ${Math.min(BATCH_SIZE, totalPages - loadedLimit)} pages`}
                </button>
              </div>
            )}
          </div>
        )}
      </div>
    </div>,
    document.body,
  );
};
