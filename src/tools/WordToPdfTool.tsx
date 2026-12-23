import React, { useState } from 'react';
import { Download, Eye, FileText } from 'lucide-react';
import { ChainWorkflowBar } from '../components/ChainWorkflowBar';
import { DropZone } from '../components/DropZone';
import { PdfPreviewModal, PdfPreviewTarget } from '../components/PdfPreviewModal';
import { StatusBanner, StatusState } from '../components/StatusBanner';
import { ToolHeader } from '../components/ToolHeader';
import {
  downloadBlob,
  formatBytes,
  sanitizeBaseName,
  sanitizeOutputFilename,
} from '../utils/format';
import {
  parseMammothHtmlToBlocks,
  renderDocBlocksToPdf,
  StructuredDocBlock,
  WordToPdfOptions,
} from '../utils/wordPdfUtils';

export const WordToPdfTool: React.FC<{ onBack: () => void }> = ({ onBack }) => {
  const [docInfo, setDocInfo] = useState<{ name: string; size: number } | null>(null);
  const [blocks, setBlocks] = useState<StructuredDocBlock[]>([]);
  const [warnings, setWarnings] = useState<string[]>([]);
  const [options, setOptions] = useState<WordToPdfOptions>({
    paperSize: 'A4',
    marginPt: 46,
    baseFontPt: 11,
    showPageNumbers: true,
  });

  const [outputName, setOutputName] = useState('');
  const [converting, setConverting] = useState(false);
  const [status, setStatus] = useState<StatusState | null>(null);
  const [previewTarget, setPreviewTarget] = useState<PdfPreviewTarget | null>(null);
  const [lastPdf, setLastPdf] = useState<{ bytes: ArrayBuffer; name: string } | null>(null);

  const handleLoadDocx = async (file: File) => {
    if (!file.name.toLowerCase().endsWith('.docx')) {
      setStatus({
        type: 'error',
        message: 'Please choose a standard .docx Word file. Legacy binary .doc files should be saved as .docx first.',
      });
      return;
    }
    if (file.size > 60 * 1024 * 1024) {
      setStatus({
        type: 'error',
        message: 'Document exceeds the 60 MB browser safety limit.',
      });
      return;
    }

    try {
      setStatus({ type: 'info', message: `Parsing "${file.name}" locally...` });
      const arrayBuffer = await file.arrayBuffer();
      const mammoth = await import('mammoth');
      const res = await mammoth.convertToHtml({ arrayBuffer });
      const parsedBlocks = parseMammothHtmlToBlocks(res.value || '');

      if (parsedBlocks.length === 0) {
        setStatus({
          type: 'error',
          message: 'No readable headings, paragraphs, tables, or images were found in this DOCX.',
        });
        return;
      }

      setDocInfo({ name: file.name, size: file.size });
      setBlocks(parsedBlocks);
      setWarnings((res.messages || []).map((m) => m.message).slice(0, 4));
      setLastPdf(null);
      setOutputName(sanitizeBaseName(file.name));
      setStatus({
        type: 'success',
        message: `Parsed ${parsedBlocks.length} document block${parsedBlocks.length === 1 ? '' : 's'} ready for PDF rendering.`,
      });
    } catch (err) {
      setStatus({
        type: 'error',
        message:
          err instanceof Error
            ? err.message
            : 'Unable to parse DOCX archive. Make sure the file is not password-protected or corrupted.',
      });
    }
  };

  const handleGenerate = async (previewOnly: boolean) => {
    if (blocks.length === 0) return;
    setConverting(true);
    setStatus({ type: 'info', message: 'Rendering paginated vector PDF locally...' });
    try {
      const pdfBytes = await renderDocBlocksToPdf(blocks, options);
      const ab = pdfBytes.slice().buffer;
      const filename = sanitizeOutputFilename(outputName || 'document', '.pdf');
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
          message: `Ready to inspect (${formatBytes(pdfBytes.byteLength)}).`,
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
        message: err instanceof Error ? err.message : 'Unable to export PDF.',
      });
    } finally {
      setConverting(false);
    }
  };

  const resetAll = () => {
    setDocInfo(null);
    setBlocks([]);
    setWarnings([]);
    setLastPdf(null);
    setStatus(null);
  };

  return (
    <div className="space-y-6">
      <ToolHeader
        toolId="word-to-pdf"
        categoryLabel="PDF Tools"
        breadcrumbLabel="Word to PDF"
        title="Word to PDF"
        description="Convert Microsoft Word (.docx) files into crisp paginated PDFs preserving headings, bold/italic/underline styles, quotes, code, proportional tables, and embedded images."
        onBack={onBack}
        onReset={resetAll}
        hasContent={Boolean(docInfo)}
      />

      {!docInfo ? (
        <DropZone
          accept=".docx,application/vnd.openxmlformats-officedocument.wordprocessingml.document"
          title="Drop a Microsoft Word (.docx) file"
          subtitle="Converts headings, rich paragraphs, proportional tables, bullet lists & inline figures cleanly"
          buttonText="Choose DOCX file"
          onFiles={(files) => {
            if (files[0]) void handleLoadDocx(files[0]);
          }}
        />
      ) : (
        <div className="space-y-4">
          <div className="rounded-xl border border-[#E5E7EB] bg-white p-4 dark:border-[#23283B] dark:bg-[#131620]">
            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#E5E7EB] pb-3 dark:border-[#23283B]">
              <div>
                <div className="text-[14px] font-semibold text-[#172033] dark:text-white">
                  {docInfo.name}
                </div>
                <div className="text-[12px] text-[#667085] dark:text-[#A1AAC0]">
                  {formatBytes(docInfo.size)} · {blocks.length} content blocks
                </div>
              </div>
            </div>

            <div className="mt-3 grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4 text-[12px]">
              <div>
                <label className="block text-[11px] font-medium text-[#667085] dark:text-[#A1AAC0]">
                  Paper size
                </label>
                <select
                  value={options.paperSize}
                  onChange={(e) =>
                    setOptions((o) => ({ ...o, paperSize: e.target.value as 'A4' | 'LETTER' }))
                  }
                  className="mt-1 w-full rounded-lg border border-[#E5E7EB] bg-[#F7F8FA] px-2.5 py-1.5 text-[#172033] dark:border-[#23283B] dark:bg-[#0D1017] dark:text-white"
                >
                  <option value="A4">A4 (210 × 297 mm)</option>
                  <option value="LETTER">US Letter (8.5 × 11 in)</option>
                </select>
              </div>

              <div>
                <label className="block text-[11px] font-medium text-[#667085] dark:text-[#A1AAC0]">
                  Page margins
                </label>
                <select
                  value={options.marginPt}
                  onChange={(e) =>
                    setOptions((o) => ({ ...o, marginPt: Number(e.target.value) }))
                  }
                  className="mt-1 w-full rounded-lg border border-[#E5E7EB] bg-[#F7F8FA] px-2.5 py-1.5 text-[#172033] dark:border-[#23283B] dark:bg-[#0D1017] dark:text-white"
                >
                  <option value={28}>Narrow (28 pt)</option>
                  <option value={46}>Standard (46 pt)</option>
                  <option value={64}>Wide (64 pt)</option>
                </select>
              </div>

              <div>
                <label className="block text-[11px] font-medium text-[#667085] dark:text-[#A1AAC0]">
                  Body font size: {options.baseFontPt} pt
                </label>
                <input
                  type="range"
                  min={9}
                  max={14}
                  step={0.5}
                  value={options.baseFontPt}
                  onChange={(e) =>
                    setOptions((o) => ({ ...o, baseFontPt: Number(e.target.value) }))
                  }
                  className="mt-2.5 w-full accent-[#5146E5]"
                />
              </div>

              <label className="flex cursor-pointer items-center gap-2 pt-4 text-[#172033] dark:text-[#E2E8F0]">
                <input
                  type="checkbox"
                  checked={options.showPageNumbers}
                  onChange={(e) =>
                    setOptions((o) => ({ ...o, showPageNumbers: e.target.checked }))
                  }
                  className="rounded accent-[#5146E5]"
                />
                Show page numbers in footer
              </label>
            </div>

            {warnings.length > 0 && (
              <div className="mt-3 rounded-lg border border-[#E5E7EB] bg-[#F7F8FA] px-3 py-2 text-[11px] text-[#667085] dark:border-[#23283B] dark:bg-[#0D1017] dark:text-[#A1AAC0]">
                Parser notes: {warnings.join(' · ')}
              </div>
            )}
          </div>

          {/* Document Preview */}
          <div className="rounded-xl border border-[#E5E7EB] bg-white p-4 dark:border-[#23283B] dark:bg-[#131620]">
            <div className="mb-2.5 flex items-center gap-1.5 text-[13px] font-semibold text-[#172033] dark:text-white">
              <FileText size={15} className="text-[#5146E5]" /> Content Outline Preview
            </div>

            <div className="max-h-80 space-y-2.5 overflow-auto rounded-lg border border-[#E5E7EB] bg-[#F8FAFC] p-4 text-[13px] text-[#172033] dark:border-[#23283B] dark:bg-[#0D1017] dark:text-[#E2E8F0]">
              {blocks.slice(0, 35).map((b, i) => {
                if (b.kind === 'heading') {
                  return (
                    <div
                      key={i}
                      className={
                        b.level === 1
                          ? 'text-[17px] font-bold'
                          : b.level === 2
                            ? 'text-[15px] font-semibold'
                            : 'text-[13.5px] font-semibold'
                      }
                    >
                      {b.runs.map((r) => r.text).join('')}
                    </div>
                  );
                }
                if (b.kind === 'blockquote') {
                  return (
                    <blockquote
                      key={i}
                      className="border-l-4 border-[#5146E5] pl-3 italic text-[#475569] dark:text-[#CBD5E1]"
                    >
                      {b.runs.map((r) => r.text).join('')}
                    </blockquote>
                  );
                }
                if (b.kind === 'code') {
                  return (
                    <pre
                      key={i}
                      className="overflow-x-auto rounded border border-[#E5E7EB] bg-white p-2 font-mono text-[11.5px] dark:border-[#23283B] dark:bg-[#131620]"
                    >
                      {b.text}
                    </pre>
                  );
                }
                if (b.kind === 'list-item') {
                  return (
                    <div key={i} className="pl-4 text-[12.5px]">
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
                      key={i}
                      className="overflow-x-auto rounded border border-[#E5E7EB] dark:border-[#23283B]"
                    >
                      <table className="w-full border-collapse text-[11.5px]">
                        <tbody>
                          {b.rows.slice(0, 8).map((r, ri) => (
                            <tr
                              key={ri}
                              className={ri === 0 ? 'bg-[#EEF2FF] font-semibold dark:bg-[#1E2438]' : ''}
                            >
                              {r.map((cell, ci) => (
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
                if (b.kind === 'image') {
                  return (
                    <img
                      key={i}
                      src={b.dataUrl}
                      alt="Embedded figure"
                      className="max-h-36 rounded border border-[#E5E7EB] object-contain dark:border-[#23283B]"
                    />
                  );
                }
                return (
                  <p key={i} className="text-[12.5px] leading-relaxed">
                    {b.runs.map((r, ri) => (
                      <span
                        key={ri}
                        className={`${r.bold ? 'font-semibold' : ''} ${r.italic ? 'italic' : ''} ${r.underline ? 'underline' : ''}`}
                      >
                        {r.text}
                      </span>
                    ))}
                  </p>
                );
              })}
            </div>
          </div>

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
                {converting ? 'Rendering PDF...' : 'Convert & Download PDF'}
              </button>
            </div>
          </div>
        </div>
      )}

      <StatusBanner status={status} />

      {lastPdf && (
        <ChainWorkflowBar
          sourceLabel="Word to PDF"
          buildFiles={() => [
            new File([lastPdf.bytes], lastPdf.name, { type: 'application/pdf' }),
          ]}
          actions={[
            { targetToolId: 'compress', label: 'Compress PDF' },
            { targetToolId: 'sign', label: 'Sign PDF' },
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
