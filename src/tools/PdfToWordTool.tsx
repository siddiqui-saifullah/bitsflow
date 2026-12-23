import React, { useRef, useState } from 'react';
import * as pdfjsLib from 'pdfjs-dist';
import {
  AlertTriangle,
  Check,
  Cloud,
  Copy,
  Download,
  FileText,
  Loader2,
  SlidersHorizontal,
  XCircle,
} from 'lucide-react';
import { ChainWorkflowBar } from '../components/ChainWorkflowBar';
import { DropZone } from '../components/DropZone';
import { StatusBanner, StatusState } from '../components/StatusBanner';
import { ToolHeader } from '../components/ToolHeader';
import {
  extractTextViaCloudOcr,
  isCloudAiConfigured,
} from '../utils/aiBackendClient';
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
  parseSingleRangeList,
  renderPageToDataUrl,
} from '../utils/pdfUtils';
import { useStagedToolFiles } from '../utils/toolChain';
import {
  buildDocxFromPages,
  extractWordBlocksFromPageItems,
  pagesToPlainMarkdown,
  PdfPositionedStyledItem,
  PdfWordPageExtraction,
} from '../utils/wordPdfUtils';

interface LoadedWordPdf {
  name: string;
  size: number;
  bytes: ArrayBuffer;
  pageCount: number;
}

