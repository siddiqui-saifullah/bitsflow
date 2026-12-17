import React, { useMemo, useState } from 'react';
import { PDFDocument, PageSizes, StandardFonts, rgb } from 'pdf-lib';
import { Download, Eye, Plus, Receipt, Trash2 } from 'lucide-react';
import { PdfPreviewModal, PdfPreviewTarget } from '../components/PdfPreviewModal';
import { StatusBanner, StatusState } from '../components/StatusBanner';
import { ToolHeader } from '../components/ToolHeader';
import {
  downloadBlob,
  formatBytes,
  sanitizeOutputFilename,
} from '../utils/format';
import { toPdfWinAnsiSafe } from '../utils/pdfUtils';
import { computeInvoiceTotals, InvoiceLineItem } from '../utils/phase3Utils';

const CURRENCIES = [
  { code: 'INR', symbol: 'INR ' },
  { code: 'USD', symbol: '$' },
  { code: 'EUR', symbol: 'EUR ' },
];

export const InvoiceGeneratorTool: React.FC<{ onBack: () => void }> = ({
  onBack,
}) => {
  const [invoiceNumber, setInvoiceNumber] = useState('INV-2026-001');
  const [issueDate, setIssueDate] = useState(() =>
    new Date().toISOString().slice(0, 10),
  );
  const [dueDate, setDueDate] = useState(() =>
    new Date(Date.now() + 14 * 86_400_000).toISOString().slice(0, 10),
  );
  const [currencyCode, setCurrencyCode] = useState('INR');
  const [fromName, setFromName] = useState('Grawity Studio');
  const [fromDetails, setFromDetails] = useState('hello@grawity.in\nGSTIN: 29ABCDE1234F1Z5');
  const [toName, setToName] = useState('Acme Client Pvt. Ltd.');
  const [toDetails, setToDetails] = useState('accounts@acme.example\nBengaluru, India');
  const [taxPct, setTaxPct] = useState(18);
  const [discountPct, setDiscountPct] = useState(0);
  const [notes, setNotes] = useState('Thank you for your business. Payment due within 14 days.');

  const [items, setItems] = useState<InvoiceLineItem[]>([
    { id: '1', description: 'UI/UX Design & Frontend Sprint', qty: 1, rate: 25000 },
    { id: '2', description: 'API Integration & QA', qty: 2, rate: 7500 },
  ]);

  const [busy, setBusy] = useState(false);
  const [status, setStatus] = useState<StatusState | null>(null);
  const [generatedPdf, setGeneratedPdf] = useState<{
    blob: Blob;
    bytes: ArrayBuffer;
    filename: string;
  } | null>(null);
  const [previewTarget, setPreviewTarget] = useState<PdfPreviewTarget | null>(
    null,
  );

  const totals = useMemo(
    () => computeInvoiceTotals(items, taxPct, discountPct),
    [items, taxPct, discountPct],
  );

  const sym = CURRENCIES.find((c) => c.code === currencyCode)?.symbol ?? 'INR ';
  const fmtMoney = (n: number) => `${sym}${n.toFixed(2)}`;

  const addItem = () => {
    setItems((prev) => [
      ...prev,
      {
        id: String(Date.now() + Math.random()),
        description: 'Service / Item',
        qty: 1,
        rate: 1000,
      },
    ]);
  };

  const buildPdf = async (): Promise<{
    blob: Blob;
    bytes: ArrayBuffer;
    filename: string;
  }> => {
    const doc = await PDFDocument.create();
    doc.setCreator('BitsFlow by Grawity');
    const page = doc.addPage(PageSizes.A4);
    const { width, height } = page.getSize();
    const bold = await doc.embedFont(StandardFonts.HelveticaBold);
    const reg = await doc.embedFont(StandardFonts.Helvetica);

    const ink = rgb(0.09, 0.12, 0.2);
    const muted = rgb(0.4, 0.44, 0.52);
    const accent = rgb(0.32, 0.27, 0.9);
    const lineCol = rgb(0.88, 0.9, 0.93);

    let y = height - 52;
    page.drawText('INVOICE', { x: 48, y, size: 22, font: bold, color: accent });
    page.drawText(toPdfWinAnsiSafe(`# ${invoiceNumber || 'INV-001'}`), {
      x: width - 190,
      y: y + 4,
      size: 11,
      font: bold,
      color: ink,
    });
    page.drawText(toPdfWinAnsiSafe(`Issued: ${issueDate}   Due: ${dueDate}`), {
      x: width - 215,
      y: y - 14,
      size: 9.5,
      font: reg,
      color: muted,
    });

    y -= 42;
    page.drawText('FROM', { x: 48, y, size: 8.5, font: bold, color: muted });
    page.drawText('BILL TO', { x: 310, y, size: 8.5, font: bold, color: muted });
    y -= 14;
    page.drawText(toPdfWinAnsiSafe(fromName || '-').slice(0, 44), {
      x: 48,
      y,
      size: 11.5,
      font: bold,
      color: ink,
    });
    page.drawText(toPdfWinAnsiSafe(toName || '-').slice(0, 44), {
      x: 310,
      y,
      size: 11.5,
      font: bold,
      color: ink,
    });

    const fromLines = fromDetails.split(/\r?\n/).slice(0, 4);
    const toLines = toDetails.split(/\r?\n/).slice(0, 4);
    const blockLines = Math.max(fromLines.length, toLines.length);
    for (let i = 0; i < blockLines; i++) {
      y -= 13;
      if (fromLines[i]) {
        page.drawText(toPdfWinAnsiSafe(fromLines[i]).slice(0, 48), {
          x: 48,
          y,
          size: 9.5,
          font: reg,
          color: muted,
        });
      }
      if (toLines[i]) {
        page.drawText(toPdfWinAnsiSafe(toLines[i]).slice(0, 48), {
          x: 310,
          y,
          size: 9.5,
          font: reg,
          color: muted,
        });
      }
    }

    y -= 28;
    page.drawRectangle({
      x: 48,
      y: y - 6,
      width: width - 96,
      height: 22,
      color: rgb(0.96, 0.97, 0.98),
    });
    page.drawText('Description', { x: 56, y: y + 1, size: 9.5, font: bold, color: ink });
    page.drawText('Qty', { x: 335, y: y + 1, size: 9.5, font: bold, color: ink });
    page.drawText('Rate', { x: 390, y: y + 1, size: 9.5, font: bold, color: ink });
    page.drawText('Amount', { x: 475, y: y + 1, size: 9.5, font: bold, color: ink });

    y -= 24;
    for (const item of items.slice(0, 18)) {
      const amount = Math.max(0, item.qty) * Math.max(0, item.rate);
      page.drawText(toPdfWinAnsiSafe(item.description || 'Item').slice(0, 46), {
        x: 56,
        y,
        size: 9.5,
        font: reg,
        color: ink,
      });
      page.drawText(String(item.qty), { x: 335, y, size: 9.5, font: reg, color: ink });
      page.drawText(toPdfWinAnsiSafe(fmtMoney(item.rate)), { x: 390, y, size: 9.5, font: reg, color: ink });
      page.drawText(toPdfWinAnsiSafe(fmtMoney(amount)), { x: 475, y, size: 9.5, font: bold, color: ink });
      page.drawLine({
        start: { x: 48, y: y - 7 },
        end: { x: width - 48, y: y - 7 },
        thickness: 0.6,
        color: lineCol,
      });
      y -= 22;
      if (y < 140) break;
    }

    y -= 12;
    const summaryRows: [string, string, boolean?][] = [
      ['Subtotal', fmtMoney(totals.subtotal)],
      ...(totals.discount > 0
        ? [[`Discount (${discountPct}%)`, `-${fmtMoney(totals.discount)}`] as [string, string]]
        : []),
      [`Tax (${taxPct}%)`, fmtMoney(totals.taxAmount)],
      ['Total Due', fmtMoney(totals.grandTotal), true],
    ];
    for (const [label, val, isTotal] of summaryRows) {
      page.drawText(toPdfWinAnsiSafe(label), {
        x: 355,
        y,
        size: isTotal ? 11.5 : 9.5,
        font: isTotal ? bold : reg,
        color: isTotal ? accent : muted,
      });
      page.drawText(toPdfWinAnsiSafe(val), {
        x: 470,
        y,
        size: isTotal ? 11.5 : 9.5,
        font: bold,
        color: isTotal ? accent : ink,
      });
      y -= isTotal ? 22 : 16;
    }

    if (notes.trim()) {
      y -= 10;
      page.drawText('Notes:', { x: 48, y, size: 9.5, font: bold, color: ink });
      y -= 14;
      for (const line of notes.split(/\r?\n/).slice(0, 4)) {
        page.drawText(toPdfWinAnsiSafe(line).slice(0, 90), {
          x: 48,
          y,
          size: 9,
          font: reg,
          color: muted,
        });
        y -= 12;
      }
    }

    const bytes = await doc.save();
    const buffer = new Uint8Array(bytes).buffer;
    const filename = sanitizeOutputFilename(invoiceNumber || 'invoice', 'pdf', 'invoice');
    const blob = new Blob([buffer], { type: 'application/pdf' });
    return { blob, bytes: buffer, filename };
  };

  const handleGenerate = async (previewOnly = false) => {
    if (busy || !items.length) return;
    setBusy(true);
    try {
      const res = await buildPdf();
      setGeneratedPdf(res);
      if (previewOnly) {
        setPreviewTarget({
          name: res.filename,
          bytes: res.bytes,
          sizeBytes: res.blob.size,
          onDownload: () => downloadBlob(res.blob, res.filename),
        });
      } else {
        downloadBlob(res.blob, res.filename);
        setStatus({
          type: 'success',
          message: `Downloaded ${res.filename} (${formatBytes(res.blob.size)}).`,
        });
      }
    } catch (err) {
      setStatus({
        type: 'error',
        message: err instanceof Error ? err.message : 'Failed to build invoice PDF.',
      });
    } finally {
      setBusy(false);
    }
  };

  return (
    <div>
      <ToolHeader
        toolId="invoice-generator"
        categoryLabel="Productivity"
        breadcrumbLabel="Invoice PDF"
        title="PDF Invoice Generator"
        description="Build clean GST-ready invoices in your browser, preview the generated PDF, and download locally with zero cloud storage."
        onBack={onBack}
      />

      <div className="rounded-xl border border-[#E5E7EB] bg-white p-5 sm:p-6 dark:border-[#253045] dark:bg-[#111827]">
        <div className="grid gap-4 sm:grid-cols-4">
          <label className="text-[12px] font-semibold text-[#172033] dark:text-white">
            Invoice #
            <input
              type="text"
              value={invoiceNumber}
              onChange={(e) => setInvoiceNumber(e.target.value)}
              className="mt-1 w-full rounded-lg border border-[#E5E7EB] bg-[#F7F8FA] px-3 py-2 text-[13px] dark:border-[#253045] dark:bg-[#0B1120] dark:text-white"
            />
          </label>
          <label className="text-[12px] font-semibold text-[#172033] dark:text-white">
            Issue Date
            <input
              type="date"
              value={issueDate}
              onChange={(e) => setIssueDate(e.target.value)}
              className="mt-1 w-full rounded-lg border border-[#E5E7EB] bg-[#F7F8FA] px-3 py-2 text-[13px] dark:border-[#253045] dark:bg-[#0B1120] dark:text-white"
            />
          </label>
          <label className="text-[12px] font-semibold text-[#172033] dark:text-white">
            Due Date
            <input
              type="date"
              value={dueDate}
              onChange={(e) => setDueDate(e.target.value)}
              className="mt-1 w-full rounded-lg border border-[#E5E7EB] bg-[#F7F8FA] px-3 py-2 text-[13px] dark:border-[#253045] dark:bg-[#0B1120] dark:text-white"
            />
          </label>
          <label className="text-[12px] font-semibold text-[#172033] dark:text-white">
            Currency
            <select
              value={currencyCode}
              onChange={(e) => setCurrencyCode(e.target.value)}
              className="mt-1 w-full rounded-lg border border-[#E5E7EB] bg-[#F7F8FA] px-3 py-2 text-[13px] dark:border-[#253045] dark:bg-[#0B1120] dark:text-white"
            >
              {CURRENCIES.map((c) => (
                <option key={c.code} value={c.code}>
                  {c.code}
                </option>
              ))}
            </select>
          </label>
        </div>

        <div className="mt-4 grid gap-4 sm:grid-cols-2">
          <div className="rounded-lg border border-[#E5E7EB] bg-[#F7F8FA] p-3.5 dark:border-[#253045] dark:bg-[#0B1120]">
            <span className="text-[11px] font-semibold uppercase tracking-wider text-[#667085] dark:text-[#9CA3AF]">
              From (Seller)
            </span>
            <input
              type="text"
              value={fromName}
              onChange={(e) => setFromName(e.target.value)}
              placeholder="Business / Freelancer name"
              className="mt-1.5 w-full rounded-lg border border-[#E5E7EB] bg-white px-3 py-1.5 text-[13px] font-medium dark:border-[#253045] dark:bg-[#111827] dark:text-white"
            />
            <textarea
              rows={2}
              value={fromDetails}
              onChange={(e) => setFromDetails(e.target.value)}
              placeholder="Email, Address, GSTIN..."
              className="mt-2 w-full rounded-lg border border-[#E5E7EB] bg-white p-2 text-[12px] dark:border-[#253045] dark:bg-[#111827] dark:text-[#E5E7EB]"
            />
          </div>

          <div className="rounded-lg border border-[#E5E7EB] bg-[#F7F8FA] p-3.5 dark:border-[#253045] dark:bg-[#0B1120]">
            <span className="text-[11px] font-semibold uppercase tracking-wider text-[#667085] dark:text-[#9CA3AF]">
              Bill To (Client)
            </span>
            <input
              type="text"
              value={toName}
              onChange={(e) => setToName(e.target.value)}
              placeholder="Client name"
              className="mt-1.5 w-full rounded-lg border border-[#E5E7EB] bg-white px-3 py-1.5 text-[13px] font-medium dark:border-[#253045] dark:bg-[#111827] dark:text-white"
            />
            <textarea
              rows={2}
              value={toDetails}
              onChange={(e) => setToDetails(e.target.value)}
              placeholder="Client email, address..."
              className="mt-2 w-full rounded-lg border border-[#E5E7EB] bg-white p-2 text-[12px] dark:border-[#253045] dark:bg-[#111827] dark:text-[#E5E7EB]"
            />
          </div>
        </div>

        {/* Line items */}
        <div className="mt-5">
          <div className="mb-2 flex items-center justify-between">
            <span className="text-[13px] font-semibold text-[#172033] dark:text-white">
              Line Items
            </span>
            <button
              type="button"
              onClick={addItem}
              className="inline-flex items-center gap-1 rounded-lg border border-[#E5E7EB] bg-[#F7F8FA] px-2.5 py-1 text-[12px] font-medium text-[#172033] transition hover:bg-[#F1F3F6] dark:border-[#253045] dark:bg-[#0B1120] dark:text-white dark:hover:bg-[#1A2234]"
            >
              <Plus size={13} /> Add row
            </button>
          </div>
          <div className="space-y-2">
            {items.map((it) => (
              <div
                key={it.id}
                className="grid grid-cols-12 items-center gap-2 rounded-lg border border-[#E5E7EB] bg-[#F7F8FA] p-2.5 dark:border-[#253045] dark:bg-[#0B1120]"
              >
                <input
                  type="text"
                  value={it.description}
                  onChange={(e) =>
                    setItems((prev) =>
                      prev.map((x) =>
                        x.id === it.id ? { ...x, description: e.target.value } : x,
                      ),
                    )
                  }
                  placeholder="Description"
                  className="col-span-12 rounded border border-[#E5E7EB] bg-white px-2.5 py-1.5 text-[12.5px] sm:col-span-6 dark:border-[#253045] dark:bg-[#111827] dark:text-white"
                />
                <input
                  type="number"
                  min={0}
                  value={it.qty}
                  onChange={(e) =>
                    setItems((prev) =>
                      prev.map((x) =>
                        x.id === it.id ? { ...x, qty: Number(e.target.value) } : x,
                      ),
                    )
                  }
                  aria-label="Quantity"
                  className="tabular-meta col-span-4 rounded border border-[#E5E7EB] bg-white px-2.5 py-1.5 text-[12.5px] sm:col-span-2 dark:border-[#253045] dark:bg-[#111827] dark:text-white"
                />
                <input
                  type="number"
                  min={0}
                  value={it.rate}
                  onChange={(e) =>
                    setItems((prev) =>
                      prev.map((x) =>
                        x.id === it.id ? { ...x, rate: Number(e.target.value) } : x,
                      ),
                    )
                  }
                  aria-label="Rate"
                  className="tabular-meta col-span-6 rounded border border-[#E5E7EB] bg-white px-2.5 py-1.5 text-[12.5px] sm:col-span-3 dark:border-[#253045] dark:bg-[#111827] dark:text-white"
                />
                <button
                  type="button"
                  disabled={items.length <= 1}
                  onClick={() =>
                    setItems((prev) => prev.filter((x) => x.id !== it.id))
                  }
                  aria-label="Remove item"
                  className="col-span-2 grid h-8 place-items-center rounded border border-rose-200 bg-rose-50 text-rose-700 transition hover:bg-rose-100 disabled:opacity-35 sm:col-span-1 dark:border-rose-900/50 dark:bg-rose-950/30 dark:text-rose-300 dark:hover:bg-rose-950/60"
                >
                  <Trash2 size={13} />
                </button>
              </div>
            ))}
          </div>
        </div>

        <div className="mt-5 grid gap-4 sm:grid-cols-2">
          <div className="space-y-2.5">
            <div className="grid grid-cols-2 gap-2.5">
              <label className="text-[12px] font-semibold text-[#172033] dark:text-white">
                Tax / GST (%)
                <input
                  type="number"
                  min={0}
                  max={100}
                  value={taxPct}
                  onChange={(e) => setTaxPct(Number(e.target.value))}
                  className="tabular-meta mt-1 w-full rounded-lg border border-[#E5E7EB] bg-[#F7F8FA] px-3 py-1.5 text-[13px] dark:border-[#253045] dark:bg-[#0B1120] dark:text-white"
                />
              </label>
              <label className="text-[12px] font-semibold text-[#172033] dark:text-white">
                Discount (%)
                <input
                  type="number"
                  min={0}
                  max={100}
                  value={discountPct}
                  onChange={(e) => setDiscountPct(Number(e.target.value))}
                  className="tabular-meta mt-1 w-full rounded-lg border border-[#E5E7EB] bg-[#F7F8FA] px-3 py-1.5 text-[13px] dark:border-[#253045] dark:bg-[#0B1120] dark:text-white"
                />
              </label>
            </div>
            <textarea
              rows={2}
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              placeholder="Payment terms / notes..."
              className="w-full rounded-lg border border-[#E5E7EB] bg-[#F7F8FA] p-2.5 text-[12px] dark:border-[#253045] dark:bg-[#0B1120] dark:text-white"
            />
          </div>

          <div className="rounded-lg border border-[#E5E7EB] bg-[#F7F8FA] p-4 dark:border-[#253045] dark:bg-[#0B1120]">
            <div className="tabular-meta space-y-1.5 text-[13px]">
              <div className="flex justify-between text-[#667085] dark:text-[#9CA3AF]">
                <span>Subtotal</span>
                <span>{fmtMoney(totals.subtotal)}</span>
              </div>
              {totals.discount > 0 && (
                <div className="flex justify-between text-[#667085] dark:text-[#9CA3AF]">
                  <span>Discount ({discountPct}%)</span>
                  <span>−{fmtMoney(totals.discount)}</span>
                </div>
              )}
              <div className="flex justify-between text-[#667085] dark:text-[#9CA3AF]">
                <span>Tax ({taxPct}%)</span>
                <span>{fmtMoney(totals.taxAmount)}</span>
              </div>
              <div className="flex justify-between border-t border-[#E5E7EB] pt-2 text-[16px] font-bold text-[#5146E5] dark:border-[#253045] dark:text-[#818CF8]">
                <span>Total Due</span>
                <span>{fmtMoney(totals.grandTotal)}</span>
              </div>
            </div>
          </div>
        </div>

        <div className="mt-6 flex flex-wrap items-center justify-between gap-3 border-t border-[#E5E7EB] pt-5 dark:border-[#253045]">
          <div className="inline-flex items-center gap-1.5 text-[12.5px] text-[#667085] dark:text-[#9CA3AF]">
            <Receipt size={14} /> Generated locally as an A4 PDF
          </div>
          <div className="flex flex-wrap gap-2">
            <button
              type="button"
              disabled={busy}
              onClick={() => void handleGenerate(true)}
              className="inline-flex items-center gap-1.5 rounded-lg border border-[#E5E7EB] bg-white px-4 py-2.5 text-[13px] font-medium text-[#172033] transition hover:bg-[#F7F8FA] dark:border-[#253045] dark:bg-[#0B1120] dark:text-white dark:hover:bg-[#1A2234]"
            >
              <Eye size={15} /> Preview PDF
            </button>
            <button
              type="button"
              disabled={busy}
              onClick={() => void handleGenerate(false)}
              className="inline-flex items-center gap-1.5 rounded-lg bg-[#5146E5] px-5 py-2.5 text-[14px] font-medium text-white transition hover:bg-[#4338CA] disabled:opacity-45"
            >
              <Download size={15} /> {busy ? 'Generating...' : 'Download Invoice PDF'}
            </button>
          </div>
        </div>

        {generatedPdf && !status && (
          <div className="mt-3 text-[12px] text-[#15966A] dark:text-emerald-300">
            Ready: {generatedPdf.filename}
          </div>
        )}
        <StatusBanner status={status} />
      </div>

      <PdfPreviewModal
        target={previewTarget}
        onClose={() => setPreviewTarget(null)}
      />
    </div>
  );
};
