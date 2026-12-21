import React, { useRef, useState } from 'react';
import { PDFDocument, PageSizes, StandardFonts, rgb } from 'pdf-lib';
import {
  ArrowDown,
  ArrowUp,
  CheckCircle2,
  Download,
  Eye,
  FilePlus2,
  Heading2,
  Image as ImageIcon,
  List,
  MessageSquareQuote,
  Minus,
  Pilcrow,
  Sparkles,
  Table2,
  Trash2,
} from 'lucide-react';
import { ChainWorkflowBar } from '../components/ChainWorkflowBar';
import { PdfPreviewModal, PdfPreviewTarget } from '../components/PdfPreviewModal';
import { StatusBanner, StatusState } from '../components/StatusBanner';
import { ToolHeader } from '../components/ToolHeader';
import {
  DocBlock,
  DocBlockKind,
  parseMarkdownToDocBlocks,
  wrapTextToWidth,
} from '../utils/createPdfUtils';
import { validateImageFile } from '../utils/fileValidation';
import {
  downloadBlob,
  formatBytes,
  sanitizeBaseName,
  sanitizeOutputFilename,
} from '../utils/format';
import { toPdfWinAnsiSafe } from '../utils/pdfUtils';

type PageFormat = 'a4' | 'letter' | 'legal';
type FontTheme = 'sans' | 'serif' | 'mono';

const ACCENT_OPTIONS = [
  { id: '#5146E5', label: 'Indigo', rgb: [81 / 255, 70 / 255, 229 / 255] as const },
  { id: '#15966A', label: 'Emerald', rgb: [21 / 255, 150 / 255, 106 / 255] as const },
  { id: '#0F172A', label: 'Charcoal', rgb: [15 / 255, 23 / 255, 42 / 255] as const },
  { id: '#E11D48', label: 'Crimson', rgb: [225 / 255, 29 / 255, 72 / 255] as const },
];

const INITIAL_BLOCKS: DocBlock[] = [
  {
    id: 'init-1',
    kind: 'heading',
    level: 1,
    text: 'Executive Summary',
  },
  {
    id: 'init-2',
    kind: 'paragraph',
    text: 'Draft structured reports, study notes, proposals, or checklists and export them straight to a cleanly formatted PDF inside your browser.',
  },
  {
    id: 'init-3',
    kind: 'bullets',
    text: '100% client-side PDF generation\nAutomatic multi-page pagination\nEmbeds images, tables, callouts, and page numbers',
  },
];

