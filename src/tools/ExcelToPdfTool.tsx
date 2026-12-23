import React, { useState } from 'react';
import { Download, Eye, FileSpreadsheet } from 'lucide-react';
import { ChainWorkflowBar } from '../components/ChainWorkflowBar';
import { DropZone } from '../components/DropZone';
import { PdfPreviewModal, PdfPreviewTarget } from '../components/PdfPreviewModal';
import { StatusBanner, StatusState } from '../components/StatusBanner';
import { ToolHeader } from '../components/ToolHeader';
import {
  convertSheetsToPdf,
  ExcelToPdfOptions,
  ParsedSpreadsheetSheet,
  parseSpreadsheetBuffer,
} from '../utils/excelPdfUtils';
import {
  downloadBlob,
  formatBytes,
  sanitizeBaseName,
  sanitizeOutputFilename,
} from '../utils/format';

export const ExcelToPdfTool: React.FC<{ onBack: () => void }> = ({ onBack }) => {
  const [sourceInfo, setSourceInfo] = useState<{ name: string; size: number } | null>(null);
  const [sheets, setSheets] = useState<ParsedSpreadsheetSheet[]>([]);
  const [activePreviewSheet, setActivePreviewSheet] = useState(0);

  const [options, setOptions] = useState<ExcelToPdfOptions>({
    paperSize: 'A4',
    orientation: 'landscape',
    marginPt: 28,
    fontSizePt: 9,
    repeatHeader: true,
    showGridlines: true,
    showPageNumbers: true,
    preserveWorkbookColors: true,
    autoFitWideTables: true,
    headerTheme: 'indigo',
  });

  const [outputName, setOutputName] = useState('');
  const [converting, setConverting] = useState(false);
  const [status, setStatus] = useState<StatusState | null>(null);
  const [previewTarget, setPreviewTarget] = useState<PdfPreviewTarget | null>(null);
  const [lastPdf, setLastPdf] = useState<{ bytes: ArrayBuffer; name: string } | null>(null);

  const handleLoadSpreadsheet = async (file: File) => {
    const lower = file.name.toLowerCase();
    if (!lower.endsWith('.xlsx') && !lower.endsWith('.csv') && !lower.endsWith('.tsv')) {
      setStatus({
        type: 'error',
        message: 'Unsupported format. Please select an Excel (.xlsx), .csv, or .tsv file.',
      });
      return;
    }
    if (file.size > 60 * 1024 * 1024) {
      setStatus({
        type: 'error',
        message: 'Spreadsheet exceeds the 60 MB browser safety limit.',
      });
      return;
    }

    try {
      setStatus({ type: 'info', message: `Reading "${file.name}" locally...` });
      const buffer = await file.arrayBuffer();
      const parsed = await parseSpreadsheetBuffer(buffer, file.name);
      if (parsed.length === 0) {
        setStatus({ type: 'error', message: 'No populated worksheets or rows found.' });
        return;
      }

      const maxCols = parsed.reduce((m, s) => Math.max(m, s.colWidths.length), 0);
      setOptions((prev) => ({
        ...prev,
        orientation: maxCols >= 5 ? 'landscape' : 'portrait',
      }));
      setSourceInfo({ name: file.name, size: file.size });
      setSheets(parsed);
      setActivePreviewSheet(0);
      setLastPdf(null);
      setOutputName(sanitizeBaseName(file.name));
      setStatus({
        type: 'success',
        message: `Loaded ${parsed.length} worksheet${parsed.length === 1 ? '' : 's'} with workbook styling & merged headers.`,
      });
    } catch (err) {
      setStatus({
        type: 'error',
        message:
          err instanceof Error
            ? err.message
            : 'Unable to parse spreadsheet. Legacy .xls binary files should be saved as .xlsx first.',
      });
    }
  };

  const toggleSheet = (idx: number) => {
    setSheets((prev) =>
      prev.map((s, i) => (i === idx ? { ...s, selected: !s.selected } : s)),
    );
    setLastPdf(null);
  };

  const handleGenerate = async (previewOnly: boolean) => {
    if (sheets.length === 0) return;
    setConverting(true);
    setStatus({ type: 'info', message: 'Laying out paginated vector PDF tables...' });
    try {
      const pdfBytes = await convertSheetsToPdf(sheets, options);
      const ab = pdfBytes.slice().buffer;
      const filename = sanitizeOutputFilename(outputName || 'spreadsheet', '.pdf');
      setLastPdf({ bytes: ab, name: filename });

      if (previewOnly) {
        setPreviewTarget({
          name: filename,
          bytes: ab,
          sizeBytes: pdfBytes.byteLength,
          onDownload: () => downloadBlob(new Blob([ab], { type: 'application/pdf' }), filename),
        });
        setStatus({
          type: 'success',
          message: `Ready to preview (${formatBytes(pdfBytes.byteLength)}).`,
        });
      } else {
        downloadBlob(new Blob([ab], { type: 'application/pdf' }), filename);
        setStatus({
          type: 'success',
          message: `Downloaded "${filename}" (${formatBytes(pdfBytes.byteLength)}).`,
        });
      }
    } catch (err) {
      setStatus({
        type: 'error',
        message: err instanceof Error ? err.message : 'Unable to convert spreadsheet to PDF.',
      });
    } finally {
      setConverting(false);
    }
  };

  const resetAll = () => {
    setSourceInfo(null);
    setSheets([]);
    setLastPdf(null);
    setStatus(null);
  };

  const previewSheet = sheets[activePreviewSheet];

  return (
    <div className="space-y-6">
      <ToolHeader
        toolId="excel-to-pdf"
        categoryLabel="PDF Tools"
        breadcrumbLabel="Excel to PDF"
        title="Excel to PDF"
        description="Convert multi-sheet Excel (.xlsx) workbooks and CSV tables into paginated vector PDF pages preserving cell colors, bold headers, and merged titles."
        onBack={onBack}
        onReset={resetAll}
        hasContent={Boolean(sourceInfo)}
      />

      {!sourceInfo ? (
        <DropZone
          accept=".xlsx,.csv,.tsv,application/vnd.openxmlformats-officedocument.spreadsheetml.sheet,text/csv"
          title="Drop an Excel (.xlsx) or CSV spreadsheet"
          subtitle="Preserves cell fills, merged title banners, headers on page breaks, and auto-fits wide columns"
          buttonText="Choose Excel / CSV"
          onFiles={(files) => {
            if (files[0]) void handleLoadSpreadsheet(files[0]);
          }}
        />
      ) : (
        <div className="space-y-4">
          <div className="rounded-xl border border-[#E5E7EB] bg-white p-4 dark:border-[#23283B] dark:bg-[#131620]">
            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#E5E7EB] pb-3 dark:border-[#23283B]">
              <div>
                <div className="text-[14px] font-semibold text-[#172033] dark:text-white">
                  {sourceInfo.name}
                </div>
                <div className="text-[12px] text-[#667085] dark:text-[#A1AAC0]">
                  {formatBytes(sourceInfo.size)} · {sheets.length} sheet
                  {sheets.length === 1 ? '' : 's'}
                </div>
              </div>
              <div className="flex flex-wrap gap-1.5">
                {sheets.map((s, idx) => (
                  <label
                    key={`${s.name}-${idx}`}
                    className={`inline-flex cursor-pointer items-center gap-1.5 rounded-lg border px-2.5 py-1 text-[12px] font-medium transition ${
                      s.selected
                        ? 'border-[#5146E5] bg-[#EEF2FF] text-[#4338CA] dark:border-[#6366F1] dark:bg-[#312E81]/60 dark:text-[#C7D2FE]'
                        : 'border-[#E5E7EB] bg-[#F7F8FA] text-[#667085] dark:border-[#23283B] dark:bg-[#0D1017] dark:text-[#94A3B8]'
                    }`}
                  >
                    <input
                      type="checkbox"
                      checked={s.selected}
                      onChange={() => toggleSheet(idx)}
                      className="rounded accent-[#5146E5]"
                    />
                    {s.name} ({s.rows.length})
                  </label>
                ))}
              </div>
            </div>

            <div className="mt-3 grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4 text-[12px]">
              <div>
                <label className="block text-[11px] font-medium text-[#667085] dark:text-[#A1AAC0]">
                  Paper &amp; Orientation
                </label>
                <div className="mt-1 flex gap-1.5">
                  <select
                    value={options.paperSize}
                    onChange={(e) =>
                      setOptions((o) => ({ ...o, paperSize: e.target.value as 'A4' | 'LETTER' }))
                    }
                    className="w-1/2 rounded-lg border border-[#E5E7EB] bg-[#F7F8FA] px-2 py-1.5 text-[#172033] dark:border-[#23283B] dark:bg-[#0D1017] dark:text-white"
                  >
                    <option value="A4">A4</option>
                    <option value="LETTER">US Letter</option>
                  </select>
                  <select
                    value={options.orientation}
                    onChange={(e) =>
                      setOptions((o) => ({
                        ...o,
                        orientation: e.target.value as 'landscape' | 'portrait',
                      }))
                    }
                    className="w-1/2 rounded-lg border border-[#E5E7EB] bg-[#F7F8FA] px-2 py-1.5 text-[#172033] dark:border-[#23283B] dark:bg-[#0D1017] dark:text-white"
                  >
                    <option value="landscape">Landscape</option>
                    <option value="portrait">Portrait</option>
                  </select>
                </div>
              </div>

              <div>
                <label className="block text-[11px] font-medium text-[#667085] dark:text-[#A1AAC0]">
                  Header style
                </label>
                <select
                  value={options.headerTheme}
                  onChange={(e) =>
                    setOptions((o) => ({
                      ...o,
                      headerTheme: e.target.value as 'indigo' | 'slate' | 'light',
                    }))
                  }
                  className="mt-1 w-full rounded-lg border border-[#E5E7EB] bg-[#F7F8FA] px-2.5 py-1.5 text-[#172033] dark:border-[#23283B] dark:bg-[#0D1017] dark:text-white"
                >
                  <option value="indigo">BitsFlow Indigo Header</option>
                  <option value="slate">Classic Dark Slate</option>
                  <option value="light">Soft Minimal Tint</option>
                </select>
              </div>

              <div>
                <label className="block text-[11px] font-medium text-[#667085] dark:text-[#A1AAC0]">
                  Table font size: {options.fontSizePt} pt
                </label>
                <input
                  type="range"
                  min={7}
                  max={12}
                  step={0.5}
                  value={options.fontSizePt}
                  onChange={(e) =>
                    setOptions((o) => ({ ...o, fontSizePt: Number(e.target.value) }))
                  }
                  className="mt-2.5 w-full accent-[#5146E5]"
                />
              </div>

              <div className="flex flex-col justify-center gap-1.5 pt-1">
                <label className="inline-flex cursor-pointer items-center gap-2 text-[#172033] dark:text-[#E2E8F0]">
                  <input
                    type="checkbox"
                    checked={options.preserveWorkbookColors}
                    onChange={(e) =>
                      setOptions((o) => ({ ...o, preserveWorkbookColors: e.target.checked }))
                    }
                    className="rounded accent-[#5146E5]"
                  />
                  Keep workbook cell colors
                </label>
                <label className="inline-flex cursor-pointer items-center gap-2 text-[#172033] dark:text-[#E2E8F0]">
                  <input
                    type="checkbox"
                    checked={options.repeatHeader}
                    onChange={(e) =>
                      setOptions((o) => ({ ...o, repeatHeader: e.target.checked }))
                    }
                    className="rounded accent-[#5146E5]"
                  />
                  Repeat header row on new page
                </label>
                <label className="inline-flex cursor-pointer items-center gap-2 text-[#172033] dark:text-[#E2E8F0]">
                  <input
                    type="checkbox"
                    checked={options.showGridlines}
                    onChange={(e) =>
                      setOptions((o) => ({ ...o, showGridlines: e.target.checked }))
                    }
                    className="rounded accent-[#5146E5]"
                  />
                  Draw clean cell borders
                </label>
              </div>
            </div>
          </div>

          {/* Sheet Data Preview */}
          {previewSheet && (
            <div className="rounded-xl border border-[#E5E7EB] bg-white p-4 dark:border-[#23283B] dark:bg-[#131620]">
              <div className="mb-2.5 flex flex-wrap items-center justify-between gap-2">
                <span className="inline-flex items-center gap-1.5 text-[13px] font-semibold text-[#172033] dark:text-white">
                  <FileSpreadsheet size={15} className="text-[#5146E5]" /> Worksheet Preview
                </span>
                {sheets.length > 1 && (
                  <div className="flex flex-wrap gap-1">
                    {sheets.map((s, idx) => (
                      <button
                        key={`tab-${idx}`}
                        type="button"
                        onClick={() => setActivePreviewSheet(idx)}
                        className={`rounded-md px-2.5 py-1 text-[11px] font-medium ${
                          idx === activePreviewSheet
                            ? 'bg-[#5146E5] text-white'
                            : 'bg-[#F7F8FA] text-[#667085] hover:bg-[#EEF2FF] dark:bg-[#0D1017] dark:text-[#A1AAC0] dark:hover:bg-[#1B2030]'
                        }`}
                      >
                        {s.name}
                      </button>
                    ))}
                  </div>
                )}
              </div>

              <div className="max-h-72 overflow-auto rounded-lg border border-[#E5E7EB] dark:border-[#23283B]">
                <table className="w-full border-collapse text-[12px]">
                  <tbody>
                    {previewSheet.rows.slice(0, 40).map((row, rIdx) => (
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
                        {row.map((cell, cIdx) => {
                          if (cell.coveredByMerge) return null;
                          const style: React.CSSProperties = {};
                          if (options.preserveWorkbookColors && cell.bgHex) {
                            style.backgroundColor = cell.bgHex;
                          }
                          if (options.preserveWorkbookColors && cell.textHex) {
                            style.color = cell.textHex;
                          }
                          return (
                            <td
                              key={cIdx}
                              colSpan={cell.colSpan || 1}
                              style={style}
                              className={`max-w-[240px] truncate border border-[#E5E7EB] px-2.5 py-1.5 text-[#172033] dark:border-[#23283B] dark:text-[#E2E8F0] ${
                                cell.align === 'right'
                                  ? 'text-right font-mono'
                                  : cell.align === 'center'
                                    ? 'text-center'
                                    : 'text-left'
                              } ${cell.bold ? 'font-semibold' : ''}`}
                            >
                              {cell.text}
                            </td>
                          );
                        })}
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          )}

          {/* Export Bar */}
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
                disabled={converting}
                onClick={() => void handleGenerate(true)}
                className="inline-flex items-center gap-1.5 rounded-lg border border-[#E5E7EB] bg-white px-3.5 py-2 text-[13px] font-medium text-[#172033] hover:bg-[#F7F8FA] disabled:opacity-50 dark:border-[#23283B] dark:bg-[#0D1017] dark:text-[#E2E8F0] dark:hover:bg-[#1B2030]"
              >
                <Eye size={15} /> Preview PDF
              </button>
              <button
                type="button"
                disabled={converting}
                onClick={() => void handleGenerate(false)}
                className="inline-flex items-center gap-1.5 rounded-lg bg-[#5146E5] px-4 py-2 text-[13px] font-medium text-white hover:bg-[#4338CA] disabled:opacity-50 dark:bg-[#6366F1] dark:hover:bg-[#4F46E5]"
              >
                <Download size={15} />
                {converting ? 'Generating PDF...' : 'Convert & Download PDF'}
              </button>
            </div>
          </div>
        </div>
      )}

      <StatusBanner status={status} />

      {lastPdf && (
        <ChainWorkflowBar
          sourceLabel="Excel to PDF"
          buildFiles={() => [
            new File([lastPdf.bytes], lastPdf.name, { type: 'application/pdf' }),
          ]}
          actions={[
            { targetToolId: 'compress', label: 'Compress PDF' },
            { targetToolId: 'merge', label: 'Merge with other PDFs' },
            { targetToolId: 'watermark', label: 'Add Watermark' },
          ]}
        />
      )}

      <PdfPreviewModal
        target={previewTarget}
        onClose={() => setPreviewTarget(null)}
      />
    </div>
  );
};
