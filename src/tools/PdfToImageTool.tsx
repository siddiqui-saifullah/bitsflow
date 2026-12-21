import React, { useState } from 'react';
import { Archive, Download, Image as ImageIcon } from 'lucide-react';
import { ChainWorkflowBar } from '../components/ChainWorkflowBar';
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
import {
  friendlyPdfError,
  getPdfJsDoc,
  oneBasedSetToRangeString,
  parseSingleRangeList,
  renderPageToCanvas,
  renderPageToDataUrl,
} from '../utils/pdfUtils';
import { useStagedToolFiles } from '../utils/toolChain';
import { createZipBlob, ZipEntryInput } from '../utils/zipUtils';

interface RenderedPage {
  pageNumber: number;
  dataUrl: string;
  blob: Blob;
}

export const PdfToImageTool: React.FC<{ onBack: () => void }> = ({
  onBack,
}) => {
  const [file, setFile] = useState<File | null>(null);
  const [bytes, setBytes] = useState<ArrayBuffer | null>(null);
  const [pageCount, setPageCount] = useState(0);

  const [format, setFormat] = useState<'image/png' | 'image/jpeg' | 'image/webp'>(
    'image/png',
  );
  const [dpiScale, setDpiScale] = useState<number>(2);
  const [quality, setQuality] = useState<number>(0.92);
  const [pageRange, setPageRange] = useState('');
  const [sourceThumbs, setSourceThumbs] = useState<{ pageNumber: number; url: string }[]>([]);
  const [selectedThumbs, setSelectedThumbs] = useState<Set<number>>(new Set());

  const [results, setResults] = useState<RenderedPage[]>([]);
  const [busy, setBusy] = useState(false);
  const [progress, setProgress] = useState<number | null>(null);
  const [status, setStatus] = useState<StatusState | null>(null);

  const resetWorkspace = () => {
    setFile(null);
    setBytes(null);
    setPageCount(0);
    setSourceThumbs([]);
    setSelectedThumbs(new Set());
    setResults([]);
    setPageRange('');
    setProgress(null);
    setStatus(null);
  };

  const togglePreviewPage = (pageNum: number) => {
    const next = new Set(selectedThumbs);
    if (next.has(pageNum)) next.delete(pageNum);
    else next.add(pageNum);
    setSelectedThumbs(next);
    setPageRange(next.size > 0 ? oneBasedSetToRangeString(next) : '');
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
      setSourceThumbs([]);
      setSelectedThumbs(new Set());
      setResults([]);
      setPageRange('');
      setStatus({
        type: 'success',
        message: `Loaded "${f.name}" (${proxy.numPages} pages). Configure export format and convert.`,
      });

      const count = Math.min(proxy.numPages, 12);
      const rendered: { pageNumber: number; url: string }[] = [];
      for (let p = 1; p <= count; p++) {
        const url = await renderPageToDataUrl(proxy, p, 0.45, 'image/jpeg', 0.8);
        rendered.push({ pageNumber: p, url });
      }
      setSourceThumbs(rendered);
    } catch (err) {
      resetWorkspace();
      setStatus({ type: 'error', message: friendlyPdfError(err) });
    } finally {
      if (proxy) await proxy.destroy().catch(() => {});
    }
  };

  useStagedToolFiles('pdf-to-img', (incoming) => {
    void loadFile(incoming);
  });

  const ext =
    format === 'image/png' ? 'png' : format === 'image/jpeg' ? 'jpg' : 'webp';

  const handleConvert = async () => {
    if (!bytes || !file) return;
    setBusy(true);
    setProgress(5);
    setResults([]);
    setStatus({ type: 'info', message: 'Rendering PDF pages to images...' });

    let proxy: Awaited<ReturnType<typeof getPdfJsDoc>> | null = null;
    try {
      const indices = parseSingleRangeList(pageRange, pageCount);
      proxy = await getPdfJsDoc(bytes);
      const out: RenderedPage[] = [];

      for (let i = 0; i < indices.length; i++) {
        const pageNum = indices[i] + 1;
        const canvas = await renderPageToCanvas(proxy, pageNum, dpiScale);
        const blob = await new Promise<Blob>((resolve, reject) => {
          canvas.toBlob(
            (b) => (b ? resolve(b) : reject(new Error('Image encoding failed'))),
            format,
            quality,
          );
        });
        const dataUrl = canvas.toDataURL(format, quality);
        out.push({ pageNumber: pageNum, dataUrl, blob });
        setProgress(Math.round(((i + 1) / indices.length) * 100));
      }

      setResults(out);
      setStatus({
        type: 'success',
        message: `Rendered ${out.length} page(s) to ${ext.toUpperCase()}.`,
      });
    } catch (err) {
      setStatus({ type: 'error', message: friendlyPdfError(err) });
    } finally {
      if (proxy) await proxy.destroy().catch(() => {});
      setBusy(false);
      setTimeout(() => setProgress(null), 1400);
    }
  };

  const downloadZip = async () => {
    if (!file || !results.length) return;
    const base = sanitizeBaseName(file.name);
    const entries: ZipEntryInput[] = [];
    for (const item of results) {
      entries.push({
        name: `${base}-page-${String(item.pageNumber).padStart(2, '0')}.${ext}`,
        data: new Uint8Array(await item.blob.arrayBuffer()),
      });
    }
    const zip = await createZipBlob(entries);
    downloadBlob(zip, sanitizeOutputFilename(`${base}-images`, 'zip'));
  };

  return (
    <div>
      <ToolHeader
        toolId="pdf-to-img"
        categoryLabel="PDF Tools"
        breadcrumbLabel="PDF to Images"
        title="PDF to Images"
        description="Render PDF pages to crisp PNG, JPG, or WebP images at selectable resolution and export individually or as a ZIP."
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
              ? `${pageCount} pages · ${formatBytes(file.size)}`
              : 'or browse files · PDF only · PNG, JPG, and WebP output'
          }
          buttonText={file ? 'Replace PDF' : 'Browse PDF file'}
          onFiles={loadFile}
        />

        {file && (
          <div className="mt-5 grid gap-3 sm:grid-cols-4">
            <label className="rounded-lg border border-[#E5E7EB] bg-[#F7F8FA] p-3.5 dark:border-[#23283B] dark:bg-[#090B10]">
              <span className="block text-[12px] font-semibold text-[#172033] dark:text-[#E5E7EB]">
                Image format
              </span>
              <select
                value={format}
                onChange={(e) =>
                  setFormat(
                    e.target.value as 'image/png' | 'image/jpeg' | 'image/webp',
                  )
                }
                className="mt-1.5 w-full rounded-lg border border-[#E5E7EB] bg-white px-2.5 py-2 text-[13px] text-[#172033] dark:border-[#23283B] dark:bg-[#131620] dark:text-white"
              >
                <option value="image/png">PNG (Lossless)</option>
                <option value="image/jpeg">JPG (Compact)</option>
                <option value="image/webp">WebP (Modern)</option>
              </select>
            </label>

            <label className="rounded-lg border border-[#E5E7EB] bg-[#F7F8FA] p-3.5 dark:border-[#23283B] dark:bg-[#090B10]">
              <span className="block text-[12px] font-semibold text-[#172033] dark:text-[#E5E7EB]">
                Resolution scale
              </span>
              <select
                value={dpiScale}
                onChange={(e) => setDpiScale(Number(e.target.value))}
                className="mt-1.5 w-full rounded-lg border border-[#E5E7EB] bg-white px-2.5 py-2 text-[13px] text-[#172033] dark:border-[#23283B] dark:bg-[#131620] dark:text-white"
              >
                <option value={1}>Standard (1x · ~72 DPI)</option>
                <option value={2}>High (2x · ~144 DPI)</option>
                <option value={3}>Print (3x · ~216 DPI)</option>
              </select>
            </label>

            <label className="rounded-lg border border-[#E5E7EB] bg-[#F7F8FA] p-3.5 dark:border-[#23283B] dark:bg-[#090B10]">
              <span className="block text-[12px] font-semibold text-[#172033] dark:text-[#E5E7EB]">
                Pages (optional)
              </span>
              <input
                type="text"
                value={pageRange}
                onChange={(e) => {
                  setPageRange(e.target.value);
                  if (!e.target.value.trim()) setSelectedThumbs(new Set());
                }}
                placeholder={`All (1-${pageCount})`}
                className="tabular-meta mt-1.5 w-full rounded-lg border border-[#E5E7EB] bg-white px-2.5 py-2 text-[13px] text-[#172033] placeholder:text-[#9CA3AF] dark:border-[#23283B] dark:bg-[#131620] dark:text-white"
              />
            </label>

            <label className="rounded-lg border border-[#E5E7EB] bg-[#F7F8FA] p-3.5 dark:border-[#23283B] dark:bg-[#090B10]">
              <span className="tabular-meta block text-[12px] font-semibold text-[#172033] dark:text-[#E5E7EB]">
                Quality ({Math.round(quality * 100)}%)
              </span>
              <input
                type="range"
                min={0.4}
                max={1}
                step={0.04}
                disabled={format === 'image/png'}
                value={quality}
                onChange={(e) => setQuality(Number(e.target.value))}
                className="mt-3 w-full accent-[#5146E5] disabled:opacity-35"
              />
            </label>
          </div>
        )}

        {file && results.length === 0 && sourceThumbs.length > 0 && (
          <div className="mt-4 rounded-xl border border-[#E5E7EB] bg-[#F7F8FA] p-3.5 dark:border-[#23283B] dark:bg-[#090B10]">
            <div className="mb-2.5 flex items-center justify-between gap-2">
              <span className="tabular-meta text-[12px] font-semibold text-[#172033] dark:text-white">
                Page Preview — click pages to filter export ({selectedThumbs.size > 0 ? `${selectedThumbs.size} selected` : `All ${pageCount} pages`})
              </span>
              {selectedThumbs.size > 0 && (
                <button
                  type="button"
                  onClick={() => {
                    setSelectedThumbs(new Set());
                    setPageRange('');
                  }}
                  className="text-[12px] font-medium text-[#5146E5] hover:underline dark:text-[#818CF8]"
                >
                  Select all
                </button>
              )}
            </div>
            <div className="grid grid-cols-3 gap-2.5 sm:grid-cols-6">
              {sourceThumbs.map((t) => {
                const selected = selectedThumbs.has(t.pageNumber);
                return (
                  <button
                    key={t.pageNumber}
                    type="button"
                    onClick={() => togglePreviewPage(t.pageNumber)}
                    className={`rounded-lg border p-1.5 text-center transition ${
                      selected
                        ? 'border-[#5146E5] bg-[#EEF2FF] ring-1 ring-[#5146E5] dark:border-[#6366F1] dark:bg-[#6366F1]/20'
                        : 'border-[#E5E7EB] bg-white hover:border-[#5146E5] dark:border-[#23283B] dark:bg-[#131620] dark:hover:border-[#6366F1]'
                    }`}
                  >
                    <img
                      src={t.url}
                      alt={`Page ${t.pageNumber}`}
                      className="h-24 w-full rounded bg-white object-contain"
                    />
                    <div className="tabular-meta mt-1 text-[11px] font-medium text-[#667085] dark:text-[#A1AAC0]">
                      p.{t.pageNumber}
                    </div>
                  </button>
                );
              })}
            </div>
          </div>
        )}

        <div className="mt-6 flex flex-wrap items-center justify-between gap-3 border-t border-[#E5E7EB] pt-5 dark:border-[#23283B]">
          <div className="text-[13px] text-[#667085] dark:text-[#A1AAC0]">
            {file
              ? `Ready to render pages from ${file.name}.`
              : 'Select a PDF file above to render images.'}
          </div>
          <div className="flex flex-wrap items-center gap-2.5">
            {results.length > 1 && (
              <button
                type="button"
                onClick={downloadZip}
                className="inline-flex items-center gap-2 rounded-lg border border-[#E5E7EB] bg-white px-4 py-2.5 text-[14px] font-medium text-[#172033] transition hover:bg-[#F7F8FA] dark:border-[#23283B] dark:bg-[#090B10] dark:text-white dark:hover:border-[#3B4963] dark:hover:bg-[#1B2030]"
              >
                <Archive size={16} />
                Download ZIP
              </button>
            )}
            <button
              type="button"
              disabled={!file || busy}
              onClick={handleConvert}
              className="inline-flex items-center gap-2 rounded-lg bg-[#5146E5] px-5 py-2.5 text-[14px] font-medium text-white transition hover:bg-[#4338CA] disabled:cursor-not-allowed disabled:opacity-45"
            >
              <ImageIcon size={16} />
              {busy ? 'Rendering...' : 'Convert to Images'}
            </button>
          </div>
        </div>

        <StatusBanner status={status} progress={progress} />

        {results.length > 0 && (
          <>
            <div className="mt-6 grid grid-cols-2 gap-3 sm:grid-cols-4">
              {results.map((item) => (
                <div
                  key={item.pageNumber}
                  className="rounded-lg border border-[#E5E7EB] bg-[#F7F8FA] p-2.5 dark:border-[#23283B] dark:bg-[#090B10]"
                >
                  <img
                    src={item.dataUrl}
                    alt={`Page ${item.pageNumber}`}
                    className="mb-2 h-36 w-full rounded border border-[#E5E7EB] bg-white object-contain dark:border-[#23283B]"
                  />
                  <div className="tabular-meta flex items-center justify-between text-[12px]">
                    <span className="text-[#667085] dark:text-[#A1AAC0]">
                      p.{item.pageNumber} · {formatBytes(item.blob.size)}
                    </span>
                    <button
                      type="button"
                      onClick={() =>
                        downloadBlob(
                          item.blob,
                          sanitizeOutputFilename(
                            `${sanitizeBaseName(file?.name || 'pdf')}-p${item.pageNumber}`,
                            ext,
                          ),
                        )
                      }
                      className="rounded-md border border-[#E5E7EB] bg-white p-1.5 text-[#5146E5] transition hover:bg-[#F7F8FA] dark:border-[#23283B] dark:bg-[#131620] dark:text-[#818CF8] dark:hover:border-[#3B4963] dark:hover:bg-[#1B2030]"
                      title="Download image"
                      aria-label={`Download page ${item.pageNumber}`}
                    >
                      <Download size={14} />
                    </button>
                  </div>
                </div>
              ))}
            </div>
            <ChainWorkflowBar
              sourceLabel="PDF to Images"
              buildFiles={() =>
                results.map(
                  (item) =>
                    new File(
                      [item.blob],
                      sanitizeOutputFilename(
                        `${sanitizeBaseName(file?.name || 'pdf')}-p${item.pageNumber}`,
                        ext,
                      ),
                      { type: item.blob.type || format },
                    ),
                )
              }
              actions={[
                { targetToolId: 'image-studio', label: 'Batch Compress / Resize' },
                { targetToolId: 'document-scanner', label: 'Clean & Enhance Scan' },
                { targetToolId: 'exact-kb-image', label: 'Compress Page 1 to KB' },
                { targetToolId: 'image-exif-cleaner', label: 'Strip Image Metadata' },
                { targetToolId: 'zip-toolkit', label: 'Bundle as ZIP' },
              ]}
            />
          </>
        )}
      </div>
    </div>
  );
};