export const CreatePdfTool: React.FC<{ onBack: () => void }> = ({ onBack }) => {
  const [title, setTitle] = useState('Project Proposal & Notes');
  const [subtitle, setSubtitle] = useState('Prepared with BitsFlow');
  const [footerLabel, setFooterLabel] = useState('');
  const [pageFormat, setPageFormat] = useState<PageFormat>('a4');
  const [fontTheme, setFontTheme] = useState<FontTheme>('sans');
  const [accentHex, setAccentHex] = useState('#5146E5');
  const [showPageNumbers, setShowPageNumbers] = useState(true);
  const [blocks, setBlocks] = useState<DocBlock[]>(INITIAL_BLOCKS);

  const [pasteMode, setPasteMode] = useState(false);
  const [pasteText, setPasteText] = useState('');
  const [busy, setBusy] = useState(false);
  const [status, setStatus] = useState<StatusState | null>(null);
  const [builtResult, setBuiltResult] = useState<{
    blob: Blob;
    bytes: ArrayBuffer;
    filename: string;
    pageCount: number;
  } | null>(null);
  const [previewTarget, setPreviewTarget] = useState<PdfPreviewTarget | null>(
    null,
  );

  const imageInputRef = useRef<HTMLInputElement | null>(null);

  const resetWorkspace = () => {
    setTitle('Untitled Document');
    setSubtitle('');
    setFooterLabel('');
    setBlocks([{ id: 'blk-reset', kind: 'paragraph', text: '' }]);
    setBuiltResult(null);
    setPreviewTarget(null);
    setStatus(null);
  };

  const addBlock = (kind: DocBlockKind) => {
    const id = `blk-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 5)}`;
    const defaults: Record<DocBlockKind, Partial<DocBlock>> = {
      heading: { level: 2, text: 'Section Heading' },
      paragraph: { text: '' },
      bullets: { text: 'First key point\nSecond key point' },
      callout: { text: 'Key takeaway or important note.' },
      table: { text: 'Item | Details\nMetric A | Value 1\nMetric B | Value 2' },
      divider: { text: '' },
      image: { text: '' },
    };
    setBlocks((prev) => [...prev, { id, kind, text: '', ...defaults[kind] }]);
  };

  const handleImagePick = async (files: FileList | null) => {
    const f = files?.[0];
    if (!f) return;
    const check = await validateImageFile(f);
    if (!check.valid) {
      setStatus({ type: 'error', message: check.reason || 'Invalid image.' });
      return;
    }
    const reader = new FileReader();
    reader.onload = () => {
      const dataUrl = typeof reader.result === 'string' ? reader.result : '';
      if (!dataUrl) return;
      setBlocks((prev) => [
        ...prev,
        {
          id: `img-${Date.now().toString(36)}`,
          kind: 'image',
          text: f.name.replace(/\.[^.]+$/, ''),
          imageDataUrl: dataUrl,
          imageName: f.name,
        },
      ]);
      setBuiltResult(null);
    };
    reader.readAsDataURL(f);
  };

  const moveBlock = (idx: number, delta: number) => {
    const next = idx + delta;
    if (next < 0 || next >= blocks.length) return;
    setBlocks((prev) => {
      const copy = [...prev];
      const [moved] = copy.splice(idx, 1);
      copy.splice(next, 0, moved);
      return copy;
    });
  };

  const handleImportPaste = () => {
    if (!pasteText.trim()) return;
    const parsed = parseMarkdownToDocBlocks(pasteText);
    setBlocks(parsed);
    setPasteMode(false);
    setBuiltResult(null);
    setStatus({
      type: 'success',
      message: `Converted notes into ${parsed.length} formatted PDF block(s).`,
    });
  };

  const handleCreatePdf = async () => {
    if (busy) return;
    setBusy(true);
    setStatus({ type: 'info', message: 'Generating formatted PDF document locally...' });

    try {
      const pdfDoc = await PDFDocument.create();
      const [regName, boldName] =
        fontTheme === 'serif'
          ? [StandardFonts.TimesRoman, StandardFonts.TimesRomanBold]
          : fontTheme === 'mono'
            ? [StandardFonts.Courier, StandardFonts.CourierBold]
            : [StandardFonts.Helvetica, StandardFonts.HelveticaBold];

      const fontRegular = await pdfDoc.embedFont(regName);
      const fontBold = await pdfDoc.embedFont(boldName);

      const pageDims =
        pageFormat === 'a4'
          ? PageSizes.A4
          : pageFormat === 'letter'
            ? PageSizes.Letter
            : PageSizes.Legal;
      const [pageW, pageH] = pageDims;
      const marginX = 50;
      const topMargin = 54;
      const bottomMargin = 52;
      const contentW = pageW - marginX * 2;

      const accentTuple =
        ACCENT_OPTIONS.find((a) => a.id === accentHex)?.rgb ?? ACCENT_OPTIONS[0].rgb;
      const accentColor = rgb(accentTuple[0], accentTuple[1], accentTuple[2]);
      const inkColor = rgb(0.09, 0.12, 0.2);
      const mutedColor = rgb(0.4, 0.44, 0.52);
      const borderColor = rgb(0.86, 0.88, 0.91);

      let page = pdfDoc.addPage([pageW, pageH]);
      let y = pageH - topMargin;

      const ensureSpace = (neededHeight: number) => {
        if (y - neededHeight < bottomMargin) {
          page = pdfDoc.addPage([pageW, pageH]);
          y = pageH - topMargin;
        }
      };

      // Document Header Block
      const safeTitle = toPdfWinAnsiSafe(title.trim());
      const safeSub = toPdfWinAnsiSafe(subtitle.trim());
      if (safeTitle) {
        const titleLines = wrapTextToWidth(safeTitle, fontBold, 22, contentW);
        for (const ln of titleLines) {
          ensureSpace(28);
          page.drawText(ln, {
            x: marginX,
            y: y - 20,
            size: 22,
            font: fontBold,
            color: inkColor,
          });
          y -= 28;
        }
      }
      if (safeSub) {
        const subLines = wrapTextToWidth(safeSub, fontRegular, 11, contentW);
        for (const ln of subLines) {
          ensureSpace(16);
          page.drawText(ln, {
            x: marginX,
            y: y - 10,
            size: 11,
            font: fontRegular,
            color: mutedColor,
          });
          y -= 16;
        }
      }
      if (safeTitle || safeSub) {
        y -= 6;
        page.drawLine({
          start: { x: marginX, y },
          end: { x: marginX + contentW, y },
          thickness: 1.5,
          color: accentColor,
        });
        y -= 18;
      }

      // Render structured blocks
      for (const blk of blocks) {
        if (blk.kind === 'divider') {
          ensureSpace(18);
          y -= 6;
          page.drawLine({
            start: { x: marginX, y },
            end: { x: marginX + contentW, y },
            thickness: 0.75,
            color: borderColor,
          });
          y -= 12;
          continue;
        }

        if (blk.kind === 'image' && blk.imageDataUrl) {
          try {
            const isPng = blk.imageDataUrl.startsWith('data:image/png');
            const comma = blk.imageDataUrl.indexOf(',');
            const bin = atob(blk.imageDataUrl.slice(comma + 1));
            const bytes = new Uint8Array(bin.length);
            for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
            const img = isPng
              ? await pdfDoc.embedPng(bytes)
              : await pdfDoc.embedJpg(bytes);
            const nat = img.scale(1);
            const maxImgH = pageH - topMargin - bottomMargin - 40;
            const fit = Math.min(1, contentW / nat.width, maxImgH / nat.height);
            const drawW = nat.width * fit;
            const drawH = nat.height * fit;
            ensureSpace(drawH + 26);
            page.drawImage(img, {
              x: marginX + (contentW - drawW) / 2,
              y: y - drawH,
              width: drawW,
              height: drawH,
            });
            y -= drawH + 10;
            const cap = toPdfWinAnsiSafe(blk.text.trim());
            if (cap) {
              ensureSpace(16);
              page.drawText(cap, {
                x: marginX,
                y: y - 8,
                size: 9.5,
                font: fontRegular,
                color: mutedColor,
              });
              y -= 16;
            }
            y -= 8;
          } catch {
            // Skip invalid image block cleanly
          }
          continue;
        }

        const clean = toPdfWinAnsiSafe(blk.text);
        if (!clean.trim()) continue;

        if (blk.kind === 'heading') {
          const size = blk.level === 1 ? 16 : 13.5;
          const lead = blk.level === 1 ? 22 : 19;
          const lines = wrapTextToWidth(clean, fontBold, size, contentW);
          ensureSpace(lines.length * lead + 8);
          y -= 4;
          for (const ln of lines) {
            page.drawText(ln, {
              x: marginX,
              y: y - size,
              size,
              font: fontBold,
              color: blk.level === 1 ? accentColor : inkColor,
            });
            y -= lead;
          }
          y -= 4;
          continue;
        }

        if (blk.kind === 'paragraph') {
          const rawParas = clean.split('\n');
          for (const rawP of rawParas) {
            if (!rawP.trim()) {
              y -= 8;
              continue;
            }
            const lines = wrapTextToWidth(rawP, fontRegular, 11, contentW);
            for (const ln of lines) {
              ensureSpace(16);
              page.drawText(ln, {
                x: marginX,
                y: y - 11,
                size: 11,
                font: fontRegular,
                color: inkColor,
              });
              y -= 16;
            }
            y -= 6;
          }
          continue;
        }

        if (blk.kind === 'bullets') {
          const items = clean.split('\n').map((s) => s.trim()).filter(Boolean);
          for (const item of items) {
            const lines = wrapTextToWidth(item, fontRegular, 11, contentW - 18);
            ensureSpace(lines.length * 16 + 4);
            page.drawCircle({
              x: marginX + 6,
              y: y - 7.5,
              size: 2.2,
              color: accentColor,
            });
            for (const ln of lines) {
              page.drawText(ln, {
                x: marginX + 16,
                y: y - 11,
                size: 11,
                font: fontRegular,
                color: inkColor,
              });
              y -= 16;
            }
            y -= 3;
          }
          y -= 6;
          continue;
        }

        if (blk.kind === 'callout') {
          const lines = wrapTextToWidth(clean, fontRegular, 10.5, contentW - 24);
          const boxH = lines.length * 15 + 16;
          ensureSpace(boxH + 8);
          page.drawRectangle({
            x: marginX,
            y: y - boxH,
            width: contentW,
            height: boxH,
            color: rgb(0.96, 0.97, 0.99),
            borderColor,
            borderWidth: 0.75,
          });
          page.drawRectangle({
            x: marginX,
            y: y - boxH,
            width: 3.5,
            height: boxH,
            color: accentColor,
          });
          let ty = y - 12;
          for (const ln of lines) {
            page.drawText(ln, {
              x: marginX + 14,
              y: ty - 8,
              size: 10.5,
              font: fontRegular,
              color: inkColor,
            });
            ty -= 15;
          }
          y -= boxH + 10;
          continue;
        }

        if (blk.kind === 'table') {
          const rows = clean
            .split('\n')
            .map((r) => r.split('|').map((c) => c.trim()))
            .filter((r) => r.some(Boolean));
          if (!rows.length) continue;

          const colCount = Math.max(2, Math.min(4, Math.max(...rows.map((r) => r.length))));
          const colW = contentW / colCount;

          for (let rIdx = 0; rIdx < rows.length; rIdx++) {
            const row = rows[rIdx];
            const isHeader = rIdx === 0;
            const rowH = 22;
            ensureSpace(rowH + 4);
            page.drawRectangle({
              x: marginX,
              y: y - rowH,
              width: contentW,
              height: rowH,
              color: isHeader
                ? rgb(0.93, 0.94, 0.98)
                : rIdx % 2 === 0
                  ? rgb(0.98, 0.98, 0.99)
                  : rgb(1, 1, 1),
              borderColor,
              borderWidth: 0.6,
            });
            for (let c = 0; c < colCount; c++) {
              const cellText = (row[c] ?? '').slice(0, 48);
              page.drawText(cellText, {
                x: marginX + c * colW + 8,
                y: y - 15,
                size: 10,
                font: isHeader ? fontBold : fontRegular,
                color: inkColor,
              });
            }
            y -= rowH;
          }
          y -= 10;
        }
      }

      // Stamp page numbers & optional footer
      const allPages = pdfDoc.getPages();
      const safeFooter = toPdfWinAnsiSafe(footerLabel.trim());
      allPages.forEach((p, idx) => {
        if (safeFooter) {
          p.drawText(safeFooter, {
            x: marginX,
            y: 26,
            size: 9,
            font: fontRegular,
            color: mutedColor,
          });
        }
        if (showPageNumbers) {
          const numText = `${idx + 1} / ${allPages.length}`;
          const tw = fontRegular.widthOfTextAtSize(numText, 9);
          p.drawText(numText, {
            x: pageW - marginX - tw,
            y: 26,
            size: 9,
            font: fontRegular,
            color: mutedColor,
          });
        }
      });

      const outBytes = await pdfDoc.save({ useObjectStreams: true });
      const outBuf = new Uint8Array(outBytes).buffer;
      const outBlob = new Blob([outBuf], { type: 'application/pdf' });
      const filename = sanitizeOutputFilename(
        sanitizeBaseName(title || 'bitsflow-document'),
        'pdf',
      );
      downloadBlob(outBlob, filename);

      setBuiltResult({
        blob: outBlob,
        bytes: outBuf,
        filename,
        pageCount: allPages.length,
      });
      setStatus({
        type: 'success',
        message: `Created & downloaded ${filename} (${allPages.length} page(s) · ${formatBytes(outBlob.size)}).`,
      });
    } catch (err) {
      setStatus({
        type: 'error',
        message: err instanceof Error ? err.message : 'PDF generation failed.',
      });
    } finally {
      setBusy(false);
    }
  };

  const inputClass =
    'mt-1 w-full rounded-lg border border-[#E5E7EB] bg-white px-3 py-2 text-[13px] text-[#172033] outline-none transition focus:border-[#5146E5] dark:border-[#23283B] dark:bg-[#131620] dark:text-white dark:focus:border-[#818CF8]';

  return (
    <div>
      <ToolHeader
        toolId="create-pdf"
        categoryLabel="PDF Tools"
        breadcrumbLabel="Create PDF"
        title="Create PDF Document"
        description="Write structured headings, paragraphs, bullet lists, tables, callouts, or Markdown notes and export a multi-page PDF offline."
        onBack={onBack}
        onReset={resetWorkspace}
        hasContent={blocks.length > 0}
      />

      <input
        ref={imageInputRef}
        type="file"
        accept="image/png,image/jpeg,image/webp"
        className="hidden"
        onChange={(e) => {
          void handleImagePick(e.target.files);
          e.target.value = '';
        }}
      />

      <div className="rounded-xl border border-[#E5E7EB] bg-white p-5 sm:p-6 dark:border-[#23283B] dark:bg-[#131620]">
        {/* Document Header & Layout Settings */}
        <div className="grid gap-3 rounded-xl border border-[#E5E7EB] bg-[#F7F8FA] p-4 sm:grid-cols-2 lg:grid-cols-4 dark:border-[#23283B] dark:bg-[#090B10]">
          <label className="block sm:col-span-2">
            <span className="text-[12px] font-semibold text-[#172033] dark:text-[#E5E7EB]">
              Document Title
            </span>
            <input
              type="text"
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="Document Title"
              className={inputClass}
            />
          </label>
          <label className="block sm:col-span-2">
            <span className="text-[12px] font-semibold text-[#172033] dark:text-[#E5E7EB]">
              Subtitle / Author (optional)
            </span>
            <input
              type="text"
              value={subtitle}
              onChange={(e) => setSubtitle(e.target.value)}
              placeholder="Author or Date"
              className={inputClass}
            />
          </label>

          <label className="block">
            <span className="text-[12px] font-semibold text-[#172033] dark:text-[#E5E7EB]">
              Page Size
            </span>
            <select
              value={pageFormat}
              onChange={(e) => setPageFormat(e.target.value as PageFormat)}
              className={inputClass}
            >
              <option value="a4">A4</option>
              <option value="letter">US Letter</option>
              <option value="legal">Legal</option>
            </select>
          </label>

          <label className="block">
            <span className="text-[12px] font-semibold text-[#172033] dark:text-[#E5E7EB]">
              Typography
            </span>
            <select
              value={fontTheme}
              onChange={(e) => setFontTheme(e.target.value as FontTheme)}
              className={inputClass}
            >
              <option value="sans">Modern Sans</option>
              <option value="serif">Classic Serif</option>
              <option value="mono">Monospace</option>
            </select>
          </label>

          <label className="block">
            <span className="text-[12px] font-semibold text-[#172033] dark:text-[#E5E7EB]">
              Footer Note (optional)
            </span>
            <input
              type="text"
              value={footerLabel}
              onChange={(e) => setFooterLabel(e.target.value)}
              placeholder="Confidential / Draft"
              className={inputClass}
            />
          </label>

          <div className="flex flex-col justify-between">
            <span className="text-[12px] font-semibold text-[#172033] dark:text-[#E5E7EB]">
              Accent &amp; Numbers
            </span>
            <div className="mt-1.5 flex items-center justify-between gap-2">
              <div className="flex gap-1.5">
                {ACCENT_OPTIONS.map((a) => (
                  <button
                    key={a.id}
                    type="button"
                    aria-label={`Accent ${a.label}`}
                    onClick={() => setAccentHex(a.id)}
                    style={{ backgroundColor: a.id }}
                    className={`h-6 w-6 rounded-full transition ${
                      accentHex === a.id
                        ? 'ring-2 ring-[#5146E5] ring-offset-2 dark:ring-offset-[#090B10]'
                        : 'opacity-75 hover:opacity-100'
                    }`}
                  />
                ))}
              </div>
              <label className="flex cursor-pointer items-center gap-1.5 text-[12px] text-[#172033] dark:text-[#E5E7EB]">
                <input
                  type="checkbox"
                  checked={showPageNumbers}
                  onChange={(e) => setShowPageNumbers(e.target.checked)}
                  className="h-3.5 w-3.5 accent-[#5146E5]"
                />
                Pg #
              </label>
            </div>
          </div>
        </div>

        {/* Toolbar: Add Blocks + Quick Markdown Paste */}
        <div className="mt-4 flex flex-wrap items-center justify-between gap-2">
          <div className="flex flex-wrap gap-1.5">
            <button
              type="button"
              onClick={() => addBlock('heading')}
              className="inline-flex items-center gap-1.5 rounded-lg border border-[#E5E7EB] bg-[#F7F8FA] px-2.5 py-1.5 text-[12px] font-medium text-[#172033] transition hover:border-[#5146E5] hover:bg-[#EEF2FF] dark:border-[#23283B] dark:bg-[#090B10] dark:text-[#E5E7EB] dark:hover:border-[#6366F1] dark:hover:bg-[#1B2030]"
            >
              <Heading2 size={13} /> Heading
            </button>
            <button
              type="button"
              onClick={() => addBlock('paragraph')}
              className="inline-flex items-center gap-1.5 rounded-lg border border-[#E5E7EB] bg-[#F7F8FA] px-2.5 py-1.5 text-[12px] font-medium text-[#172033] transition hover:border-[#5146E5] hover:bg-[#EEF2FF] dark:border-[#23283B] dark:bg-[#090B10] dark:text-[#E5E7EB] dark:hover:border-[#6366F1] dark:hover:bg-[#1B2030]"
            >
              <Pilcrow size={13} /> Paragraph
            </button>
            <button
              type="button"
              onClick={() => addBlock('bullets')}
              className="inline-flex items-center gap-1.5 rounded-lg border border-[#E5E7EB] bg-[#F7F8FA] px-2.5 py-1.5 text-[12px] font-medium text-[#172033] transition hover:border-[#5146E5] hover:bg-[#EEF2FF] dark:border-[#23283B] dark:bg-[#090B10] dark:text-[#E5E7EB] dark:hover:border-[#6366F1] dark:hover:bg-[#1B2030]"
            >
              <List size={13} /> Bullets
            </button>
            <button
              type="button"
              onClick={() => addBlock('table')}
              className="inline-flex items-center gap-1.5 rounded-lg border border-[#E5E7EB] bg-[#F7F8FA] px-2.5 py-1.5 text-[12px] font-medium text-[#172033] transition hover:border-[#5146E5] hover:bg-[#EEF2FF] dark:border-[#23283B] dark:bg-[#090B10] dark:text-[#E5E7EB] dark:hover:border-[#6366F1] dark:hover:bg-[#1B2030]"
            >
              <Table2 size={13} /> Table
            </button>
            <button
              type="button"
              onClick={() => addBlock('callout')}
              className="inline-flex items-center gap-1.5 rounded-lg border border-[#E5E7EB] bg-[#F7F8FA] px-2.5 py-1.5 text-[12px] font-medium text-[#172033] transition hover:border-[#5146E5] hover:bg-[#EEF2FF] dark:border-[#23283B] dark:bg-[#090B10] dark:text-[#E5E7EB] dark:hover:border-[#6366F1] dark:hover:bg-[#1B2030]"
            >
              <MessageSquareQuote size={13} /> Callout
            </button>
            <button
              type="button"
              onClick={() => imageInputRef.current?.click()}
              className="inline-flex items-center gap-1.5 rounded-lg border border-[#E5E7EB] bg-[#F7F8FA] px-2.5 py-1.5 text-[12px] font-medium text-[#172033] transition hover:border-[#5146E5] hover:bg-[#EEF2FF] dark:border-[#23283B] dark:bg-[#090B10] dark:text-[#E5E7EB] dark:hover:border-[#6366F1] dark:hover:bg-[#1B2030]"
            >
              <ImageIcon size={13} /> Add Image
            </button>
            <button
              type="button"
              onClick={() => addBlock('divider')}
              className="inline-flex items-center gap-1.5 rounded-lg border border-[#E5E7EB] bg-[#F7F8FA] px-2.5 py-1.5 text-[12px] font-medium text-[#172033] transition hover:border-[#5146E5] hover:bg-[#EEF2FF] dark:border-[#23283B] dark:bg-[#090B10] dark:text-[#E5E7EB] dark:hover:border-[#6366F1] dark:hover:bg-[#1B2030]"
            >
              <Minus size={13} /> Divider
            </button>
          </div>

          <button
            type="button"
            onClick={() => setPasteMode((v) => !v)}
            className="inline-flex items-center gap-1.5 rounded-lg border border-[#E5E7EB] bg-white px-3 py-1.5 text-[12px] font-medium text-[#5146E5] transition hover:bg-[#EEF2FF] dark:border-[#23283B] dark:bg-[#090B10] dark:text-[#A5B4FC] dark:hover:bg-[#1B2030]"
          >
            <Sparkles size={13} />
            {pasteMode ? 'Close Importer' : 'Import Text / Markdown'}
          </button>
        </div>

        {pasteMode && (
          <div className="mt-3 rounded-xl border border-[#E5E7EB] bg-[#F7F8FA] p-3.5 dark:border-[#23283B] dark:bg-[#090B10]">
            <textarea
              rows={5}
              value={pasteText}
              onChange={(e) => setPasteText(e.target.value)}
              placeholder="# Heading&#10;Paragraph text...&#10;- Bullet point 1&#10;- Bullet point 2&#10;Col A | Col B"
              className="w-full rounded-lg border border-[#E5E7EB] bg-white p-2.5 text-[12.5px] text-[#172033] dark:border-[#23283B] dark:bg-[#131620] dark:text-white"
            />
            <div className="mt-2 flex justify-end gap-2">
              <button
                type="button"
                onClick={handleImportPaste}
                className="rounded-lg bg-[#5146E5] px-3.5 py-1.5 text-[12px] font-medium text-white transition hover:bg-[#4338CA]"
              >
                Convert to PDF Blocks
              </button>
            </div>
          </div>
        )}

        {/* Content Blocks */}
        <div className="mt-4 space-y-3">
          {blocks.map((blk, idx) => (
            <div
              key={blk.id}
              className="rounded-xl border border-[#E5E7EB] bg-[#F7F8FA] p-3.5 dark:border-[#23283B] dark:bg-[#090B10]"
            >
              <div className="mb-2 flex items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  <span className="rounded bg-[#E5E7EB]/70 px-2 py-0.5 text-[11px] font-semibold uppercase text-[#475467] dark:bg-[#23283B] dark:text-[#A1AAC0]">
                    {blk.kind}
                  </span>
                  {blk.kind === 'heading' && (
                    <button
                      type="button"
                      onClick={() =>
                        setBlocks((prev) =>
                          prev.map((b) =>
                            b.id === blk.id
                              ? { ...b, level: b.level === 1 ? 2 : 1 }
                              : b,
                          ),
                        )
                      }
                      className="rounded border border-[#E5E7EB] bg-white px-2 py-0.5 text-[11px] font-medium text-[#172033] dark:border-[#23283B] dark:bg-[#131620] dark:text-[#E5E7EB]"
                    >
                      H{blk.level ?? 2}
                    </button>
                  )}
                </div>

                <div className="flex items-center gap-1">
                  <button
                    type="button"
                    disabled={idx === 0}
                    onClick={() => moveBlock(idx, -1)}
                    aria-label="Move block up"
                    className="rounded p-1 text-[#667085] hover:bg-white hover:text-[#172033] disabled:opacity-30 dark:text-[#A1AAC0] dark:hover:bg-[#1B2030] dark:hover:text-white"
                  >
                    <ArrowUp size={13} />
                  </button>
                  <button
                    type="button"
                    disabled={idx === blocks.length - 1}
                    onClick={() => moveBlock(idx, 1)}
                    aria-label="Move block down"
                    className="rounded p-1 text-[#667085] hover:bg-white hover:text-[#172033] disabled:opacity-30 dark:text-[#A1AAC0] dark:hover:bg-[#1B2030] dark:hover:text-white"
                  >
                    <ArrowDown size={13} />
                  </button>
                  <button
                    type="button"
                    disabled={blocks.length <= 1}
                    onClick={() =>
                      setBlocks((prev) => prev.filter((b) => b.id !== blk.id))
                    }
                    aria-label="Remove block"
                    className="rounded p-1 text-rose-600 hover:bg-rose-100 disabled:opacity-30 dark:text-rose-400 dark:hover:bg-rose-950/50"
                  >
                    <Trash2 size={13} />
                  </button>
                </div>
              </div>

              {blk.kind === 'divider' ? (
                <hr className="border-[#E5E7EB] dark:border-[#23283B]" />
              ) : blk.kind === 'image' ? (
                <div className="flex flex-col gap-2 sm:flex-row sm:items-center">
                  {blk.imageDataUrl && (
                    <img
                      src={blk.imageDataUrl}
                      alt={blk.imageName || 'Embedded visual'}
                      className="h-24 w-32 rounded border border-[#E5E7EB] bg-white object-contain dark:border-[#23283B] dark:bg-[#131620]"
                    />
                  )}
                  <input
                    type="text"
                    value={blk.text}
                    onChange={(e) =>
                      setBlocks((prev) =>
                        prev.map((b) =>
                          b.id === blk.id ? { ...b, text: e.target.value } : b,
                        ),
                      )
                    }
                    placeholder="Optional figure caption..."
                    className="flex-1 rounded-lg border border-[#E5E7EB] bg-white px-3 py-2 text-[13px] text-[#172033] dark:border-[#23283B] dark:bg-[#131620] dark:text-white"
                  />
                </div>
              ) : blk.kind === 'heading' ? (
                <input
                  type="text"
                  value={blk.text}
                  onChange={(e) =>
                    setBlocks((prev) =>
                      prev.map((b) =>
                        b.id === blk.id ? { ...b, text: e.target.value } : b,
                      ),
                    )
                  }
                  placeholder="Section heading..."
                  className="w-full rounded-lg border border-[#E5E7EB] bg-white px-3 py-2 text-[14px] font-semibold text-[#172033] dark:border-[#23283B] dark:bg-[#131620] dark:text-white"
                />
              ) : (
                <textarea
                  rows={blk.kind === 'paragraph' ? 3 : 3}
                  value={blk.text}
                  onChange={(e) =>
                    setBlocks((prev) =>
                      prev.map((b) =>
                        b.id === blk.id ? { ...b, text: e.target.value } : b,
                      ),
                    )
                  }
                  placeholder={
                    blk.kind === 'bullets'
                      ? 'One bullet item per line...'
                      : blk.kind === 'table'
                        ? 'Separate columns with | (first row = header)'
                        : 'Write content here...'
                  }
                  className="w-full rounded-lg border border-[#E5E7EB] bg-white px-3 py-2 text-[13px] text-[#172033] dark:border-[#23283B] dark:bg-[#131620] dark:text-white"
                />
              )}
            </div>
          ))}
        </div>

        <div className="mt-5 flex flex-col items-stretch justify-between gap-3 border-t border-[#E5E7EB] pt-5 sm:flex-row sm:items-center dark:border-[#23283B]">
          <span className="text-[12.5px] text-[#667085] dark:text-[#A1AAC0]">
            {blocks.length} content block(s) · Generated locally with {fontTheme.toUpperCase()} typography
          </span>
          <button
            type="button"
            disabled={busy}
            onClick={handleCreatePdf}
            className="inline-flex items-center justify-center gap-2 rounded-lg bg-[#5146E5] px-5 py-2.5 text-[14px] font-medium text-white transition hover:bg-[#4338CA] disabled:opacity-45"
          >
            <FilePlus2 size={16} />
            {busy ? 'Creating PDF...' : 'Create & Download PDF'}
          </button>
        </div>

        <StatusBanner status={status} />

        {builtResult && (
          <>
            <div className="mt-4 flex flex-col gap-3 rounded-xl border border-emerald-200 bg-emerald-50/70 p-4 sm:flex-row sm:items-center sm:justify-between dark:border-emerald-900/60 dark:bg-emerald-950/30">
              <div className="flex min-w-0 items-center gap-3">
                <div className="grid h-9 w-9 shrink-0 place-items-center rounded-lg bg-emerald-600 text-white">
                  <CheckCircle2 size={18} />
                </div>
                <div className="min-w-0">
                  <div className="truncate text-[14px] font-semibold text-[#116E4F] dark:text-emerald-200">
                    {builtResult.filename}
                  </div>
                  <div className="tabular-meta text-[12px] text-[#116E4F]/85 dark:text-emerald-300/80">
                    {builtResult.pageCount} page(s) · {formatBytes(builtResult.blob.size)} · Generated locally
                  </div>
                </div>
              </div>
              <div className="flex flex-wrap gap-2">
                <button
                  type="button"
                  onClick={() =>
                    setPreviewTarget({
                      name: builtResult.filename,
                      bytes: builtResult.bytes,
                      sizeBytes: builtResult.blob.size,
                      onDownload: () =>
                        downloadBlob(builtResult.blob, builtResult.filename),
                    })
                  }
                  className="inline-flex items-center gap-1.5 rounded-lg border border-emerald-300 bg-white px-3.5 py-2 text-[12.5px] font-medium text-[#116E4F] transition hover:bg-emerald-50 dark:border-emerald-800 dark:bg-[#131620] dark:text-emerald-200 dark:hover:bg-[#1B2030]"
                >
                  <Eye size={14} /> Preview PDF
                </button>
                <button
                  type="button"
                  onClick={() => downloadBlob(builtResult.blob, builtResult.filename)}
                  className="inline-flex items-center gap-1.5 rounded-lg bg-emerald-600 px-4 py-2 text-[12.5px] font-medium text-white transition hover:bg-emerald-700"
                >
                  <Download size={14} /> Download again
                </button>
              </div>
            </div>

            <ChainWorkflowBar
              sourceLabel="Create PDF"
              buildFiles={() => [
                new File([builtResult.blob], builtResult.filename, {
                  type: 'application/pdf',
                }),
              ]}
              actions={[
                { targetToolId: 'compress', label: 'Compress PDF' },
                { targetToolId: 'watermark', label: 'Add Watermark' },
                { targetToolId: 'sign', label: 'Sign PDF' },
                { targetToolId: 'metadata', label: 'Edit Metadata' },
                { targetToolId: 'merge', label: 'Merge with PDFs' },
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