export const PdfToWordTool: React.FC<{ onBack: () => void }> = ({ onBack }) => {
  const [pdfFile, setPdfFile] = useState<LoadedWordPdf | null>(null);
  const [pageRangeInput, setPageRangeInput] = useState('');
  const [detectTwoColumns, setDetectTwoColumns] = useState(true);
  const [includeVisualSnapshots, setIncludeVisualSnapshots] = useState(false);
  const [insertPageBreaks, setInsertPageBreaks] = useState(true);

  const [parsing, setParsing] = useState(false);
  const [progressText, setProgressText] = useState('');
  const [progressPct, setProgressPct] = useState(0);
  const [pages, setPages] = useState<PdfWordPageExtraction[]>([]);
  const [copiedText, setCopiedText] = useState(false);
  const [ocrRunning, setOcrRunning] = useState(false);
  const cloudOcrAvailable = isCloudAiConfigured();
  const [outputName, setOutputName] = useState('');
  const [exporting, setExporting] = useState(false);
  const [status, setStatus] = useState<StatusState | null>(null);

  const abortRef = useRef(false);

  const parseDocument = async (
    bytes: ArrayBuffer,
    totalPages: number,
    rangeExpr: string,
    captureSnapshots: boolean,
    twoColMode: boolean,
  ) => {
    abortRef.current = false;
    setParsing(true);
    setProgressPct(0);
    setPages([]);

    let proxy: pdfjsLib.PDFDocumentProxy | null = null;
    try {
      const targetPages = rangeExpr.trim()
        ? parseSingleRangeList(rangeExpr, totalPages)
        : Array.from({ length: totalPages }, (_, i) => i + 1);

      if (targetPages.length === 0) {
        setStatus({ type: 'error', message: 'No valid pages matched that range.' });
        return;
      }

      proxy = await getPdfJsDoc(bytes);
      const rawPerPage: {
        pageNumber: number;
        items: PdfPositionedStyledItem[];
        w: number;
        h: number;
      }[] = [];
      const allFonts: number[] = [];

      for (let i = 0; i < targetPages.length; i++) {
        if (abortRef.current) break;
        const pageNumber = targetPages[i];
        setProgressText(`Analyzing layout on page ${pageNumber} (${i + 1}/${targetPages.length})...`);
        setProgressPct(Math.round(((i + 1) / targetPages.length) * 80));

        const page = await proxy.getPage(pageNumber);
        const viewport = page.getViewport({ scale: 1 });
        const content = await page.getTextContent();
        const items: PdfPositionedStyledItem[] = [];

        for (const item of content.items) {
          if (!('str' in item) || !item.str.trim()) continue;
          const tx = pdfjsLib.Util.transform(viewport.transform, item.transform);
          const fontPt =
            Math.hypot(tx[2], tx[3]) || Math.hypot(item.transform[0], item.transform[1]) || 11;
          allFonts.push(fontPt);
          items.push({
            str: item.str,
            x: tx[4],
            right: tx[4] + Math.max(2, item.width),
            baselineY: tx[5],
            fontPt,
            fontName: item.fontName,
          });
        }

        rawPerPage.push({ pageNumber, items, w: viewport.width, h: viewport.height });
      }

      if (abortRef.current) {
        setStatus({ type: 'warning', message: 'PDF analysis cancelled.' });
        return;
      }

      allFonts.sort((a, b) => a - b);
      const globalMedianPt = allFonts[Math.floor(allFonts.length / 2)] || 11;

      const extracted: PdfWordPageExtraction[] = [];
      for (let i = 0; i < rawPerPage.length; i++) {
        const entry = rawPerPage[i];
        const blocks = extractWordBlocksFromPageItems(entry.items, globalMedianPt, {
          detectTwoColumns: twoColMode,
          pageWidthPt: entry.w,
        });
        const isLikelyScanned = entry.items.length === 0;
        let pagePngDataUrl: string | undefined;

        if ((isLikelyScanned || captureSnapshots) && entry.pageNumber <= 40) {
          setProgressText(`Capturing visual reference for page ${entry.pageNumber}...`);
          pagePngDataUrl = await renderPageToDataUrl(proxy, entry.pageNumber, 1.35, 'image/png', 0.92);
        }

        setProgressPct(80 + Math.round(((i + 1) / rawPerPage.length) * 20));
        extracted.push({
          pageNumber: entry.pageNumber,
          blocks,
          isLikelyScanned,
          pagePngDataUrl,
          pageWidthPt: entry.w,
          pageHeightPt: entry.h,
        });
      }

      setPages(extracted);
      const totalBlocks = extracted.reduce((s, p) => s + p.blocks.length, 0);
      const scannedCount = extracted.filter((p) => p.isLikelyScanned).length;
      setStatus({
        type: scannedCount === extracted.length ? 'warning' : 'success',
        message:
          scannedCount === extracted.length
            ? 'No selectable text layer detected (scanned PDF). Visual page snapshots were embedded so pages are still preserved in Word.'
            : `Reconstructed ${totalBlocks} Word block${totalBlocks === 1 ? '' : 's'} across ${extracted.length} page${extracted.length === 1 ? '' : 's'}.`,
      });
    } catch (err) {
      setStatus({ type: 'error', message: friendlyPdfError(err) });
    } finally {
      if (proxy) await proxy.destroy();
      setParsing(false);
      setProgressText('');
    }
  };

  const handleLoadPdf = async (file: File) => {
    const check = await validatePdfFile(file);
    if (!check.valid) {
      setStatus({ type: 'error', message: check.reason || 'Invalid PDF file.' });
      return;
    }

    try {
      setStatus({ type: 'info', message: `Opening "${file.name}"...` });
      const bytes = await file.arrayBuffer();
      const proxy = await getPdfJsDoc(bytes);
      const count = proxy.numPages;
      await proxy.destroy();

      setPdfFile({ name: file.name, size: file.size, bytes, pageCount: count });
      setOutputName(sanitizeBaseName(file.name));
      const initialRange = count > 30 ? '1-30' : '';
      setPageRangeInput(initialRange);
      await parseDocument(bytes, count, initialRange, includeVisualSnapshots, detectTwoColumns);
    } catch (err) {
      setStatus({ type: 'error', message: friendlyPdfError(err) });
    }
  };

  useStagedToolFiles('pdf-to-word', (staged) => {
    if (staged[0]) void handleLoadPdf(staged[0]);
  });

  const handleCopyMarkdown = async () => {
    if (pages.length === 0) return;
    const md = pagesToPlainMarkdown(pages);
    try {
      await navigator.clipboard.writeText(md);
      setCopiedText(true);
      setTimeout(() => setCopiedText(false), 1800);
      setStatus({ type: 'success', message: 'Copied structured text & Markdown to clipboard.' });
    } catch {
      setStatus({ type: 'error', message: 'Clipboard copy blocked by browser settings.' });
    }
  };

  const handleDownloadDocx = async () => {
    if (pages.length === 0) return;
    setExporting(true);
    try {
      const docxBytes = await buildDocxFromPages(pages, {
        includeVisualSnapshots,
        insertPageBreaks,
      });
      const filename = sanitizeOutputFilename(outputName || 'converted-document', '.docx');
      downloadBlob(
        new Blob([docxBytes.slice()], {
          type: 'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
        }),
        filename,
      );
      setStatus({
        type: 'success',
        message: `Downloaded "${filename}" (${formatBytes(docxBytes.byteLength)}).`,
      });
    } catch (err) {
      setStatus({
        type: 'error',
        message: err instanceof Error ? err.message : 'Unable to build Word document.',
      });
    } finally {
      setExporting(false);
    }
  };

  const handleCloudOcrScanned = async () => {
    const scannedPages = pages.filter((p) => p.isLikelyScanned && p.pagePngDataUrl);
    if (scannedPages.length === 0) return;

    setOcrRunning(true);
    setStatus({
      type: 'info',
      message: `Running Cloud AI OCR on ${scannedPages.length} scanned page${scannedPages.length === 1 ? '' : 's'}...`,
    });

    try {
      const updates = new Map<number, string>();
      for (let i = 0; i < scannedPages.length; i++) {
        const sp = scannedPages[i];
        setProgressText(`OCR recognizing page ${sp.pageNumber} (${i + 1}/${scannedPages.length})...`);
        const blob = await (await fetch(sp.pagePngDataUrl!)).blob();
        const ocr = await extractTextViaCloudOcr(blob, 'eng');
        if (ocr.text) updates.set(sp.pageNumber, ocr.text);
      }

      setPages((prev) =>
        prev.map((pg) => {
          const recognized = updates.get(pg.pageNumber);
          if (!recognized) return pg;
          const paragraphs = recognized
            .split(/\n{2,}/)
            .map((p) => p.trim())
            .filter(Boolean)
            .map((text) => ({ kind: 'paragraph' as const, runs: [{ text }] }));
          return {
            ...pg,
            isLikelyScanned: false,
            blocks: paragraphs.length > 0 ? paragraphs : pg.blocks,
          };
        }),
      );

      setStatus({
        type: 'success',
        message: `Extracted editable text from ${updates.size} scanned page${updates.size === 1 ? '' : 's'} cleanly.`,
      });
    } catch (err) {
      setStatus({
        type: 'error',
        message: err instanceof Error ? err.message : 'Cloud OCR request failed.',
      });
    } finally {
      setOcrRunning(false);
      setProgressText('');
    }
  };

  const resetAll = () => {
    abortRef.current = true;
    setPdfFile(null);
    setPages([]);
    setStatus(null);
  };

  const headingCount = pages.reduce(
    (sum, p) => sum + p.blocks.filter((b) => b.kind === 'heading').length,
    0,
  );
  const tableCount = pages.reduce(
    (sum, p) => sum + p.blocks.filter((b) => b.kind === 'table').length,
    0,
  );

  return (
    <div className="space-y-6">
      <ToolHeader
        toolId="pdf-to-word"
        categoryLabel="PDF Tools"
        breadcrumbLabel="PDF to Word"
        title="PDF to Word"
        description="Reconstruct headings, bold/italic typography, multi-column resumes/papers, bullet lists, and tables from PDFs into editable Word (.docx) files."
        onBack={onBack}
        onReset={resetAll}
        hasContent={Boolean(pdfFile)}
      />

      {!pdfFile ? (
        <DropZone
          accept=".pdf,application/pdf"
          title="Drop a PDF to convert into an editable Word (.docx) document"
          subtitle="Detects 2-column reading order, heading hierarchy, bold/italic runs, lists & tables locally"
          buttonText="Choose PDF file"
          onFiles={(files) => {
            if (files[0]) void handleLoadPdf(files[0]);
          }}
        />
      ) : (
        <div className="space-y-4">
          <div className="rounded-xl border border-[#E5E7EB] bg-white p-4 dark:border-[#23283B] dark:bg-[#131620]">
            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#E5E7EB] pb-3 dark:border-[#23283B]">
              <div>
                <div className="text-[14px] font-semibold text-[#172033] dark:text-white">
                  {pdfFile.name}
                </div>
                <div className="text-[12px] text-[#667085] dark:text-[#A1AAC0]">
                  {formatBytes(pdfFile.size)} · {pdfFile.pageCount} page
                  {pdfFile.pageCount === 1 ? '' : 's'} · {headingCount} headings · {tableCount} tables
                </div>
              </div>

              {parsing ? (
                <button
                  type="button"
                  onClick={() => {
                    abortRef.current = true;
                  }}
                  className="inline-flex items-center gap-1.5 rounded-lg border border-[#FCA5A5] bg-[#FEF2F2] px-3 py-1.5 text-[12px] font-medium text-[#DC2626] hover:bg-[#FEE2E2] dark:border-[#7F1D1D] dark:bg-[#450A0A]/40 dark:text-[#FCA5A5] dark:hover:bg-[#7F1D1D]/50"
                >
                  <XCircle size={14} /> Cancel
                </button>
              ) : (
                <button
                  type="button"
                  onClick={() =>
                    void parseDocument(
                      pdfFile.bytes,
                      pdfFile.pageCount,
                      pageRangeInput,
                      includeVisualSnapshots,
                      detectTwoColumns,
                    )
                  }
                  className="inline-flex items-center gap-1.5 rounded-lg border border-[#E5E7EB] bg-[#F7F8FA] px-3 py-1.5 text-[12px] font-medium text-[#172033] hover:bg-[#EEF2FF] dark:border-[#23283B] dark:bg-[#0D1017] dark:text-[#E2E8F0] dark:hover:bg-[#1B2030]"
                >
                  <SlidersHorizontal size={14} /> Re-analyze Layout
                </button>
              )}
            </div>

            {parsing && (
              <div className="mt-3 space-y-1.5">
                <div className="flex items-center justify-between text-[12px] text-[#667085] dark:text-[#A1AAC0]">
                  <span className="inline-flex items-center gap-1.5">
                    <Loader2 size={13} className="animate-spin text-[#5146E5]" />
                    {progressText || 'Reconstructing Word structure...'}
                  </span>
                  <span className="font-mono">{progressPct}%</span>
                </div>
                <div className="h-1.5 overflow-hidden rounded-full bg-[#E5E7EB] dark:bg-[#23283B]">
                  <div
                    className="h-full bg-[#5146E5] transition-all"
                    style={{ width: `${progressPct}%` }}
                  />
                </div>
              </div>
            )}

            <div className="mt-3 grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4 text-[12px]">
              <div>
                <label className="block text-[11px] font-medium text-[#667085] dark:text-[#A1AAC0]">
                  Page range (blank = all {pdfFile.pageCount})
                </label>
                <input
                  type="text"
                  placeholder="e.g. 1-30"
                  value={pageRangeInput}
                  onChange={(e) => setPageRangeInput(e.target.value)}
                  className="mt-1 w-full rounded-lg border border-[#E5E7EB] bg-[#F7F8FA] px-2.5 py-1.5 text-[#172033] dark:border-[#23283B] dark:bg-[#0D1017] dark:text-white"
                />
              </div>

              <label className="flex cursor-pointer items-center gap-2 pt-4 text-[#172033] dark:text-[#E2E8F0]">
                <input
                  type="checkbox"
                  checked={detectTwoColumns}
                  onChange={(e) => setDetectTwoColumns(e.target.checked)}
                  className="rounded accent-[#5146E5]"
                />
                2-column flow order (resumes/papers)
              </label>

              <label className="flex cursor-pointer items-center gap-2 pt-4 text-[#172033] dark:text-[#E2E8F0]">
                <input
                  type="checkbox"
                  checked={insertPageBreaks}
                  onChange={(e) => setInsertPageBreaks(e.target.checked)}
                  className="rounded accent-[#5146E5]"
                />
                Keep PDF page breaks in Word
              </label>

              <label className="flex cursor-pointer items-center gap-2 pt-4 text-[#172033] dark:text-[#E2E8F0]">
                <input
                  type="checkbox"
                  checked={includeVisualSnapshots}
                  onChange={(e) => setIncludeVisualSnapshots(e.target.checked)}
                  className="rounded accent-[#5146E5]"
                />
                Append visual page render
              </label>
            </div>
          </div>

          {/* Structured Preview */}
          {pages.length > 0 && (
            <div className="rounded-xl border border-[#E5E7EB] bg-white p-4 dark:border-[#23283B] dark:bg-[#131620]">
              <div className="mb-3 flex items-center justify-between">
                <span className="inline-flex items-center gap-1.5 text-[13px] font-semibold text-[#172033] dark:text-white">
                  <FileText size={15} className="text-[#5146E5]" /> Editable Structure Preview
                </span>
                <span className="text-[11px] text-[#667085] dark:text-[#A1AAC0]">
                  Showing first {Math.min(8, pages.length)} of {pages.length} pages
                </span>
              </div>

              <div className="max-h-96 space-y-4 overflow-auto rounded-lg border border-[#E5E7EB] bg-[#F8FAFC] p-4 text-[13px] dark:border-[#23283B] dark:bg-[#0D1017]">
                {pages.slice(0, 8).map((page) => (
                  <div
                    key={page.pageNumber}
                    className="rounded-lg border border-[#E5E7EB] bg-white p-4 dark:border-[#23283B] dark:bg-[#131620]"
                  >
                    <div className="mb-2 border-b border-[#E5E7EB] pb-1 text-[11px] font-semibold uppercase tracking-wider text-[#667085] dark:border-[#23283B] dark:text-[#94A3B8]">
                      Page {page.pageNumber}
                    </div>
                    {page.isLikelyScanned ? (
                      <div className="flex items-center gap-2 text-[12px] text-[#92400E] dark:text-[#FCD34D]">
                        <AlertTriangle size={14} />
                        Scanned page (visual snapshot embedded in DOCX
                        {!cloudOcrAvailable ? ' · Cloud OCR Coming Soon' : ''})
                      </div>
                    ) : (
                      <div className="space-y-2 text-[#172033] dark:text-[#E2E8F0]">
                        {page.blocks.slice(0, 14).map((b, bi) => {
                          if (b.kind === 'heading') {
                            return (
                              <div
                                key={bi}
                                className={
                                  b.level === 1
                                    ? 'text-[16px] font-bold'
                                    : b.level === 2
                                      ? 'text-[14px] font-semibold'
                                      : 'text-[13px] font-semibold'
                                }
                              >
                                {b.runs.map((r) => r.text).join('')}
                              </div>
                            );
                          }
                          if (b.kind === 'list-item') {
                            return (
                              <div key={bi} className="pl-4 text-[12.5px]">
                                <span className="mr-1.5 text-[#5146E5]">
                                  {b.ordered ? `${b.index}.` : '•'}
                                </span>
                                {b.runs.map((r) => r.text).join('')}
                              </div>
                            );
                          }
                          if (b.kind === 'table') {
                            return (
                              <div
                                key={bi}
                                className="overflow-x-auto rounded border border-[#E5E7EB] dark:border-[#23283B]"
                              >
                                <table className="w-full border-collapse text-[11.5px]">
                                  <tbody>
                                    {b.rows.slice(0, 6).map((row, ri) => (
                                      <tr
                                        key={ri}
                                        className={ri === 0 ? 'bg-[#EEF2FF] font-semibold dark:bg-[#1E2438]' : ''}
                                      >
                                        {row.map((cell, ci) => (
                                          <td
                                            key={ci}
                                            className="border border-[#E5E7EB] px-2 py-1 dark:border-[#23283B]"
                                          >
                                            {cell.text}
                                          </td>
                                        ))}
                                      </tr>
                                    ))}
                                  </tbody>
                                </table>
                              </div>
                            );
                          }
                          if (b.kind === 'paragraph') {
                            return (
                              <p key={bi} className="text-[12.5px] leading-relaxed">
                                {b.runs.map((r, ri) => (
                                  <span
                                    key={ri}
                                    className={`${r.bold ? 'font-semibold' : ''} ${r.italic ? 'italic' : ''}`}
                                  >
                                    {r.text}
                                  </span>
                                ))}
                              </p>
                            );
                          }
                          return null;
                        })}
                      </div>
                    )}
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* Export */}
          <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-[#E5E7EB] bg-white p-4 dark:border-[#23283B] dark:bg-[#131620]">
            <div className="flex min-w-[220px] flex-1 items-center gap-2">
              <label className="text-[12px] font-medium text-[#667085] dark:text-[#A1AAC0]">
                Output file
              </label>
              <input
                type="text"
                value={outputName}
                onChange={(e) => setOutputName(e.target.value)}
                className="w-full max-w-xs rounded-lg border border-[#E5E7EB] bg-[#F7F8FA] px-3 py-1.5 text-[13px] text-[#172033] dark:border-[#23283B] dark:bg-[#0D1017] dark:text-white"
              />
            </div>

            <div className="flex flex-wrap items-center gap-2">
              {cloudOcrAvailable && pages.some((p) => p.isLikelyScanned && p.pagePngDataUrl) && (
                <button
                  type="button"
                  disabled={ocrRunning || parsing}
                  onClick={() => void handleCloudOcrScanned()}
                  className="inline-flex items-center gap-1.5 rounded-lg border border-[#C7D2FE] bg-[#EEF2FF] px-3.5 py-2 text-[13px] font-medium text-[#3730A3] hover:bg-[#E0E7FF] disabled:opacity-50 dark:border-[#312E81] dark:bg-[#1E1B4B]/60 dark:text-[#C7D2FE] dark:hover:bg-[#312E81]"
                >
                  <Cloud size={15} />
                  {ocrRunning ? 'Running OCR...' : 'OCR Scanned Pages'}
                </button>
              )}
              <button
                type="button"
                disabled={parsing || pages.length === 0}
                onClick={() => void handleCopyMarkdown()}
                className="inline-flex items-center gap-1.5 rounded-lg border border-[#E5E7EB] bg-white px-3.5 py-2 text-[13px] font-medium text-[#172033] hover:bg-[#F7F8FA] disabled:opacity-50 dark:border-[#23283B] dark:bg-[#0D1017] dark:text-[#E2E8F0] dark:hover:bg-[#1B2030]"
              >
                {copiedText ? <Check size={15} className="text-emerald-600" /> : <Copy size={15} />}
                {copiedText ? 'Copied' : 'Copy Text'}
              </button>
              <button
                type="button"
                disabled={parsing || exporting || pages.length === 0}
                onClick={() => void handleDownloadDocx()}
                className="inline-flex items-center gap-1.5 rounded-lg bg-[#5146E5] px-4 py-2 text-[13px] font-medium text-white hover:bg-[#4338CA] disabled:opacity-50 dark:bg-[#6366F1] dark:hover:bg-[#4F46E5]"
              >
                <Download size={15} />
                {exporting ? 'Packaging DOCX...' : 'Download Word (.docx)'}
              </button>
            </div>
          </div>
        </div>
      )}

      <StatusBanner status={status} />

      {pdfFile && (
        <ChainWorkflowBar
          sourceLabel="PDF to Word"
          buildFiles={() => [
            new File([pdfFile.bytes], pdfFile.name, { type: 'application/pdf' }),
          ]}
          actions={[
            { targetToolId: 'pdf-to-excel', label: 'Extract PDF to Excel' },
            { targetToolId: 'pdf-editor', label: 'Edit PDF Directly' },
          ]}
        />
      )}
    </div>
  );
};
