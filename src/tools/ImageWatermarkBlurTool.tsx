import React, { useEffect, useRef, useState } from 'react';
import { Download, EyeOff, RotateCcw } from 'lucide-react';
import { DropZone } from '../components/DropZone';
import { StatusBanner, StatusState } from '../components/StatusBanner';
import { ToolHeader } from '../components/ToolHeader';
import { validateImageFile } from '../utils/fileValidation';
import {
  downloadBlob,
  formatBytes,
  sanitizeBaseName,
  sanitizeOutputFilename,
} from '../utils/format';
import { WORKSPACE_LIMITS } from '../utils/limits';
import { canvasToBlob, loadImageFromFile } from '../utils/imageUtils';
import { useStagedToolFiles } from '../utils/toolChain';

interface RedactBox {
  id: string;
  x: number;
  y: number;
  w: number;
  h: number;
  effect: 'blur' | 'pixelate' | 'blackout';
}

export const ImageWatermarkBlurTool: React.FC<{ onBack: () => void }> = ({
  onBack,
}) => {
  const [file, setFile] = useState<File | null>(null);
  const [dims, setDims] = useState<{ w: number; h: number } | null>(null);
  const [boxes, setBoxes] = useState<RedactBox[]>([]);
  const [effect, setEffect] = useState<'blur' | 'pixelate' | 'blackout'>('pixelate');
  const [wmText, setWmText] = useState('');
  const [wmOpacity, setWmOpacity] = useState(0.28);
  const [draftBox, setDraftBox] = useState<Omit<RedactBox, 'id'> | null>(null);
  const [status, setStatus] = useState<StatusState | null>(null);

  const canvasRef = useRef<HTMLCanvasElement>(null);
  const imgRef = useRef<HTMLImageElement | null>(null);
  const imgUrlRef = useRef<string | null>(null);
  const dragOriginRef = useRef<{ x: number; y: number } | null>(null);
  const draftBoxRef = useRef<Omit<RedactBox, 'id'> | null>(null);

  useEffect(() => {
    return () => {
      if (imgUrlRef.current) URL.revokeObjectURL(imgUrlRef.current);
    };
  }, []);

  const drawComposite = (
    targetBoxes: RedactBox[],
    activeDraft: Omit<RedactBox, 'id'> | null,
  ) => {
    const canvas = canvasRef.current;
    const img = imgRef.current;
    if (!canvas || !img) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    ctx.clearRect(0, 0, canvas.width, canvas.height);
    ctx.drawImage(img, 0, 0, canvas.width, canvas.height);

    const allBoxes = activeDraft
      ? [...targetBoxes, { ...activeDraft, id: 'draft' }]
      : targetBoxes;

    for (const b of allBoxes) {
      if (b.w < 2 || b.h < 2) continue;
      if (b.effect === 'blackout') {
        ctx.fillStyle = '#0f172a';
        ctx.fillRect(b.x, b.y, b.w, b.h);
      } else if (b.effect === 'blur') {
        const downScale = 10;
        const small = document.createElement('canvas');
        small.width = Math.max(2, Math.round(b.w / downScale));
        small.height = Math.max(2, Math.round(b.h / downScale));
        const sctx = small.getContext('2d');
        if (sctx) {
          sctx.imageSmoothingEnabled = true;
          sctx.imageSmoothingQuality = 'low';
          sctx.drawImage(img, b.x, b.y, b.w, b.h, 0, 0, small.width, small.height);
          ctx.save();
          ctx.imageSmoothingEnabled = true;
          ctx.imageSmoothingQuality = 'high';
          ctx.drawImage(small, 0, 0, small.width, small.height, b.x, b.y, b.w, b.h);
          ctx.restore();
        }
      } else {
        // Pixelate block mosaic
        const block = Math.max(8, Math.round(Math.min(canvas.width, canvas.height) / 48));
        const off = document.createElement('canvas');
        off.width = Math.max(1, Math.round(b.w / block));
        off.height = Math.max(1, Math.round(b.h / block));
        const octx = off.getContext('2d');
        if (octx) {
          octx.drawImage(img, b.x, b.y, b.w, b.h, 0, 0, off.width, off.height);
          ctx.save();
          ctx.imageSmoothingEnabled = false;
          ctx.drawImage(off, 0, 0, off.width, off.height, b.x, b.y, b.w, b.h);
          ctx.restore();
        }
      }
    }

    if (wmText.trim()) {
      ctx.save();
      ctx.globalAlpha = wmOpacity;
      const fontSize = Math.max(18, Math.round(canvas.width * 0.045));
      ctx.font = `700 ${fontSize}px Inter, sans-serif`;
      ctx.fillStyle = '#5146E5';
      ctx.translate(canvas.width / 2, canvas.height / 2);
      ctx.rotate(-0.45);
      ctx.textAlign = 'center';
      ctx.fillText(wmText.trim(), 0, 0);
      ctx.restore();
    }
  };

  useEffect(() => {
    drawComposite(boxes, draftBox);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [boxes, draftBox, wmText, wmOpacity, dims]);

  const resetWorkspace = () => {
    if (imgUrlRef.current) URL.revokeObjectURL(imgUrlRef.current);
    imgUrlRef.current = null;
    imgRef.current = null;
    setFile(null);
    setDims(null);
    setBoxes([]);
    setDraftBox(null);
    setStatus(null);
  };

  const handleFiles = async (list: FileList | File[]) => {
    const f = Array.from(list)[0];
    if (!f) return;
    const check = await validateImageFile(f);
    if (!check.valid) {
      setStatus({ type: 'error', message: check.reason || 'Invalid image.' });
      return;
    }
    try {
      const loaded = await loadImageFromFile(f);
      const scale = Math.min(
        1,
        WORKSPACE_LIMITS.MAX_IMAGE_DIMENSION / Math.max(1, loaded.width),
        WORKSPACE_LIMITS.MAX_IMAGE_DIMENSION / Math.max(1, loaded.height),
      );
      const safeW = Math.max(1, Math.round(loaded.width * scale));
      const safeH = Math.max(1, Math.round(loaded.height * scale));
      if (imgUrlRef.current) URL.revokeObjectURL(imgUrlRef.current);
      imgUrlRef.current = loaded.url;
      imgRef.current = loaded.img;
      setFile(f);
      setDims({ w: safeW, h: safeH });
      setBoxes([]);
      setDraftBox(null);
      setStatus(null);
      requestAnimationFrame(() => {
        const canvas = canvasRef.current;
        if (!canvas) return;
        canvas.width = safeW;
        canvas.height = safeH;
        drawComposite([], null);
      });
    } catch (err) {
      setStatus({
        type: 'error',
        message: err instanceof Error ? err.message : 'Unable to load image.',
      });
    }
  };

  useStagedToolFiles('image-watermark-blur', (incoming) => {
    void handleFiles(incoming);
  });

  const canvasCoords = (e: React.PointerEvent<HTMLCanvasElement>) => {
    const canvas = canvasRef.current;
    if (!canvas) return null;
    const rect = canvas.getBoundingClientRect();
    if (!rect.width || !rect.height) return null;
    return {
      x: Math.max(0, Math.min(canvas.width, ((e.clientX - rect.left) / rect.width) * canvas.width)),
      y: Math.max(0, Math.min(canvas.height, ((e.clientY - rect.top) / rect.height) * canvas.height)),
    };
  };

  const onPointerDown = (e: React.PointerEvent<HTMLCanvasElement>) => {
    try {
      e.currentTarget.setPointerCapture(e.pointerId);
    } catch {
      // Ignore synthetic capture failures
    }
    const pt = canvasCoords(e);
    if (!pt) return;
    dragOriginRef.current = pt;
    const box = { x: pt.x, y: pt.y, w: 0, h: 0, effect };
    draftBoxRef.current = box;
    setDraftBox(box);
  };

  const onPointerMove = (e: React.PointerEvent<HTMLCanvasElement>) => {
    const origin = dragOriginRef.current;
    if (!origin) return;
    const pt = canvasCoords(e);
    if (!pt) return;
    const box = {
      x: Math.min(origin.x, pt.x),
      y: Math.min(origin.y, pt.y),
      w: Math.abs(pt.x - origin.x),
      h: Math.abs(pt.y - origin.y),
      effect,
    };
    draftBoxRef.current = box;
    setDraftBox(box);
  };

  const onPointerUp = () => {
    const finished = draftBoxRef.current;
    if (finished && finished.w > 6 && finished.h > 6) {
      setBoxes((prev) => [
        ...prev,
        { ...finished, id: `${Date.now()}-${Math.random().toString(36).slice(2, 6)}` },
      ]);
    }
    dragOriginRef.current = null;
    draftBoxRef.current = null;
    setDraftBox(null);
  };

  const handleExport = async () => {
    const canvas = canvasRef.current;
    if (!canvas || !file) return;
    const blob = await canvasToBlob(canvas, 'image/png');
    const name = sanitizeOutputFilename(`${sanitizeBaseName(file.name)}-redacted`, 'png');
    downloadBlob(blob, name);
    setStatus({
      type: 'success',
      message: `Downloaded ${name} (${formatBytes(blob.size)}).`,
    });
  };

  return (
    <div>
      <ToolHeader
        toolId="image-watermark-blur"
        categoryLabel="Image Tools"
        breadcrumbLabel="Blur & Watermark"
        title="Image Blur, Redact & Watermark"
        description="Draw boxes over sensitive areas of screenshots or IDs to pixelate, blur, or blackout, and optionally stamp a watermark."
        onBack={onBack}
        onReset={resetWorkspace}
        hasContent={Boolean(file)}
      />

      <div className="rounded-xl border border-[#E5E7EB] bg-white p-5 sm:p-6 dark:border-[#23283B] dark:bg-[#131620]">
        <DropZone
          accept="image/png,image/jpeg,image/webp,image/bmp"
          compact={Boolean(file)}
          title="Drop an image or screenshot to redact or watermark"
          subtitle="Drag rectangles on the image below to hide sensitive text or faces"
          buttonText={file ? 'Replace image' : 'Select image'}
          onFiles={handleFiles}
        />

        {file && (
          <div className="mt-5 grid gap-5 lg:grid-cols-12">
            <div className="lg:col-span-8">
              <div className="mb-2 flex items-center justify-between text-[12px] text-[#667085] dark:text-[#A1AAC0]">
                <span>Click and drag over areas to redact ({boxes.length} region(s))</span>
                {boxes.length > 0 && (
                  <button
                    type="button"
                    onClick={() => setBoxes((prev) => prev.slice(0, -1))}
                    className="inline-flex items-center gap-1 rounded border border-[#E5E7EB] bg-[#F7F8FA] px-2 py-0.5 text-[11.5px] font-medium text-[#172033] transition hover:bg-[#F1F3F6] dark:border-[#23283B] dark:bg-[#090B10] dark:text-white dark:hover:bg-[#1B2030]"
                  >
                    <RotateCcw size={12} /> Undo last
                  </button>
                )}
              </div>
              <div className="flex max-h-[430px] items-center justify-center overflow-hidden rounded-lg border border-[#E5E7EB] bg-[#F7F8FA] p-3 dark:border-[#23283B] dark:bg-[#090B10]">
                <canvas
                  ref={canvasRef}
                  onPointerDown={onPointerDown}
                  onPointerMove={onPointerMove}
                  onPointerUp={onPointerUp}
                  onPointerCancel={onPointerUp}
                  className="max-h-[400px] max-w-full cursor-crosshair touch-none rounded border border-[#E5E7EB] bg-white dark:border-[#23283B]"
                />
              </div>
            </div>

            <div className="space-y-4 lg:col-span-4">
              <div className="rounded-lg border border-[#E5E7EB] bg-[#F7F8FA] p-4 dark:border-[#23283B] dark:bg-[#090B10]">
                <div className="text-[12px] font-semibold text-[#172033] dark:text-white">
                  Redaction brush mode
                </div>
                <div className="mt-2 grid grid-cols-3 gap-1.5">
                  {(
                    [
                      { id: 'pixelate', label: 'Pixelate' },
                      { id: 'blur', label: 'Blur' },
                      { id: 'blackout', label: 'Blackout' },
                    ] as const
                  ).map((m) => (
                    <button
                      key={m.id}
                      type="button"
                      onClick={() => setEffect(m.id)}
                      className={`rounded-lg py-1.5 text-[12px] font-medium transition ${
                        effect === m.id
                          ? 'bg-[#5146E5] text-white'
                          : 'border border-[#E5E7EB] bg-white text-[#172033] hover:bg-[#F1F3F6] dark:border-[#23283B] dark:bg-[#131620] dark:text-[#E5E7EB] dark:hover:bg-[#1B2030]'
                      }`}
                    >
                      {m.label}
                    </button>
                  ))}
                </div>
              </div>

              <div className="space-y-2.5 rounded-lg border border-[#E5E7EB] bg-[#F7F8FA] p-4 dark:border-[#23283B] dark:bg-[#090B10]">
                <label className="block text-[12px] font-semibold text-[#172033] dark:text-white">
                  Optional text watermark
                  <input
                    type="text"
                    value={wmText}
                    onChange={(e) => setWmText(e.target.value)}
                    placeholder="e.g. FOR VERIFICATION ONLY"
                    className="mt-1.5 w-full rounded-lg border border-[#E5E7EB] bg-white px-3 py-2 text-[12.5px] text-[#172033] dark:border-[#23283B] dark:bg-[#131620] dark:text-white"
                  />
                </label>
                <label className="block text-[12px] font-medium text-[#667085] dark:text-[#A1AAC0]">
                  Watermark opacity ({Math.round(wmOpacity * 100)}%)
                  <input
                    type="range"
                    min={0.1}
                    max={0.8}
                    step={0.05}
                    value={wmOpacity}
                    onChange={(e) => setWmOpacity(Number(e.target.value))}
                    className="mt-1 w-full accent-[#5146E5]"
                  />
                </label>
              </div>

              <button
                type="button"
                onClick={() => void handleExport()}
                className="inline-flex w-full items-center justify-center gap-2 rounded-lg bg-[#5146E5] px-5 py-2.5 text-[14px] font-medium text-white transition hover:bg-[#4338CA]"
              >
                <EyeOff size={16} />
                <Download size={15} />
                Download PNG
              </button>
            </div>
          </div>
        )}

        <StatusBanner status={status} />
      </div>
    </div>
  );
};
