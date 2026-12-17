import React, { useEffect, useRef, useState } from 'react';
import { Eraser, Info, PenLine } from 'lucide-react';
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
  loadPdfLibDoc,
  renderPageToDataUrl,
} from '../utils/pdfUtils';
import { useStagedToolFiles } from '../utils/toolChain';

export const SignPdfTool: React.FC<{ onBack: () => void }> = ({ onBack }) => {
  const [file, setFile] = useState<File | null>(null);
  const [bytes, setBytes] = useState<ArrayBuffer | null>(null);
  const [pageCount, setPageCount] = useState(0);
  const [activePage, setActivePage] = useState(1);
  const [pageImage, setPageImage] = useState<string>('');

  const [sigMode, setSigMode] = useState<'draw' | 'type'>('draw');
  const [typedName, setTypedName] = useState('A. Sharma');
  const [inkColor, setInkColor] = useState('#1d4ed8');
  const [sigDataUrl, setSigDataUrl] = useState<string>('');

  const [posX, setPosX] = useState(0.68);
  const [posY, setPosY] = useState(0.8);
  const [sigWidthPct, setSigWidthPct] = useState(22);
  const [applyAllPages, setApplyAllPages] = useState(false);

  const [busy, setBusy] = useState(false);
  const [status, setStatus] = useState<StatusState | null>(null);

  const padRef = useRef<HTMLCanvasElement>(null);
  const drawingRef = useRef(false);

  const resetWorkspace = () => {
    setFile(null);
    setBytes(null);
    setPageCount(0);
    setActivePage(1);
    setPageImage('');
    setStatus(null);
  };

  const renderPreview = async (buf: ArrayBuffer, pageNum: number) => {
    let proxy: Awaited<ReturnType<typeof getPdfJsDoc>> | null = null;
    try {
      proxy = await getPdfJsDoc(buf);
      const url = await renderPageToDataUrl(proxy, pageNum, 1.25, 'image/png', 0.92);
      setPageImage(url);
    } finally {
      if (proxy) await proxy.destroy().catch(() => {});
    }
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
      const count = doc.getPageCount();
      setFile(f);
      setBytes(buf);
      setPageCount(count);
      setActivePage(1);
      await renderPreview(buf, 1);
      setStatus({
        type: 'success',
        message: 'Create your visual signature, then click on the page preview to position it.',
      });
    } catch (err) {
      resetWorkspace();
      setStatus({ type: 'error', message: friendlyPdfError(err) });
    }
  };

  useStagedToolFiles('sign', (incoming) => {
    void loadFile(incoming);
  });

  useEffect(() => {
    if (sigMode !== 'type') return;
    const canvas = document.createElement('canvas');
    canvas.width = 640;
    canvas.height = 200;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    ctx.clearRect(0, 0, canvas.width, canvas.height);
    ctx.fillStyle = inkColor;
    ctx.font = 'italic 600 64px "Georgia", "Times New Roman", cursive, serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(typedName || 'Signature', 320, 105);
    setSigDataUrl(canvas.toDataURL('image/png'));
  }, [sigMode, typedName, inkColor]);

  const startDraw = (e: React.PointerEvent<HTMLCanvasElement>) => {
    const canvas = padRef.current;
    if (!canvas) return;
    const rect = canvas.getBoundingClientRect();
    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    drawingRef.current = true;
    ctx.strokeStyle = inkColor;
    ctx.lineWidth = 3.2;
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    ctx.beginPath();
    ctx.moveTo(
      ((e.clientX - rect.left) / rect.width) * canvas.width,
      ((e.clientY - rect.top) / rect.height) * canvas.height,
    );
  };

  const moveDraw = (e: React.PointerEvent<HTMLCanvasElement>) => {
    if (!drawingRef.current) return;
    const canvas = padRef.current;
    if (!canvas) return;
    const rect = canvas.getBoundingClientRect();
    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    ctx.lineTo(
      ((e.clientX - rect.left) / rect.width) * canvas.width,
      ((e.clientY - rect.top) / rect.height) * canvas.height,
    );
    ctx.stroke();
  };

  const endDraw = () => {
    if (!drawingRef.current) return;
    drawingRef.current = false;
    const canvas = padRef.current;
    if (canvas) {
      setSigDataUrl(canvas.toDataURL('image/png'));
    }
  };

  const clearPad = () => {
    const canvas = padRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    ctx?.clearRect(0, 0, canvas.width, canvas.height);
    setSigDataUrl('');
  };

  const handlePageChange = async (nextPage: number) => {
    if (!bytes || nextPage < 1 || nextPage > pageCount) return;
    setActivePage(nextPage);
    try {
      await renderPreview(bytes, nextPage);
    } catch (err) {
      setStatus({ type: 'error', message: friendlyPdfError(err) });
    }
  };

  const handleSignExport = async () => {
    if (!bytes || !file || !sigDataUrl) {
      setStatus({
        type: 'error',
        message: 'Draw or type a signature before exporting.',
      });
      return;
    }
    setBusy(true);
    setStatus({ type: 'info', message: 'Embedding visual signature into PDF...' });
    try {
      const doc = await loadPdfLibDoc(bytes);
      const base64Part = sigDataUrl.split(',')[1];
      if (!base64Part) throw new Error('Signature image data is invalid.');
      const bin = atob(base64Part);
      const pngBytes = new Uint8Array(bin.length);
      for (let i = 0; i < bin.length; i++) pngBytes[i] = bin.charCodeAt(i);
      const embedded = await doc.embedPng(pngBytes);
      const pages = doc.getPages();
      const targets = applyAllPages ? pages : [pages[activePage - 1]];

      const aspect = embedded.height / embedded.width;
      for (const page of targets) {
        const { width, height } = page.getSize();
        const drawW = (sigWidthPct / 100) * width;
        const drawH = drawW * aspect;
        const x = Math.max(0, Math.min(width - drawW, posX * width - drawW / 2));
        const pdfYFromTop = posY * height;
        const y = Math.max(
          0,
          Math.min(height - drawH, height - pdfYFromTop - drawH / 2),
        );
        page.drawImage(embedded, { x, y, width: drawW, height: drawH });
      }

      const outBytes = await doc.save();
      const outName = sanitizeOutputFilename(
        `${sanitizeBaseName(file.name)}-signed`,
        'pdf',
      );
      const blob = new Blob([new Uint8Array(outBytes)], { type: 'application/pdf' });
      downloadBlob(blob, outName);
      setStatus({
        type: 'success',
        message: `Downloaded ${outName} (${formatBytes(blob.size)}).`,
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
        toolId="sign"
        categoryLabel="PDF Tools"
        breadcrumbLabel="Sign PDF"
        title="Sign PDF (Visual Signature)"
        description="Draw or type a visual signature image, position it onto any page, and export a flattened signed PDF."
        onBack={onBack}
        onReset={resetWorkspace}
        hasContent={Boolean(file)}
      />

      <div className="mb-4 flex items-start gap-2.5 rounded-lg border border-[#E5E7EB] bg-white px-4 py-3 text-[13px] text-[#667085] dark:border-[#23283B] dark:bg-[#131620] dark:text-[#A1AAC0]">
        <Info size={16} className="mt-0.5 shrink-0 text-[#5146E5] dark:text-[#818CF8]" />
        <span>
          <strong className="font-semibold text-[#172033] dark:text-white">
            Visual signature notice:
          </strong>{' '}
          This tool places a drawn or typed signature image onto PDF pages. It
          does not apply a cryptographic PKI or certificate-based digital
          signature.
        </span>
      </div>

      <div className="rounded-xl border border-[#E5E7EB] bg-white p-5 sm:p-6 dark:border-[#23283B] dark:bg-[#131620]">
        <DropZone
          accept="application/pdf,.pdf"
          compact={Boolean(file)}
          title={file ? file.name : 'Drop your PDF here'}
          subtitle={
            file
              ? `${pageCount} pages · ${formatBytes(file.size)}`
              : 'or browse files · PDF only · Signature stays inside your browser'
          }
          buttonText={file ? 'Replace PDF' : 'Browse PDF file'}
          onFiles={loadFile}
        />

        {file && (
          <div className="mt-6 grid gap-5 lg:grid-cols-12">
            <div className="space-y-4 lg:col-span-5">
              <div className="rounded-lg border border-[#E5E7EB] bg-[#F7F8FA] p-4 dark:border-[#23283B] dark:bg-[#090B10]">
                <div className="mb-3 flex items-center justify-between">
                  <span className="text-[13px] font-semibold text-[#172033] dark:text-white">
                    1. Create signature
                  </span>
                  <div className="flex rounded-lg border border-[#E5E7EB] bg-white p-0.5 text-[12px] dark:border-[#23283B] dark:bg-[#131620]">
                    <button
                      type="button"
                      onClick={() => setSigMode('draw')}
                      className={`rounded-md px-2.5 py-1 font-medium ${
                        sigMode === 'draw'
                          ? 'bg-[#5146E5] text-white'
                          : 'text-[#667085] dark:text-[#A1AAC0]'
                      }`}
                    >
                      Draw
                    </button>
                    <button
                      type="button"
                      onClick={() => setSigMode('type')}
                      className={`rounded-md px-2.5 py-1 font-medium ${
                        sigMode === 'type'
                          ? 'bg-[#5146E5] text-white'
                          : 'text-[#667085] dark:text-[#A1AAC0]'
                      }`}
                    >
                      Type
                    </button>
                  </div>
                </div>

                {sigMode === 'draw' ? (
                  <div>
                    <canvas
                      ref={padRef}
                      width={520}
                      height={180}
                      onPointerDown={startDraw}
                      onPointerMove={moveDraw}
                      onPointerUp={endDraw}
                      onPointerLeave={endDraw}
                      className="w-full touch-none rounded-lg border border-[#D1D5DB] bg-white cursor-crosshair dark:border-[#334155]"
                    />
                    <div className="mt-2 flex items-center justify-between">
                      <button
                        type="button"
                        onClick={clearPad}
                        className="inline-flex items-center gap-1 text-[12px] font-medium text-[#667085] hover:text-[#172033] dark:text-[#A1AAC0] dark:hover:text-white"
                      >
                        <Eraser size={13} /> Clear pad
                      </button>
                      <span className="text-[12px] text-[#667085] dark:text-[#A1AAC0]">
                        Draw with mouse or touch
                      </span>
                    </div>
                  </div>
                ) : (
                  <div className="space-y-2.5">
                    <input
                      type="text"
                      value={typedName}
                      onChange={(e) => setTypedName(e.target.value)}
                      placeholder="Type signature text..."
                      className="w-full rounded-lg border border-[#E5E7EB] bg-white px-3 py-2 text-[13px] text-[#172033] dark:border-[#23283B] dark:bg-[#131620] dark:text-white"
                    />
                    {sigDataUrl && (
                      <div className="rounded-lg border border-[#E5E7EB] bg-white p-2 text-center dark:border-[#23283B]">
                        <img
                          src={sigDataUrl}
                          alt="Typed signature preview"
                          className="mx-auto h-20 object-contain"
                        />
                      </div>
                    )}
                  </div>
                )}

                <div className="mt-3 flex items-center justify-between gap-3">
                  <span className="text-[12px] font-medium text-[#667085] dark:text-[#A1AAC0]">
                    Ink color
                  </span>
                  <div className="flex gap-1.5">
                    {['#1d4ed8', '#111827', '#be123c', '#15966A'].map((c) => (
                      <button
                        key={c}
                        type="button"
                        aria-label={`Select ink color ${c}`}
                        onClick={() => setInkColor(c)}
                        className={`h-6 w-6 rounded-full border-2 ${
                          inkColor === c
                            ? 'border-[#5146E5] ring-2 ring-[#5146E5]/30'
                            : 'border-[#E5E7EB]'
                        }`}
                        style={{ backgroundColor: c }}
                      />
                    ))}
                  </div>
                </div>
              </div>

              <div className="space-y-3 rounded-lg border border-[#E5E7EB] bg-[#F7F8FA] p-4 dark:border-[#23283B] dark:bg-[#090B10]">
                <span className="block text-[13px] font-semibold text-[#172033] dark:text-white">
                  2. Size &amp; placement
                </span>
                <label className="tabular-meta block text-[12px] text-[#667085] dark:text-[#A1AAC0]">
                  Signature width ({sigWidthPct}% of page)
                  <input
                    type="range"
                    min={10}
                    max={45}
                    value={sigWidthPct}
                    onChange={(e) => setSigWidthPct(Number(e.target.value))}
                    className="mt-1.5 w-full accent-[#5146E5]"
                  />
                </label>

                <label className="flex cursor-pointer items-center gap-2 text-[13px] text-[#172033] dark:text-[#E5E7EB]">
                  <input
                    type="checkbox"
                    checked={applyAllPages}
                    onChange={(e) => setApplyAllPages(e.target.checked)}
                    className="h-4 w-4 accent-[#5146E5]"
                  />
                  Apply to all {pageCount} pages
                </label>

                <button
                  type="button"
                  disabled={busy || !sigDataUrl}
                  onClick={handleSignExport}
                  className="mt-2 inline-flex w-full items-center justify-center gap-2 rounded-lg bg-[#5146E5] px-5 py-2.5 text-[14px] font-medium text-white transition hover:bg-[#4338CA] disabled:cursor-not-allowed disabled:opacity-45"
                >
                  <PenLine size={16} />
                  {busy ? 'Applying signature...' : 'Apply & Download PDF'}
                </button>
              </div>
            </div>

            <div className="lg:col-span-7">
              <div className="mb-2.5 flex items-center justify-between text-[13px] text-[#667085] dark:text-[#A1AAC0]">
                <span>Click anywhere on the page to position signature</span>
                <div className="tabular-meta flex items-center gap-1.5">
                  <button
                    type="button"
                    disabled={activePage <= 1}
                    onClick={() => handlePageChange(activePage - 1)}
                    className="rounded-lg border border-[#E5E7EB] bg-white px-2.5 py-1 text-[#172033] disabled:opacity-35 dark:border-[#23283B] dark:bg-[#090B10] dark:text-white"
                  >
                    Prev
                  </button>
                  <span>
                    Page {activePage} / {pageCount}
                  </span>
                  <button
                    type="button"
                    disabled={activePage >= pageCount}
                    onClick={() => handlePageChange(activePage + 1)}
                    className="rounded-lg border border-[#E5E7EB] bg-white px-2.5 py-1 text-[#172033] disabled:opacity-35 dark:border-[#23283B] dark:bg-[#090B10] dark:text-white"
                  >
                    Next
                  </button>
                </div>
              </div>

              <div
                onClick={(e) => {
                  const rect = e.currentTarget.getBoundingClientRect();
                  setPosX((e.clientX - rect.left) / rect.width);
                  setPosY((e.clientY - rect.top) / rect.height);
                }}
                className="relative cursor-crosshair overflow-hidden rounded-lg border border-[#E5E7EB] bg-white shadow-sm dark:border-[#23283B]"
              >
                {pageImage && (
                  <img
                    src={pageImage}
                    alt={`Page ${activePage}`}
                    className="block w-full select-none"
                    draggable={false}
                  />
                )}
                {sigDataUrl && (
                  <img
                    src={sigDataUrl}
                    alt="Placed signature"
                    draggable={false}
                    style={{
                      left: `${posX * 100}%`,
                      top: `${posY * 100}%`,
                      width: `${sigWidthPct}%`,
                      transform: 'translate(-50%, -50%)',
                    }}
                    className="pointer-events-none absolute rounded border border-dashed border-[#5146E5] bg-[#5146E5]/5 p-0.5"
                  />
                )}
              </div>
            </div>
          </div>
        )}

        <StatusBanner status={status} />
      </div>
    </div>
  );
};
