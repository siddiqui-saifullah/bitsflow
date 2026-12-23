import React, { useRef, useState } from 'react';
import * as pdfjsLib from 'pdfjs-dist';
import {
  AlertTriangle,
  Check,
  Copy,
  Download,
  FileSpreadsheet,
  Loader2,
  SlidersHorizontal,
  Trash2,
  XCircle,
} from 'lucide-react';
import { ChainWorkflowBar } from '../components/ChainWorkflowBar';
import { DropZone } from '../components/DropZone';
import { StatusBanner, StatusState } from '../components/StatusBanner';
import { ToolHeader } from '../components/ToolHeader';
import {
  buildCsvFromPages,
  buildExcelWorkbookFromPages,
  DetectedPdfTablePage,
  extractStructuredRowsFromItems,
  PdfPositionedText,
} from '../utils/excelPdfUtils';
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
} from '../utils/pdfUtils';
import { useStagedToolFiles } from '../utils/toolChain';

interface LoadedSourcePdf {
  name: string;
  size: number;
  bytes: ArrayBuffer;
  pageCount: number;
}

export const PdfToExcelTool: React.FC<{ onBack: () => void }> = ({ onBack }) => {
  const [pdfFile, setPdfFile] = useState<LoadedSourcePdf | null>(null);
  const [pageRangeInput, setPageRangeInput] = useState('');
  const [combineSheets, setCombineSheets] = useState(true);
  const [deduplicateHeaders, setDeduplicateHeaders] = useState(true);
  const [coerceNumbers, setCoerceNumbers] = useState(true);
  const [rowTolerance, setRowTolerance] = useState(4.5);
  const [colGap, setColGap] = useState(9);

  const [extracting, setExtracting] = useState(false);
  const [progressText, setProgressText] = useState('');
  const [progressPct, setProgressPct] = useState(0);
  const [detectedPages, setDetectedPages] = useState<DetectedPdfTablePage[]>([]);
  const [activeSheetIdx, setActiveSheetIdx] = useState(0);
  const [editingCell, setEditingCell] = useState<{ r: number; c: number } | null>(null);
  const [copiedTsv, setCopiedTsv] = useState(false);
  const [outputName, setOutputName] = useState('');
  const [status, setStatus] = useState<StatusState | null>(null);
  const [exporting, setExporting] = useState(false);

  const abortRef = useRef(false);

  const extractTables = async (
    bytes: ArrayBuffer,
    totalPages: number,
    rangeExpr: string,
    rowTol: number,
    gapPx: number,
  ) => {
    abortRef.current = false;
    setExtracting(true);
    setProgressPct(0);
    setDetectedPages([]);
    setActiveSheetIdx(0);
    setEditingCell(null);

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
      const results: DetectedPdfTablePage[] = [];

      for (let i = 0; i < targetPages.length; i++) {
        if (abortRef.current) {
          setStatus({
            type: 'warning',
            message: `Extraction cancelled after ${i} of ${targetPages.length} pages.`,
          });
          break;
        }

        const pageNumber = targetPages[i];
        setProgressText(`Parsing page ${pageNumber} (${i + 1}/${targetPages.length})...`);
        setProgressPct(Math.round(((i + 1) / targetPages.length) * 100));

        const page = await proxy.getPage(pageNumber);
        const viewport = page.getViewport({ scale: 1 });
        const content = await page.getTextContent();

        const rawItems: PdfPositionedText[] = [];
        for (const item of content.items) {
          if (!('str' in item) || !item.str.trim()) continue;
          const tx = pdfjsLib.Util.transform(viewport.transform, item.transform);
          const fontPt =
            Math.hypot(tx[2], tx[3]) || Math.hypot(item.transform[0], item.transform[1]) || 10;
          rawItems.push({
            str: item.str,
            x: tx[4],
            right: tx[4] + Math.max(2, item.width),
            baselineY: tx[5],
            fontPt,
          });
        }

        const { rows, colCount } = extractStructuredRowsFromItems(rawItems, {
          rowTolerancePx: rowTol,
          minColumnGapPx: gapPx,
        });

        results.push({
          pageNumber,
          sheetName: `Page ${pageNumber}`,
          rows,
          colCount,
          isLikelyScanned: rawItems.length === 0,
        });

        if (i % 4 === 3) {
          await new Promise((r) => setTimeout(r, 0));
        }
      }

      setDetectedPages(results);
      const nonEmptyPages = results.filter((p) => p.rows.length > 0).length;
      const scannedCount = results.filter((p) => p.isLikelyScanned).length;
      if (nonEmptyPages === 0 && scannedCount > 0) {
        setStatus({
          type: 'warning',
          message:
            'No selectable text layer was found. This appears to be a scanned/image PDF—browser coordinate extraction requires selectable digital PDF text.',
        });
      } else {
        setStatus({
          type: 'success',
          message: `Extracted tables from ${nonEmptyPages} page${nonEmptyPages === 1 ? '' : 's'}. Click any cell below to edit or remove noisy columns before exporting.${
            scannedCount > 0 ? ` (${scannedCount} scanned/blank page skipped)` : ''
          }`,
        });
      }
    } catch (err) {
      setStatus({ type: 'error', message: friendlyPdfError(err) });
    } finally {
      if (proxy) await proxy.destroy();
      setExtracting(false);
      setProgressText('');
    }
  };

  const handleLoadFile = async (file: File) => {
    const check = await validatePdfFile(file);
    if (!check.valid) {
      setStatus({ type: 'error', message: check.reason || 'Invalid PDF file.' });
      return;
    }

    try {
      setStatus({ type: 'info', message: `Analyzing "${file.name}" (${formatBytes(file.size)})...` });
      const bytes = await file.arrayBuffer();
      const proxy = await getPdfJsDoc(bytes);
      const count = proxy.numPages;
      await proxy.destroy();

      setPdfFile({
        name: file.name,
        size: file.size,
        bytes,
        pageCount: count,
      });
      setOutputName(sanitizeBaseName(file.name));
      const initialRange = count > 25 ? '1-25' : '';
      setPageRangeInput(initialRange);
      await extractTables(bytes, count, initialRange, rowTolerance, colGap);
    } catch (err) {
      setStatus({ type: 'error', message: friendlyPdfError(err) });
    }
  };

  useStagedToolFiles('pdf-to-excel', (staged) => {
    if (staged[0]) void handleLoadFile(staged[0]);
  });

  const updateCellValue = (rIdx: number, cIdx: number, val: string) => {
    setDetectedPages((prev) =>
      prev.map((pg, idx) => {
        if (idx !== activeSheetIdx) return pg;
        const nextRows = pg.rows.map((row, r) =>
          r === rIdx ? row.map((cell, c) => (c === cIdx ? val : cell)) : row,
        );
        return { ...pg, rows: nextRows };
      }),
    );
  };

  const deletePreviewRow = (rIdx: number) => {
    setDetectedPages((prev) =>
      prev.map((pg, idx) =>
        idx === activeSheetIdx ? { ...pg, rows: pg.rows.filter((_, r) => r !== rIdx) } : pg,
      ),
    );
    setEditingCell(null);
  };

  const deletePreviewCol = (cIdx: number) => {
    setDetectedPages((prev) =>
      prev.map((pg, idx) => {
        if (idx !== activeSheetIdx) return pg;
        const nextRows = pg.rows.map((row) => row.filter((_, c) => c !== cIdx));
        return { ...pg, rows: nextRows, colCount: Math.max(1, pg.colCount - 1) };
      }),
    );
    setEditingCell(null);
  };

  const handleCopyTsv = async () => {
    if (detectedPages.length === 0) return;
    const tsv = buildCsvFromPages(detectedPages, '\t');
    try {
      await navigator.clipboard.writeText(tsv);
      setCopiedTsv(true);
      setTimeout(() => setCopiedTsv(false), 1800);
      setStatus({
        type: 'success',
        message: 'Copied extracted rows as Tab-Separated values — paste straight into Excel or Google Sheets.',
      });
    } catch {
      setStatus({ type: 'error', message: 'Clipboard copy denied by browser permissions.' });
    }
  };

  const handleDownloadXlsx = async () => {
    if (detectedPages.length === 0) return;
    setExporting(true);
    try {
      const xlsxBytes = await buildExcelWorkbookFromPages(detectedPages, {
        combineIntoSingleSheet: combineSheets,
        deduplicateHeaders,
        coerceNumbers,
      });
      const filename = sanitizeOutputFilename(outputName || 'extracted-tables', '.xlsx');
      downloadBlob(
        new Blob([xlsxBytes.slice()], {
          type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
        }),
        filename,
      );
      setStatus({
        type: 'success',
        message: `Downloaded "${filename}" (${formatBytes(xlsxBytes.byteLength)}).`,
      });
    } catch (err) {
      setStatus({
        type: 'error',
        message: err instanceof Error ? err.message : 'Unable to export Excel workbook.',
      });
    } finally {
      setExporting(false);
    }
  };

  const handleDownloadCsv = () => {
    if (detectedPages.length === 0) return;
    const csv = buildCsvFromPages(detectedPages, ',');
    const filename = sanitizeOutputFilename(outputName || 'extracted-tables', '.csv');
    downloadBlob(new Blob(['\uFEFF' + csv], { type: 'text/csv;charset=utf-8' }), filename);
    setStatus({ type: 'success', message: `Downloaded "${filename}".` });
  };

  const resetAll = () => {
    abortRef.current = true;
    setPdfFile(null);
    setDetectedPages([]);
    setEditingCell(null);
    setStatus(null);
  };

  const currentPreviewPage = detectedPages[activeSheetIdx];
  const totalExtractedRows = detectedPages.reduce((sum, p) => sum + p.rows.length, 0);

  return (
    <div className="space-y-6">
      <ToolHeader
        toolId="pdf-to-excel"
        categoryLabel="PDF Tools"
        breadcrumbLabel="PDF to Excel"
        title="PDF to Excel"
        description="Extract multi-column PDF tables and statements by X/Y coordinates, edit cells or prune columns inline, copy straight to Sheets, or export styled Excel (.xlsx)."
        onBack={onBack}
        onReset={resetAll}
        hasContent={Boolean(pdfFile)}
      />

      {!pdfFile ? (
        <DropZone
          accept=".pdf,application/pdf"
          title="Drop a digital PDF containing tables or statements"
          subtitle="Supports PDFs up to 150 MB (500 pages) locally · Smart header deduplication & inline table editing"
          buttonText="Choose PDF file"
          onFiles={(files) => {
            if (files[0]) void handleLoadFile(files[0]);
          }}
        />
      ) : (
        <div className="space-y-4">
          {/* Controls Card */}
          <div className="rounded-xl border border-[#E5E7EB] bg-white p-4 dark:border-[#23283B] dark:bg-[#131620]">
            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#E5E7EB] pb-3 dark:border-[#23283B]">
              <div>
                <div className="text-[14px] font-semibold text-[#172033] dark:text-white">
                  {pdfFile.name}
                </div>
                <div className="text-[12px] text-[#667085] dark:text-[#A1AAC0]">
                  {formatBytes(pdfFile.size)} · {pdfFile.pageCount} page
                  {pdfFile.pageCount === 1 ? '' : 's'} · {totalExtractedRows} rows detected
                </div>
              </div>

              <div className="flex flex-wrap items-center gap-2">
                {extracting ? (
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
                      void extractTables(
                        pdfFile.bytes,
                        pdfFile.pageCount,
                        pageRangeInput,
                        rowTolerance,
                        colGap,
                      )
                    }
                    className="inline-flex items-center gap-1.5 rounded-lg border border-[#E5E7EB] bg-[#F7F8FA] px-3 py-1.5 text-[12px] font-medium text-[#172033] hover:bg-[#EEF2FF] dark:border-[#23283B] dark:bg-[#0D1017] dark:text-[#E2E8F0] dark:hover:bg-[#1B2030]"
                  >
                    <SlidersHorizontal size={14} /> Re-parse Tables
                  </button>
                )}
              </div>
            </div>

            {extracting && (
              <div className="mt-3 space-y-1.5">
                <div className="flex items-center justify-between text-[12px] text-[#667085] dark:text-[#A1AAC0]">
                  <span className="inline-flex items-center gap-1.5">
                    <Loader2 size={13} className="animate-spin text-[#5146E5]" />
                    {progressText || 'Extracting PDF coordinates...'}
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

            <div className="mt-3 grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
              <div>
                <label className="block text-[11px] font-medium text-[#667085] dark:text-[#A1AAC0]">
                  Page range (blank = all {pdfFile.pageCount})
                </label>
                <input
                  type="text"
                  placeholder="e.g. 1-25, 30"
                  value={pageRangeInput}
                  onChange={(e) => setPageRangeInput(e.target.value)}
                  className="mt-1 w-full rounded-lg border border-[#E5E7EB] bg-[#F7F8FA] px-2.5 py-1.5 text-[12px] text-[#172033] dark:border-[#23283B] dark:bg-[#0D1017] dark:text-white"
                />
              </div>

              <div>
                <label className="block text-[11px] font-medium text-[#667085] dark:text-[#A1AAC0]">
                  Row tolerance: {rowTolerance}px
                </label>
                <input
                  type="range"
                  min={2}
                  max={10}
                  step={0.5}
                  value={rowTolerance}
                  onChange={(e) => setRowTolerance(Number(e.target.value))}
                  className="mt-2.5 w-full accent-[#5146E5]"
                />
              </div>

              <div>
                <label className="block text-[11px] font-medium text-[#667085] dark:text-[#A1AAC0]">
                  Column split sensitivity: {colGap}px
                </label>
                <input
                  type="range"
                  min={4}
                  max={28}
                  step={1}
                  value={colGap}
                  onChange={(e) => setColGap(Number(e.target.value))}
                  className="mt-2.5 w-full accent-[#5146E5]"
                />
              </div>

              <div className="flex flex-col justify-center gap-1.5 pt-1 text-[12px]">
                <label className="inline-flex cursor-pointer items-center gap-2 text-[#172033] dark:text-[#E2E8F0]">
                  <input
                    type="checkbox"
                    checked={combineSheets}
                    onChange={(e) => setCombineSheets(e.target.checked)}
                    className="rounded accent-[#5146E5]"
                  />
                  Merge pages into one sheet
                </label>
                {combineSheets && (
                  <label className="inline-flex cursor-pointer items-center gap-2 text-[#172033] dark:text-[#E2E8F0]">
                    <input
                      type="checkbox"
                      checked={deduplicateHeaders}
                      onChange={(e) => setDeduplicateHeaders(e.target.checked)}
                      className="rounded accent-[#5146E5]"
                    />
                    Deduplicate repeated headers
                  </label>
                )}
                <label className="inline-flex cursor-pointer items-center gap-2 text-[#172033] dark:text-[#E2E8F0]">
                  <input
                    type="checkbox"
                    checked={coerceNumbers}
                    onChange={(e) => setCoerceNumbers(e.target.checked)}
                    className="rounded accent-[#5146E5]"
                  />
                  Convert numbers for Excel math
                </label>
              </div>
            </div>
          </div>

          {/* Interactive Editable Table Preview */}
          {detectedPages.length > 0 && (
            <div className="rounded-xl border border-[#E5E7EB] bg-white p-4 dark:border-[#23283B] dark:bg-[#131620]">
              <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
                <div className="flex flex-wrap gap-1.5">
                  {detectedPages.map((p, idx) => (
                    <button
                      key={p.pageNumber}
                      type="button"
                      onClick={() => {
                        setActiveSheetIdx(idx);
                        setEditingCell(null);
                      }}
                      className={`rounded-lg border px-2.5 py-1 text-[12px] font-medium transition ${
                        idx === activeSheetIdx
                          ? 'border-[#5146E5] bg-[#5146E5] text-white dark:border-[#6366F1] dark:bg-[#6366F1]'
                          : 'border-[#E5E7EB] bg-[#F7F8FA] text-[#172033] hover:bg-[#EEF2FF] dark:border-[#23283B] dark:bg-[#0D1017] dark:text-[#E2E8F0] dark:hover:bg-[#1B2030]'
                      }`}
                    >
                      Page {p.pageNumber} ({p.rows.length})
                    </button>
                  ))}
                </div>
                <span className="text-[11px] text-[#667085] dark:text-[#A1AAC0]">
                  Click any cell to edit · Hover row/column to drop
                </span>
              </div>

              {currentPreviewPage?.isLikelyScanned ? (
                <div className="flex items-start gap-2.5 rounded-lg border border-[#FCD34D] bg-[#FFFBEB] p-3 text-[12px] text-[#92400E] dark:border-[#78350F] dark:bg-[#451A03]/40 dark:text-[#FCD34D]">
                  <AlertTriangle size={16} className="mt-0.5 shrink-0" />
                  <span>
                    Page {currentPreviewPage.pageNumber} contains no selectable text layer (it is likely a scanned photo). Coordinate-based extraction reads digital PDF text runs.
                  </span>
                </div>
              ) : currentPreviewPage && currentPreviewPage.rows.length > 0 ? (
                <div className="max-h-96 overflow-auto rounded-lg border border-[#E5E7EB] dark:border-[#23283B]">
                  <table className="w-full border-collapse text-left text-[12px]">
                    <thead>
                      <tr className="bg-[#F1F5F9] dark:bg-[#0F131D]">
                        <th className="w-10 border border-[#E5E7EB] px-2 py-1 text-center text-[10px] text-[#667085] dark:border-[#23283B] dark:text-[#94A3B8]">
                          #
                        </th>
                        {Array.from({ length: currentPreviewPage.rows[0]?.length || 0 }, (_, cIdx) => (
                          <th
                            key={`col-${cIdx}`}
                            className="border border-[#E5E7EB] px-2 py-1 text-[10px] font-medium text-[#667085] dark:border-[#23283B] dark:text-[#94A3B8]"
                          >
                            <div className="flex items-center justify-between gap-1">
                              <span>Col {cIdx + 1}</span>
                              {currentPreviewPage.rows[0].length > 1 && (
                                <button
                                  type="button"
                                  title={`Drop column ${cIdx + 1}`}
                                  onClick={() => deletePreviewCol(cIdx)}
                                  className="rounded p-0.5 text-[#94A3B8] hover:bg-rose-100 hover:text-rose-600 dark:hover:bg-rose-950/60 dark:hover:text-rose-300"
                                >
                                  <Trash2 size={11} />
                                </button>
                              )}
                            </div>
                          </th>
                        ))}
                      </tr>
                    </thead>
                    <tbody>
                      {currentPreviewPage.rows.slice(0, 80).map((row, rIdx) => (
                        <tr
                          key={rIdx}
                          className={
                            rIdx === 0
                              ? 'bg-[#EEF2FF] font-semibold text-[#172033] dark:bg-[#1E2438] dark:text-white'
                              : rIdx % 2 === 0
                                ? 'bg-[#F8FAFC] dark:bg-[#0F131D]'
                                : 'bg-white dark:bg-[#131620]'
                          }
                        >
                          <td className="border border-[#E5E7EB] px-1.5 py-1 text-center font-mono text-[10px] text-[#667085] dark:border-[#23283B] dark:text-[#64748B]">
                            <button
                              type="button"
                              title={`Remove row ${rIdx + 1}`}
                              onClick={() => deletePreviewRow(rIdx)}
                              className="rounded px-1 hover:bg-rose-100 hover:text-rose-600 dark:hover:bg-rose-950/60 dark:hover:text-rose-300"
                            >
                              {rIdx + 1}
                            </button>
                          </td>
                          {row.map((cell, cIdx) => {
                            const isEd = editingCell?.r === rIdx && editingCell?.c === cIdx;
                            return (
                              <td
                                key={cIdx}
                                onClick={() => setEditingCell({ r: rIdx, c: cIdx })}
                                className="max-w-[260px] cursor-text border border-[#E5E7EB] px-2 py-1 text-[#172033] dark:border-[#23283B] dark:text-[#E2E8F0]"
                                title={cell}
                              >
                                {isEd ? (
                                  <input
                                    autoFocus
                                    type="text"
                                    value={cell}
                                    onChange={(ev) => updateCellValue(rIdx, cIdx, ev.target.value)}
                                    onBlur={() => setEditingCell(null)}
                                    onKeyDown={(ev) => {
                                      if (ev.key === 'Enter' || ev.key === 'Escape') {
                                        setEditingCell(null);
                                      }
                                    }}
                                    className="w-full rounded border border-[#5146E5] bg-white px-1 py-0.5 text-[12px] text-[#172033] outline-none dark:bg-[#0D1017] dark:text-white"
                                  />
                                ) : (
                                  <div className="truncate">{cell || ' '}</div>
                                )}
                              </td>
                            );
                          })}
                        </tr>
                      ))}
                    </tbody>
                  </table>
                  {currentPreviewPage.rows.length > 80 && (
                    <div className="border-t border-[#E5E7EB] bg-[#F7F8FA] px-3 py-1.5 text-[11px] text-[#667085] dark:border-[#23283B] dark:bg-[#0D1017] dark:text-[#A1AAC0]">
                      Showing first 80 of {currentPreviewPage.rows.length} rows on this page. All rows export to Excel.
                    </div>
                  )}
                </div>
              ) : (
                <div className="py-6 text-center text-[13px] text-[#667085] dark:text-[#A1AAC0]">
                  No rows detected on this page.
                </div>
              )}
            </div>
          )}

          {/* Export Actions */}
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
              <button
                type="button"
                disabled={extracting || detectedPages.length === 0}
                onClick={() => void handleCopyTsv()}
                className="inline-flex items-center gap-1.5 rounded-lg border border-[#E5E7EB] bg-white px-3.5 py-2 text-[13px] font-medium text-[#172033] hover:bg-[#F7F8FA] disabled:opacity-50 dark:border-[#23283B] dark:bg-[#0D1017] dark:text-[#E2E8F0] dark:hover:bg-[#1B2030]"
              >
                {copiedTsv ? <Check size={15} className="text-emerald-600" /> : <Copy size={15} />}
                {copiedTsv ? 'Copied' : 'Copy for Sheets'}
              </button>
              <button
                type="button"
                disabled={extracting || detectedPages.length === 0}
                onClick={handleDownloadCsv}
                className="inline-flex items-center gap-1.5 rounded-lg border border-[#E5E7EB] bg-white px-3.5 py-2 text-[13px] font-medium text-[#172033] hover:bg-[#F7F8FA] disabled:opacity-50 dark:border-[#23283B] dark:bg-[#0D1017] dark:text-[#E2E8F0] dark:hover:bg-[#1B2030]"
              >
                <Download size={15} /> CSV
              </button>
              <button
                type="button"
                disabled={extracting || exporting || detectedPages.length === 0}
                onClick={() => void handleDownloadXlsx()}
                className="inline-flex items-center gap-1.5 rounded-lg bg-[#5146E5] px-4 py-2 text-[13px] font-medium text-white hover:bg-[#4338CA] disabled:opacity-50 dark:bg-[#6366F1] dark:hover:bg-[#4F46E5]"
              >
                <FileSpreadsheet size={15} />
                {exporting ? 'Building XLSX...' : 'Download Excel (.xlsx)'}
              </button>
            </div>
          </div>
        </div>
      )}

      <StatusBanner status={status} />

      {pdfFile && (
        <ChainWorkflowBar
          sourceLabel="PDF to Excel"
          buildFiles={() => [
            new File([pdfFile.bytes], pdfFile.name, { type: 'application/pdf' }),
          ]}
          actions={[
            { targetToolId: 'pdf-to-word', label: 'Convert PDF to Word' },
            { targetToolId: 'split', label: 'Split PDF Pages' },
          ]}
        />
      )}
    </div>
  );
};
