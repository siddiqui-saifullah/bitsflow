import React, { useState } from 'react';
import { StandardFonts, degrees, rgb } from 'pdf-lib';
import { Download, Eye, Stamp } from 'lucide-react';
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
  parseSingleRangeList,
  renderPageToDataUrl,
  toPdfWinAnsiSafe,
} from '../utils/pdfUtils';
import { useStagedToolFiles } from '../utils/toolChain';

function hexToRgbTuple(hex: string): [number, number, number] {
  const clean = hex.replace('#', '');
  const expanded =
    clean.length === 3 ? clean.replace(/(.)/g, '$1$1') : clean;
  const num = /^[0-9a-fA-F]{6}$/.test(expanded) ? parseInt(expanded, 16) : 0x5146e5;
  return [
    ((num >> 16) & 255) / 255,
    ((num >> 8) & 255) / 255,
    (num & 255) / 255,
  ];
}

export const WatermarkTool: React.FC<{ onBack: () => void }> = ({ onBack }) => {
  const [file, setFile] = useState<File | null>(null);
  const [bytes, setBytes] = useState<ArrayBuffer | null>(null);
  const [pageCount, setPageCount] = useState(0);
  const [page1PreviewUrl, setPage1PreviewUrl] = useState<string | null>(null);

  const [enableWatermark, setEnableWatermark] = useState(true);
  const [wmText, setWmText] = useState('CONFIDENTIAL');
  const [wmLayout, setWmLayout] = useState<'diagonal' | 'center' | 'tiled'>(
    'diagonal',
  );
  const [wmOpacity, setWmOpacity] = useState(0.22);
  const [wmSize, setWmSize] = useState(42);
  const [wmColor, setWmColor] = useState('#5146E5');
  const [pageRange, setPageRange] = useState('');

  const [enableNumbers, setEnableNumbers] = useState(true);
  const [numPosition, setNumPosition] = useState<
    'bottom-center' | 'bottom-right' | 'bottom-left' | 'top-right'
  >('bottom-center');
  const [numFormat, setNumFormat] = useState<'short' | 'full'>('full');

  const [busy, setBusy] = useState(false);
  const [status, setStatus] = useState<StatusState | null>(null);
  const [stampedResult, setStampedResult] = useState<{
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
    setPage1PreviewUrl(null);
    setPageRange('');
    setStampedResult(null);
    setPreviewTarget(null);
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

    try {
      const buf = await f.arrayBuffer();
      const doc = await loadPdfLibDoc(buf);
      setFile(f);
      setBytes(buf);
      setPageCount(doc.getPageCount());
      setPage1PreviewUrl(null);
      setPageRange('');
      setStatus({
        type: 'success',
        message: `Loaded "${f.name}" (${doc.getPageCount()} pages).`,
      });
      getPdfJsDoc(buf)
        .then(async (proxy) => {
          try {
            const url = await renderPageToDataUrl(proxy, 1, 0.85, 'image/jpeg', 0.82);
            setPage1PreviewUrl(url);
          } finally {
            await proxy.destroy().catch(() => {});
          }
        })
        .catch(() => {});
    } catch (err) {
      resetWorkspace();
      setStatus({ type: 'error', message: friendlyPdfError(err) });
    }
  };

  useStagedToolFiles('watermark', (incoming) => {
    void loadFile(incoming);
  });

  const handleApply = async () => {
    if (!bytes || !file) return;
    if (!enableWatermark && !enableNumbers) {
      setStatus({
        type: 'error',
        message: 'Enable at least a watermark or page numbering.',
      });
      return;
    }

    setBusy(true);
    setStatus({ type: 'info', message: 'Applying watermark and page numbers...' });

    try {
      const doc = await loadPdfLibDoc(bytes);
      const boldFont = await doc.embedFont(StandardFonts.HelveticaBold);
      const regFont = await doc.embedFont(StandardFonts.Helvetica);
      const pages = doc.getPages();
      const targetSet = new Set(parseSingleRangeList(pageRange, pages.length));
      const [r, g, b] = hexToRgbTuple(wmColor);

      pages.forEach((page, idx) => {
        if (!targetSet.has(idx)) return;
        const { width, height } = page.getSize();

        if (enableWatermark && wmText.trim()) {
          const text = toPdfWinAnsiSafe(wmText.trim());
          const textWidth = boldFont.widthOfTextAtSize(text, wmSize);

          if (wmLayout === 'tiled') {
            for (let y = 80; y < height; y += 170) {
              for (let x = 40; x < width; x += Math.max(190, textWidth + 60)) {
                page.drawText(text, {
                  x,
                  y,
                  size: Math.min(wmSize, 28),
                  font: boldFont,
                  color: rgb(r, g, b),
                  opacity: wmOpacity,
                  rotate: degrees(32),
                });
              }
            }
          } else {
            const angle = wmLayout === 'diagonal' ? 38 : 0;
            const rad = (angle * Math.PI) / 180;
            const cx = width / 2 - (textWidth / 2) * Math.cos(rad);
            const cy = height / 2 - (textWidth / 2) * Math.sin(rad);
            page.drawText(text, {
              x: cx,
              y: cy,
              size: wmSize,
              font: boldFont,
              color: rgb(r, g, b),
              opacity: wmOpacity,
              rotate: degrees(angle),
            });
          }
        }

        if (enableNumbers) {
          const label =
            numFormat === 'full'
              ? `Page ${idx + 1} of ${pages.length}`
              : `${idx + 1} / ${pages.length}`;
          const labelWidth = regFont.widthOfTextAtSize(label, 10);
          const margin = 24;
          const x =
            numPosition === 'bottom-left'
              ? margin
              : numPosition === 'bottom-right' || numPosition === 'top-right'
                ? width - labelWidth - margin
                : (width - labelWidth) / 2;
          const y = numPosition === 'top-right' ? height - 28 : 20;

          page.drawText(label, {
            x,
            y,
            size: 10,
            font: regFont,
            color: rgb(0.28, 0.32, 0.4),
          });
        }
      });

      const outBytes = await doc.save();
      const buffer = new Uint8Array(outBytes).buffer;
      const outName = sanitizeOutputFilename(
        `${sanitizeBaseName(file.name)}-stamped`,
        'pdf',
      );
      const blob = new Blob([buffer], { type: 'application/pdf' });
      downloadBlob(blob, outName);
      setStampedResult({ blob, bytes: buffer, filename: outName });
      setStatus({
        type: 'success',
        message: `Downloaded ${outName} (${targetSet.size} page(s) updated · ${formatBytes(blob.size)}).`,
      });
    } catch (err) {
      setStatus({ type: 'error', message: friendlyPdfError(err) });
    } finally {
      setBusy(false);
    }
  };

  return (
    <div>
      <ToolHeader
        toolId="watermark"
        categoryLabel="PDF Tools"
        breadcrumbLabel="Watermark"
        title="Watermark & Page Numbers"
        description="Apply diagonal, centered, or tiled text watermarks and automatic page numbering across selected pages."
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
              : 'or browse files · PDF only · Customize text, opacity, angle, and page numbers'
          }
          buttonText={file ? 'Replace PDF' : 'Browse PDF file'}
          onFiles={loadFile}
        />

        {file && (
          <div className="mt-5 grid gap-4 md:grid-cols-2">
            <div className="space-y-3 rounded-lg border border-[#E5E7EB] bg-[#F7F8FA] p-4 dark:border-[#23283B] dark:bg-[#090B10]">
              <label className="flex items-center gap-2 text-[14px] font-semibold text-[#172033] dark:text-white">
                <input
                  type="checkbox"
                  checked={enableWatermark}
                  onChange={(e) => setEnableWatermark(e.target.checked)}
                  className="h-4 w-4 accent-[#5146E5]"
                />
                Text watermark
              </label>

              <input
                type="text"
                disabled={!enableWatermark}
                value={wmText}
                onChange={(e) => setWmText(e.target.value)}
                placeholder="Watermark text..."
                className="w-full rounded-lg border border-[#E5E7EB] bg-white px-3 py-2 text-[13px] text-[#172033] disabled:opacity-45 dark:border-[#23283B] dark:bg-[#131620] dark:text-white"
              />

              <div className="grid grid-cols-2 gap-2.5">
                <label className="text-[12px] font-medium text-[#667085] dark:text-[#A1AAC0]">
                  Layout
                  <select
                    disabled={!enableWatermark}
                    value={wmLayout}
                    onChange={(e) =>
                      setWmLayout(
                        e.target.value as 'diagonal' | 'center' | 'tiled',
                      )
                    }
                    className="mt-1 w-full rounded-lg border border-[#E5E7EB] bg-white px-2.5 py-2 text-[13px] text-[#172033] dark:border-[#23283B] dark:bg-[#131620] dark:text-white"
                  >
                    <option value="diagonal">Diagonal</option>
                    <option value="center">Horizontal center</option>
                    <option value="tiled">Tiled grid</option>
                  </select>
                </label>
                <label className="text-[12px] font-medium text-[#667085] dark:text-[#A1AAC0]">
                  Color
                  <input
                    type="color"
                    disabled={!enableWatermark}
                    value={wmColor}
                    onChange={(e) => setWmColor(e.target.value)}
                    className="mt-1 h-[36px] w-full cursor-pointer rounded-lg border border-[#E5E7EB] bg-white p-1 dark:border-[#23283B] dark:bg-[#131620]"
                  />
                </label>
              </div>

              <div className="tabular-meta grid grid-cols-2 gap-2.5">
                <label className="text-[12px] font-medium text-[#667085] dark:text-[#A1AAC0]">
                  Opacity ({Math.round(wmOpacity * 100)}%)
                  <input
                    type="range"
                    min={0.05}
                    max={0.8}
                    step={0.05}
                    disabled={!enableWatermark}
                    value={wmOpacity}
                    onChange={(e) => setWmOpacity(Number(e.target.value))}
                    className="mt-2 w-full accent-[#5146E5]"
                  />
                </label>
                <label className="text-[12px] font-medium text-[#667085] dark:text-[#A1AAC0]">
                  Font size ({wmSize}pt)
                  <input
                    type="range"
                    min={16}
                    max={72}
                    step={2}
                    disabled={!enableWatermark}
                    value={wmSize}
                    onChange={(e) => setWmSize(Number(e.target.value))}
                    className="mt-2 w-full accent-[#5146E5]"
                  />
                </label>
              </div>
            </div>

            <div className="space-y-3 rounded-lg border border-[#E5E7EB] bg-[#F7F8FA] p-4 dark:border-[#23283B] dark:bg-[#090B10]">
              <label className="flex items-center gap-2 text-[14px] font-semibold text-[#172033] dark:text-white">
                <input
                  type="checkbox"
                  checked={enableNumbers}
                  onChange={(e) => setEnableNumbers(e.target.checked)}
                  className="h-4 w-4 accent-[#5146E5]"
                />
                Automatic page numbers
              </label>

              <div className="grid grid-cols-2 gap-2.5">
                <label className="text-[12px] font-medium text-[#667085] dark:text-[#A1AAC0]">
                  Position
                  <select
                    disabled={!enableNumbers}
                    value={numPosition}
                    onChange={(e) =>
                      setNumPosition(
                        e.target.value as
                          | 'bottom-center'
                          | 'bottom-right'
                          | 'bottom-left'
                          | 'top-right',
                      )
                    }
                    className="mt-1 w-full rounded-lg border border-[#E5E7EB] bg-white px-2.5 py-2 text-[13px] text-[#172033] dark:border-[#23283B] dark:bg-[#131620] dark:text-white"
                  >
                    <option value="bottom-center">Bottom center</option>
                    <option value="bottom-right">Bottom right</option>
                    <option value="bottom-left">Bottom left</option>
                    <option value="top-right">Top right</option>
                  </select>
                </label>

                <label className="text-[12px] font-medium text-[#667085] dark:text-[#A1AAC0]">
                  Format
                  <select
                    disabled={!enableNumbers}
                    value={numFormat}
                    onChange={(e) =>
                      setNumFormat(e.target.value as 'short' | 'full')
                    }
                    className="mt-1 w-full rounded-lg border border-[#E5E7EB] bg-white px-2.5 py-2 text-[13px] text-[#172033] dark:border-[#23283B] dark:bg-[#131620] dark:text-white"
                  >
                    <option value="full">Page 1 of N</option>
                    <option value="short">1 / N</option>
                  </select>
                </label>
              </div>

              <label className="block text-[12px] font-medium text-[#667085] dark:text-[#A1AAC0]">
                Target pages (optional)
                <input
                  type="text"
                  value={pageRange}
                  onChange={(e) => setPageRange(e.target.value)}
                  placeholder={`All pages (1-${pageCount})`}
                  className="tabular-meta mt-1 w-full rounded-lg border border-[#E5E7EB] bg-white px-3 py-2 text-[13px] text-[#172033] placeholder:text-[#9CA3AF] dark:border-[#23283B] dark:bg-[#131620] dark:text-white"
                />
              </label>
            </div>

            {page1PreviewUrl && (
              <div className="md:col-span-2 rounded-lg border border-[#E5E7EB] bg-[#F7F8FA] p-4 dark:border-[#23283B] dark:bg-[#090B10]">
                <div className="mb-2.5 flex items-center justify-between">
                  <span className="text-[12.5px] font-semibold text-[#172033] dark:text-white">
                    Live Stamp Preview (Page 1)
                  </span>
                  <span className="tabular-meta text-[11.5px] text-[#667085] dark:text-[#A1AAC0]">
                    Updates automatically as you adjust text, opacity, or numbering
                  </span>
                </div>
                <div className="relative mx-auto w-fit max-w-xs overflow-hidden rounded border border-[#E5E7EB] bg-white shadow-sm dark:border-[#23283B]">
                  <img
                    src={page1PreviewUrl}
                    alt="Page 1 watermark preview"
                    className="block max-h-72 w-auto object-contain select-none"
                  />
                  {enableWatermark && wmText.trim() && (
                    <div
                      aria-hidden="true"
                      className="pointer-events-none absolute inset-0 flex items-center justify-center overflow-hidden select-none"
                    >
                      {wmLayout === 'tiled' ? (
                        <div className="grid grid-cols-2 gap-6 rotate-[-28deg]">
                          {[0, 1, 2, 3].map((k) => (
                            <span
                              key={k}
                              style={{
                                color: wmColor,
                                opacity: wmOpacity,
                                fontSize: `${Math.max(10, Math.round(wmSize * 0.34))}px`,
                              }}
                              className="whitespace-nowrap font-bold tracking-wide"
                            >
                              {wmText.trim()}
                            </span>
                          ))}
                        </div>
                      ) : (
                        <span
                          style={{
                            color: wmColor,
                            opacity: wmOpacity,
                            fontSize: `${Math.max(12, Math.round(wmSize * 0.45))}px`,
                            transform: wmLayout === 'diagonal' ? 'rotate(-36deg)' : 'none',
                          }}
                          className="whitespace-nowrap font-bold tracking-wide"
                        >
                          {wmText.trim()}
                        </span>
                      )}
                    </div>
                  )}
                  {enableNumbers && (
                    <div
                      aria-hidden="true"
                      className={`tabular-meta pointer-events-none absolute px-2.5 py-1.5 text-[10px] font-medium text-[#475569] ${
                        numPosition === 'top-right'
                          ? 'top-1 right-1'
                          : numPosition === 'bottom-right'
                            ? 'bottom-1 right-1'
                            : numPosition === 'bottom-left'
                              ? 'bottom-1 left-1'
                              : 'bottom-1 left-1/2 -translate-x-1/2'
                      }`}
                    >
                      {numFormat === 'short'
                        ? `1 / ${pageCount}`
                        : `Page 1 of ${pageCount}`}
                    </div>
                  )}
                </div>
              </div>
            )}
          </div>
        )}

        <div className="mt-6 flex flex-col items-stretch justify-between gap-3 border-t border-[#E5E7EB] pt-5 sm:flex-row sm:items-center dark:border-[#23283B]">
          <div className="text-[13px] text-[#667085] dark:text-[#A1AAC0]">
            {file
              ? 'Configure stamp options and export your updated PDF.'
              : 'Select a PDF file above to apply watermarks or numbering.'}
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
              onClick={handleApply}
              className="inline-flex items-center justify-center gap-2 rounded-lg bg-[#5146E5] px-5 py-2.5 text-[14px] font-medium text-white transition hover:bg-[#4338CA] disabled:cursor-not-allowed disabled:opacity-45"
            >
              <Stamp size={16} />
              {busy ? 'Applying...' : 'Apply & Download PDF'}
            </button>
          </div>
        </div>

        <StatusBanner status={status} />

        {stampedResult && (
          <div className="mt-4 flex flex-wrap items-center justify-between gap-2 rounded-lg border border-emerald-200 bg-emerald-50/70 p-3.5 dark:border-emerald-900/60 dark:bg-emerald-950/30">
            <span className="tabular-meta text-[13px] font-medium text-[#116E4F] dark:text-emerald-200">
              {stampedResult.filename} ({formatBytes(stampedResult.blob.size)})
            </span>
            <div className="flex flex-wrap gap-2">
              <button
                type="button"
                onClick={() =>
                  setPreviewTarget({
                    name: stampedResult.filename,
                    bytes: stampedResult.bytes,
                    sizeBytes: stampedResult.blob.size,
                    onDownload: () =>
                      downloadBlob(stampedResult.blob, stampedResult.filename),
                  })
                }
                className="inline-flex items-center gap-1.5 rounded-lg border border-emerald-300 bg-white px-3 py-1.5 text-[12px] font-medium text-[#116E4F] transition hover:bg-emerald-50 dark:border-emerald-800 dark:bg-[#131620] dark:text-emerald-200 dark:hover:bg-[#1B2030]"
              >
                <Eye size={14} /> Preview output
              </button>
              <button
                type="button"
                onClick={() =>
                  downloadBlob(stampedResult.blob, stampedResult.filename)
                }
                className="inline-flex items-center gap-1.5 rounded-lg bg-emerald-600 px-3.5 py-1.5 text-[12px] font-medium text-white transition hover:bg-emerald-700"
              >
                <Download size={14} /> Download again
              </button>
            </div>
          </div>
        )}
      </div>

      <PdfPreviewModal
        target={previewTarget}
        onClose={() => setPreviewTarget(null)}
      />
    </div>
  );
};
