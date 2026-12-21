import React, { useMemo, useState } from 'react';
import { createPortal } from 'react-dom';
import { PDFDocument } from 'pdf-lib';
import {
  Archive,
  CheckSquare,
  Maximize2,
  Scissors,
  Square,
  X,
} from 'lucide-react';
import { DropZone } from '../components/DropZone';
import { StatusBanner, StatusState } from '../components/StatusBanner';
import { ToolHeader } from '../components/ToolHeader';
import { validatePdfFile } from '../utils/fileValidation';
import {
  downloadBlob,
  formatBytes,
  sanitizeBaseName,
  sanitizeOutputFilename,
} from '../utils/format';
import { WORKSPACE_LIMITS } from '../utils/limits';
import {
  friendlyPdfError,
  getPdfJsDoc,
  loadPdfLibDoc,
  oneBasedSetToRangeString,
  parseRangeGroups,
  renderPageToDataUrl,
} from '../utils/pdfUtils';
import { createZipBlob, ZipEntryInput } from '../utils/zipUtils';

type SplitMode = 'ranges' | 'everyN' | 'each' | 'extract' | 'remove';

interface PageThumb {
  pageNumber: number;
  url: string;
}

export const SplitPdfTool: React.FC<{ onBack: () => void }> = ({ onBack }) => {
  const [file, setFile] = useState<File | null>(null);
  const [bytes, setBytes] = useState<ArrayBuffer | null>(null);
  const [pageCount, setPageCount] = useState(0);
  const [thumbs, setThumbs] = useState<PageThumb[]>([]);
  const [selectedPages, setSelectedPages] = useState<Set<number>>(new Set());

  const [mode, setMode] = useState<SplitMode>('ranges');
  const [rangeInput, setRangeInput] = useState('');
  const [everyN, setEveryN] = useState(2);
  const [bundleAsZip, setBundleAsZip] = useState(true);
  const [prefix, setPrefix] = useState('');

  const [busy, setBusy] = useState(false);
  const [progress, setProgress] = useState<number | null>(null);
  const [status, setStatus] = useState<StatusState | null>(null);
  const [zoomThumb, setZoomThumb] = useState<PageThumb | null>(null);

  const resetWorkspace = () => {
    setFile(null);
    setBytes(null);
    setPageCount(0);
    setThumbs([]);
    setSelectedPages(new Set());
    setRangeInput('');
    setProgress(null);
    setStatus(null);
    setZoomThumb(null);
  };

  const loadFile = async (files: FileList | File[]) => {
    const f = files[0];
    if (!f) return;

    const check = await validatePdfFile(f);
    if (!check.valid) {
      setStatus({ type: 'error', message: check.reason || 'Invalid PDF file.' });
      return;
    }

    setStatus({
      type: 'info',
      message: 'Inspecting PDF structure and rendering page previews...',
    });

    try {
      const buf = await f.arrayBuffer();
      const doc = await loadPdfLibDoc(buf);
      const count = doc.getPageCount();
      setFile(f);
      setBytes(buf);
      setPageCount(count);
      setPrefix(sanitizeBaseName(f.name));
      setSelectedPages(new Set());
      setRangeInput('');

      const proxy = await getPdfJsDoc(buf);
      const thumbLimit = Math.min(proxy.numPages, WORKSPACE_LIMITS.MAX_PREVIEW_THUMBS);
      const rendered: PageThumb[] = [];
      for (let n = 1; n <= thumbLimit; n++) {
        const url = await renderPageToDataUrl(proxy, n, 0.55, 'image/jpeg', 0.82);
        rendered.push({ pageNumber: n, url });
      }
      await proxy.destroy();
      setThumbs(rendered);

      setStatus(
        count > thumbLimit
          ? {
              type: 'warning',
              message: `Loaded "${f.name}" (${count} pages). Showing previews for the first ${thumbLimit} pages; all ${count} pages remain addressable via range input.`,
            }
          : {
              type: 'success',
              message: `Loaded "${f.name}" (${count} pages). Select pages visually or enter ranges below.`,
            },
      );
    } catch (err) {
      resetWorkspace();
      setStatus({ type: 'error', message: friendlyPdfError(err) });
    }
  };

  const applySelection = (next: Set<number>) => {
    setSelectedPages(next);
    if (next.size > 0) {
      setRangeInput(oneBasedSetToRangeString(next));
      if (mode === 'each' || mode === 'everyN') {
        setMode('ranges');
      }
    } else {
      setRangeInput('');
    }
  };

  const togglePage = (pageNum: number) => {
    const next = new Set(selectedPages);
    if (next.has(pageNum)) next.delete(pageNum);
    else next.add(pageNum);
    applySelection(next);
  };

  const outputPlan = useMemo(() => {
    if (!pageCount) return { valid: false, groups: [] as number[][], error: '' };
    try {
      if (mode === 'each') {
        return {
          valid: true,
          groups: Array.from({ length: pageCount }, (_, i) => [i]),
          error: '',
        };
      }
      if (mode === 'everyN') {
        const step = Math.max(1, Math.floor(everyN));
        const groups: number[][] = [];
        for (let i = 0; i < pageCount; i += step) {
          const chunk: number[] = [];
          for (let j = i; j < Math.min(pageCount, i + step); j++) chunk.push(j);
          groups.push(chunk);
        }
        return { valid: true, groups, error: '' };
      }
      if (!rangeInput.trim()) {
        return {
          valid: false,
          groups: [],
          error: 'Select page thumbnails or enter a page range (example: 1-7; 8-10).',
        };
      }
      if (mode === 'extract') {
        const groups = parseRangeGroups(rangeInput, pageCount, true);
        const flat = Array.from(new Set(groups.flat())).sort((a, b) => a - b);
        return { valid: true, groups: [flat], error: '' };
      }
      if (mode === 'remove') {
        const groups = parseRangeGroups(rangeInput, pageCount, true);
        const toRemove = new Set(groups.flat());
        const remaining = Array.from({ length: pageCount }, (_, i) => i).filter(
          (i) => !toRemove.has(i),
        );
        if (!remaining.length) {
          return {
            valid: false,
            groups: [],
            error: 'Cannot remove every page from the document.',
          };
        }
        return { valid: true, groups: [remaining], error: '' };
      }
      const groups = parseRangeGroups(rangeInput, pageCount, true);
      return { valid: true, groups, error: '' };
    } catch (err) {
      return {
        valid: false,
        groups: [],
        error: err instanceof Error ? err.message : 'Invalid page range.',
      };
    }
  }, [pageCount, mode, rangeInput, everyN]);

  const handleSplit = async () => {
    if (!bytes || !file || !outputPlan.valid) return;
    setBusy(true);
    setProgress(10);
    setStatus({ type: 'info', message: 'Processing PDF pages locally...' });

    try {
      const src = await loadPdfLibDoc(bytes);
      const base = sanitizeBaseName(prefix || file.name);
      const groups = outputPlan.groups;

      const makePdfBytes = async (indices: number[]) => {
        const out = await PDFDocument.create();
        out.setCreator('BitsFlow by Grawity');
        const copied = await out.copyPages(src, indices);
        copied.forEach((p) => out.addPage(p));
        return await out.save();
      };

      if (groups.length === 1) {
        const outBytes = await makePdfBytes(groups[0]);
        const suffix =
          mode === 'remove'
            ? '-cleaned'
            : mode === 'extract'
              ? '-extracted'
              : '-part-01';
        const outName = sanitizeOutputFilename(`${base}${suffix}`, 'pdf');
        downloadBlob(
          new Blob([new Uint8Array(outBytes)], { type: 'application/pdf' }),
          outName,
        );
        setProgress(100);
        setStatus({
          type: 'success',
          message: `Downloaded ${outName} (${groups[0].length} page${groups[0].length === 1 ? '' : 's'}).`,
        });
      } else if (bundleAsZip) {
        if (groups.length > WORKSPACE_LIMITS.MAX_ZIP_ENTRIES) {
          throw new Error(
            `ZIP export is limited to ${WORKSPACE_LIMITS.MAX_ZIP_ENTRIES} files per batch.`,
          );
        }
        const entries: ZipEntryInput[] = [];
        for (let i = 0; i < groups.length; i++) {
          const outBytes = await makePdfBytes(groups[i]);
          entries.push({
            name: `${base}-part-${String(i + 1).padStart(2, '0')}.pdf`,
            data: new Uint8Array(outBytes),
          });
          setProgress(Math.round(((i + 1) / groups.length) * 85));
        }
        const zipBlob = await createZipBlob(entries);
        const zipName = sanitizeOutputFilename(`${base}-split`, 'zip');
        downloadBlob(zipBlob, zipName);
        setProgress(100);
        setStatus({
          type: 'success',
          message: `Packaged ${groups.length} PDF files into ${zipName} (${formatBytes(zipBlob.size)}).`,
        });
      } else {
        for (let i = 0; i < groups.length; i++) {
          const outBytes = await makePdfBytes(groups[i]);
          downloadBlob(
            new Blob([new Uint8Array(outBytes)], { type: 'application/pdf' }),
            sanitizeOutputFilename(
              `${base}-part-${String(i + 1).padStart(2, '0')}`,
              'pdf',
            ),
          );
          setProgress(Math.round(((i + 1) / groups.length) * 100));
          await new Promise((r) => setTimeout(r, 160));
        }
        setStatus({
          type: 'success',
          message: `Downloaded ${groups.length} separate PDF files.`,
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
        toolId="split"
        categoryLabel="PDF Tools"
        breadcrumbLabel="Split"
        title="Split PDF"
        description="Select pages visually, split into custom ranges or fixed intervals, remove pages, and download individually or as a ZIP archive."
        onBack={onBack}
        onReset={resetWorkspace}
        hasContent={Boolean(file)}
      />

      <div className="rounded-xl border border-[#E5E7EB] bg-white p-5 sm:p-6 dark:border-[#23283B] dark:bg-[#131620]">
        {!file ? (
          <DropZone
            accept="application/pdf,.pdf"
            title="Drop your PDF here"
            subtitle="or browse files · PDF only · Up to 150 MB / 500 pages"
            buttonText="Browse PDF file"
            onFiles={loadFile}
          />
        ) : (
          <>
            <div className="flex flex-wrap items-center justify-between gap-3 rounded-lg border border-[#E5E7EB] bg-[#F7F8FA] p-3.5 dark:border-[#23283B] dark:bg-[#090B10]">
              <div className="min-w-0">
                <div className="truncate text-[14px] font-semibold text-[#172033] dark:text-white">
                  {file.name}
                </div>
                <div className="tabular-meta text-[12px] text-[#667085] dark:text-[#A1AAC0]">
                  {pageCount} pages · {formatBytes(file.size)} ·{' '}
                  {selectedPages.size} selected
                </div>
              </div>
              <button
                type="button"
                onClick={resetWorkspace}
                className="rounded-lg border border-[#E5E7EB] bg-white px-3 py-1.5 text-[12px] font-medium text-[#172033] transition hover:bg-[#F7F8FA] dark:border-[#23283B] dark:bg-[#131620] dark:text-[#E5E7EB] dark:hover:border-[#3B4963] dark:hover:bg-[#1B2030] dark:hover:text-white"
              >
                Replace PDF
              </button>
            </div>

            {thumbs.length > 0 && (
              <div className="mt-5">
                <div className="mb-2.5 flex flex-wrap items-center justify-between gap-2">
                  <span className="tabular-meta text-[13px] font-semibold text-[#172033] dark:text-white">
                    Page previews ({selectedPages.size}/{pageCount} selected)
                  </span>
                  <div className="flex flex-wrap gap-1.5">
                    <button
                      type="button"
                      onClick={() =>
                        applySelection(
                          new Set(
                            Array.from({ length: pageCount }, (_, i) => i + 1),
                          ),
                        )
                      }
                      className="inline-flex items-center gap-1 rounded-lg border border-[#E5E7EB] bg-white px-2.5 py-1 text-[12px] font-medium text-[#172033] transition hover:bg-[#F7F8FA] dark:border-[#23283B] dark:bg-[#090B10] dark:text-[#E5E7EB] dark:hover:border-[#3B4963] dark:hover:bg-[#1B2030] dark:hover:text-white"
                    >
                      <CheckSquare size={13} /> Select all
                    </button>
                    <button
                      type="button"
                      onClick={() => applySelection(new Set())}
                      className="inline-flex items-center gap-1 rounded-lg border border-[#E5E7EB] bg-white px-2.5 py-1 text-[12px] font-medium text-[#172033] transition hover:bg-[#F7F8FA] dark:border-[#23283B] dark:bg-[#090B10] dark:text-[#E5E7EB] dark:hover:border-[#3B4963] dark:hover:bg-[#1B2030] dark:hover:text-white"
                    >
                      <Square size={13} /> Clear
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        const inv = new Set<number>();
                        for (let i = 1; i <= pageCount; i++) {
                          if (!selectedPages.has(i)) inv.add(i);
                        }
                        applySelection(inv);
                      }}
                      className="rounded-lg border border-[#E5E7EB] bg-white px-2.5 py-1 text-[12px] font-medium text-[#172033] transition hover:bg-[#F7F8FA] dark:border-[#23283B] dark:bg-[#090B10] dark:text-[#E5E7EB] dark:hover:border-[#3B4963] dark:hover:bg-[#1B2030] dark:hover:text-white"
                    >
                      Invert
                    </button>
                    <button
                      type="button"
                      onClick={() =>
                        applySelection(
                          new Set(
                            Array.from(
                              { length: pageCount },
                              (_, i) => i + 1,
                            ).filter((n) => n % 2 === 1),
                          ),
                        )
                      }
                      className="rounded-lg border border-[#E5E7EB] bg-white px-2.5 py-1 text-[12px] font-medium text-[#172033] transition hover:bg-[#F7F8FA] dark:border-[#23283B] dark:bg-[#090B10] dark:text-[#E5E7EB] dark:hover:border-[#3B4963] dark:hover:bg-[#1B2030] dark:hover:text-white"
                    >
                      Odd
                    </button>
                    <button
                      type="button"
                      onClick={() =>
                        applySelection(
                          new Set(
                            Array.from(
                              { length: pageCount },
                              (_, i) => i + 1,
                            ).filter((n) => n % 2 === 0),
                          ),
                        )
                      }
                      className="rounded-lg border border-[#E5E7EB] bg-white px-2.5 py-1 text-[12px] font-medium text-[#172033] transition hover:bg-[#F7F8FA] dark:border-[#23283B] dark:bg-[#090B10] dark:text-[#E5E7EB] dark:hover:border-[#3B4963] dark:hover:bg-[#1B2030] dark:hover:text-white"
                    >
                      Even
                    </button>
                  </div>
                </div>

                <div className="grid max-h-[380px] grid-cols-3 gap-2.5 overflow-y-auto rounded-lg border border-[#E5E7EB] bg-[#F7F8FA] p-3 sm:grid-cols-5 md:grid-cols-6 dark:border-[#23283B] dark:bg-[#090B10]">
                  {thumbs.map((t) => {
                    const selected = selectedPages.has(t.pageNumber);
                    return (
                      <div
                        key={t.pageNumber}
                        role="button"
                        tabIndex={0}
                        aria-pressed={selected}
                        onClick={() => togglePage(t.pageNumber)}
                        onKeyDown={(e) => {
                          if (e.key === 'Enter' || e.key === ' ') {
                            e.preventDefault();
                            togglePage(t.pageNumber);
                          }
                        }}
                        className={`group relative cursor-pointer rounded-lg border p-2 text-center transition ${
                          selected
                            ? 'border-[#5146E5] bg-[#5146E5]/8 ring-1 ring-[#5146E5] dark:border-[#6366F1] dark:bg-[#6366F1]/15'
                            : 'border-[#E5E7EB] bg-white hover:border-[#9CA3AF] dark:border-[#23283B] dark:bg-[#131620] dark:hover:border-[#475569]'
                        }`}
                      >
                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            setZoomThumb(t);
                          }}
                          title="Inspect page"
                          aria-label={`Inspect page ${t.pageNumber}`}
                          className="absolute right-2 top-2 rounded border border-[#E5E7EB] bg-white p-1 text-[#667085] opacity-0 transition group-hover:opacity-100 hover:text-[#172033] dark:border-[#23283B] dark:bg-[#131620] dark:text-[#A1AAC0] dark:hover:border-[#3B4963] dark:hover:bg-[#1B2030] dark:hover:text-white"
                        >
                          <Maximize2 size={12} />
                        </button>
                        <img
                          src={t.url}
                          alt={`Page ${t.pageNumber}`}
                          className="mb-1.5 h-28 w-full rounded border border-[#E5E7EB] bg-white object-contain dark:border-[#23283B]"
                        />
                        <span
                          className={`tabular-meta text-[12px] font-medium ${
                            selected
                              ? 'text-[#5146E5] dark:text-[#818CF8]'
                              : 'text-[#667085] dark:text-[#A1AAC0]'
                          }`}
                        >
                          Page {t.pageNumber}
                        </span>
                      </div>
                    );
                  })}
                </div>
              </div>
            )}

            <div className="mt-5 grid gap-3 sm:grid-cols-2">
              <div className="rounded-lg border border-[#E5E7EB] bg-[#F7F8FA] p-4 dark:border-[#23283B] dark:bg-[#090B10]">
                <label className="block text-[13px] font-semibold text-[#172033] dark:text-white">
                  Output settings
                </label>
                <select
                  value={mode}
                  onChange={(e) => setMode(e.target.value as SplitMode)}
                  className="mt-2 w-full rounded-lg border border-[#E5E7EB] bg-white px-3 py-2 text-[13px] text-[#172033] dark:border-[#23283B] dark:bg-[#131620] dark:text-white"
                >
                  <option value="ranges">Split into ranges (Multiple files via ;)</option>
                  <option value="everyN">Split every N pages</option>
                  <option value="each">One PDF per page</option>
                  <option value="extract">Extract selected pages into one PDF</option>
                  <option value="remove">Remove selected pages (keep rest)</option>
                </select>
                <p className="mt-2 text-[12px] text-[#667085] dark:text-[#A1AAC0]">
                  {mode === 'ranges' &&
                    'Example: 1-7; 8-10; 11-15 creates 3 files. Commas group pages into one file.'}
                  {mode === 'everyN' &&
                    'Automatically divides the PDF into fixed N-page chunks.'}
                  {mode === 'each' &&
                    'Exports every individual page as its own PDF.'}
                  {mode === 'extract' &&
                    'Combines selected pages into a single PDF document.'}
                  {mode === 'remove' &&
                    'Deletes selected pages and exports the remaining document.'}
                </p>
              </div>

              <div className="rounded-lg border border-[#E5E7EB] bg-[#F7F8FA] p-4 dark:border-[#23283B] dark:bg-[#090B10]">
                {mode === 'everyN' ? (
                  <>
                    <label className="block text-[13px] font-semibold text-[#172033] dark:text-white">
                      Pages per split file
                    </label>
                    <input
                      type="number"
                      min={1}
                      max={Math.max(1, pageCount)}
                      value={everyN}
                      onChange={(e) => setEveryN(Number(e.target.value) || 1)}
                      className="tabular-meta mt-2 w-full rounded-lg border border-[#E5E7EB] bg-white px-3 py-2 text-[13px] text-[#172033] dark:border-[#23283B] dark:bg-[#131620] dark:text-white"
                    />
                    <p className="tabular-meta mt-2 text-[12px] text-[#667085] dark:text-[#A1AAC0]">
                      Will produce {Math.ceil(pageCount / Math.max(1, everyN))}{' '}
                      output PDF(s).
                    </p>
                  </>
                ) : (
                  <>
                    <label className="block text-[13px] font-semibold text-[#172033] dark:text-white">
                      Page ranges
                    </label>
                    <input
                      type="text"
                      disabled={mode === 'each'}
                      value={rangeInput}
                      onChange={(e) => setRangeInput(e.target.value)}
                      placeholder="Example: 1-7; 8-10; 11-15"
                      className="tabular-meta mt-2 w-full rounded-lg border border-[#E5E7EB] bg-white px-3 py-2 text-[13px] text-[#172033] placeholder:text-[#9CA3AF] disabled:opacity-45 dark:border-[#23283B] dark:bg-[#131620] dark:text-white"
                    />
                    <p className="tabular-meta mt-2 text-[12px] text-[#667085] dark:text-[#A1AAC0]">
                      {outputPlan.valid
                        ? `Output plan: ${outputPlan.groups.length} file(s) (${outputPlan.groups
                            .slice(0, 4)
                            .map((g) => `${g.length}p`)
                            .join(', ')}${outputPlan.groups.length > 4 ? '…' : ''}).`
                        : outputPlan.error}
                    </p>
                  </>
                )}
              </div>
            </div>

            <div className="mt-3 grid gap-3 sm:grid-cols-2">
              <label className="rounded-lg border border-[#E5E7EB] bg-[#F7F8FA] p-3.5 dark:border-[#23283B] dark:bg-[#090B10]">
                <span className="block text-[12px] font-semibold text-[#172033] dark:text-[#E5E7EB]">
                  Output filename prefix
                </span>
                <input
                  type="text"
                  value={prefix}
                  onChange={(e) => setPrefix(e.target.value)}
                  className="mt-1.5 w-full rounded-lg border border-[#E5E7EB] bg-white px-3 py-2 text-[13px] text-[#172033] dark:border-[#23283B] dark:bg-[#131620] dark:text-white"
                />
              </label>

              <label className="flex cursor-pointer items-center gap-3 rounded-lg border border-[#E5E7EB] bg-[#F7F8FA] p-3.5 dark:border-[#23283B] dark:bg-[#090B10]">
                <input
                  type="checkbox"
                  checked={bundleAsZip}
                  onChange={(e) => setBundleAsZip(e.target.checked)}
                  className="h-4 w-4 accent-[#5146E5]"
                />
                <div className="flex items-center gap-2">
                  <Archive size={16} className="text-[#5146E5] dark:text-[#818CF8]" />
                  <div>
                    <span className="block text-[13px] font-semibold text-[#172033] dark:text-white">
                      Package multiple files as a ZIP archive
                    </span>
                    <span className="block text-[12px] text-[#667085] dark:text-[#A1AAC0]">
                      Single compressed download for 2+ split PDFs
                    </span>
                  </div>
                </div>
              </label>
            </div>
          </>
        )}

        <div className="mt-6 flex flex-col items-stretch justify-between gap-3 border-t border-[#E5E7EB] pt-5 sm:flex-row sm:items-center dark:border-[#23283B]">
          <div className="tabular-meta text-[13px] text-[#667085] dark:text-[#A1AAC0]">
            {!file
              ? 'Select a PDF file above to enable splitting.'
              : outputPlan.valid
                ? `Ready to generate ${outputPlan.groups.length} output file(s).`
                : outputPlan.error}
          </div>
          <button
            type="button"
            disabled={!file || !outputPlan.valid || busy}
            onClick={handleSplit}
            className="inline-flex items-center justify-center gap-2 rounded-lg bg-[#5146E5] px-5 py-2.5 text-[14px] font-medium text-white transition hover:bg-[#4338CA] disabled:cursor-not-allowed disabled:opacity-45"
          >
            <Scissors size={16} />
            {busy
              ? 'Processing...'
              : mode === 'remove'
                ? 'Remove Selected & Download'
                : 'Split PDF'}
          </button>
        </div>

        <StatusBanner status={status} progress={progress} />
      </div>

      {zoomThumb &&
        typeof document !== 'undefined' &&
        createPortal(
          <div
            role="dialog"
            aria-modal="true"
            aria-label={`Inspect page ${zoomThumb.pageNumber}`}
            className="bf-fade-in fixed inset-0 z-50 flex items-center justify-center bg-[#090b10]/75 p-4"
            onClick={() => setZoomThumb(null)}
          >
            <div
              className="bf-pop-in max-h-[90vh] max-w-2xl rounded-xl border border-[#E5E7EB] bg-white p-4 shadow-2xl dark:border-[#23283B] dark:bg-[#131620]"
              onClick={(e) => e.stopPropagation()}
            >
              <div className="mb-3 flex items-center justify-between">
                <span className="tabular-meta text-[13px] font-semibold text-[#172033] dark:text-white">
                  Page {zoomThumb.pageNumber}
                </span>
                <button
                  type="button"
                  onClick={() => setZoomThumb(null)}
                  className="rounded-lg border border-[#E5E7EB] p-1 text-[#667085] transition hover:bg-[#F7F8FA] hover:text-[#172033] dark:border-[#23283B] dark:text-[#A1AAC0] dark:hover:bg-[#1B2030] dark:hover:text-white"
                >
                  <X size={16} />
                </button>
              </div>
              <img
                src={zoomThumb.url}
                alt={`Page ${zoomThumb.pageNumber}`}
                className="max-h-[76vh] rounded border border-[#E5E7EB] bg-white object-contain dark:border-[#23283B]"
              />
            </div>
          </div>,
          document.body,
        )}
    </div>
  );
};
