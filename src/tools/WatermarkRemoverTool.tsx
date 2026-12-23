import React, { useEffect, useRef, useState } from 'react';
import {
  Brush,
  Cloud,
  Cpu,
  Download,
  Eraser,
  Info,
  Loader2,
  RotateCcw,
  Sparkles,
  Square,
  Undo2,
} from 'lucide-react';
import { ChainWorkflowBar } from '../components/ChainWorkflowBar';
import { DropZone } from '../components/DropZone';
import { SplitCompareView } from '../components/SplitCompareView';
import { StatusBanner, StatusState } from '../components/StatusBanner';
import { ToolHeader } from '../components/ToolHeader';
import {
  fetchCloudAiCapabilities,
  isCloudAiConfigured,
  removeWatermarkViaCloud,
} from '../utils/aiBackendClient';
import { validateImageFile } from '../utils/fileValidation';
import {
  downloadBlob,
  formatBytes,
  sanitizeBaseName,
  sanitizeOutputFilename,
} from '../utils/format';
import { inpaintRgbaLocal } from '../utils/inpaintUtils';
import { useStagedToolFiles } from '../utils/toolChain';

type MaskToolMode = 'brush' | 'box';

interface MaskStroke {
  kind: 'brush' | 'box';
  points?: { nx: number; ny: number }[];
  radiusNorm?: number;
  box?: { nx: number; ny: number; nw: number; nh: number };
}

interface LoadedWatermarkImage {
  file: File;
  url: string;
  width: number;
  height: number;
}

export const WatermarkRemoverTool: React.FC<{ onBack: () => void }> = ({ onBack }) => {
  const [source, setSource] = useState<LoadedWatermarkImage | null>(null);
  const [maskMode, setMaskMode] = useState<MaskToolMode>('brush');
  const [brushPx, setBrushPx] = useState(26);
  const [strokes, setStrokes] = useState<MaskStroke[]>([]);
  const [draftBox, setDraftBox] = useState<{
    nx: number;
    ny: number;
    nw: number;
    nh: number;
  } | null>(null);

  const cloudConfigured = isCloudAiConfigured();
  const [engineMode, setEngineMode] = useState<'cloud' | 'local'>('local');
  const [cloudOnline, setCloudOnline] = useState<boolean | null>(null);
  const [processing, setProcessing] = useState(false);

  const [result, setResult] = useState<{ blob: Blob; url: string } | null>(null);
  const [outputName, setOutputName] = useState('');
  const [status, setStatus] = useState<StatusState | null>(null);

  const maskCanvasRef = useRef<HTMLCanvasElement | null>(null);
  const dragRef = useRef<
    | { mode: 'brush'; points: { nx: number; ny: number }[] }
    | { mode: 'box'; startNx: number; startNy: number }
    | null
  >(null);
  const urlsRef = useRef<string[]>([]);

  const trackUrl = (u: string) => {
    urlsRef.current.push(u);
    return u;
  };
  const revokeAllUrls = () => {
    for (const u of urlsRef.current) URL.revokeObjectURL(u);
    urlsRef.current = [];
  };

  useEffect(() => {
    if (!cloudConfigured) {
      setCloudOnline(false);
      setEngineMode('local');
      return;
    }
    const ctrl = new AbortController();
    fetchCloudAiCapabilities(ctrl.signal).then((caps) => {
      const ok = Boolean(caps?.ok && caps.features?.watermarkRemoval?.enabled);
      setCloudOnline(ok);
      if (ok) {
        setEngineMode('cloud');
      }
    });
    return () => ctrl.abort();
  }, [cloudConfigured]);

  useEffect(() => {
    return () => {
      revokeAllUrls();
    };
  }, []);

  // Re-draw interactive translucent red mask canvas cleanly whenever strokes change
  useEffect(() => {
    const canvas = maskCanvasRef.current;
    if (!canvas || !source) return;
    canvas.width = source.width;
    canvas.height = source.height;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    ctx.clearRect(0, 0, canvas.width, canvas.height);

    ctx.fillStyle = 'rgba(239, 68, 68, 0.52)';
    ctx.strokeStyle = 'rgba(239, 68, 68, 0.52)';
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';

    for (const s of strokes) {
      if (s.kind === 'box' && s.box) {
        ctx.fillRect(
          s.box.nx * canvas.width,
          s.box.ny * canvas.height,
          s.box.nw * canvas.width,
          s.box.nh * canvas.height,
        );
      } else if (s.kind === 'brush' && s.points && s.points.length > 0) {
        const lw = Math.max(4, (s.radiusNorm || 0.03) * canvas.width);
        ctx.lineWidth = lw;
        ctx.beginPath();
        s.points.forEach((pt, idx) => {
          const px = pt.nx * canvas.width;
          const py = pt.ny * canvas.height;
          if (idx === 0) ctx.moveTo(px, py);
          else ctx.lineTo(px, py);
        });
        if (s.points.length === 1) {
          ctx.arc(
            s.points[0].nx * canvas.width,
            s.points[0].ny * canvas.height,
            lw / 2,
            0,
            Math.PI * 2,
          );
          ctx.fill();
        } else {
          ctx.stroke();
        }
      }
    }
  }, [strokes, source]);

  const loadImageFile = async (file: File) => {
    const check = await validateImageFile(file);
    if (!check.valid) {
      setStatus({ type: 'error', message: check.reason || 'Invalid image file.' });
      return;
    }

    const url = trackUrl(URL.createObjectURL(file));
    const img = new Image();
    img.onload = () => {
      setSource({
        file,
        url,
        width: img.naturalWidth,
        height: img.naturalHeight,
      });
      setStrokes([]);
      setResult(null);
      setOutputName(sanitizeBaseName(file.name) + '-cleaned');
      setStatus({
        type: 'info',
        message: 'Paint over the watermark, date stamp, or object using the Brush or Box tool, then click Remove Watermark.',
      });
    };
    img.src = url;
  };

  useStagedToolFiles('watermark-remover', (staged) => {
    if (staged[0]) void loadImageFile(staged[0]);
  });

  const getNormPos = (clientX: number, clientY: number) => {
    const el = maskCanvasRef.current;
    if (!el) return { nx: 0, ny: 0 };
    const rect = el.getBoundingClientRect();
    return {
      nx: Math.max(0, Math.min(1, (clientX - rect.left) / Math.max(1, rect.width))),
      ny: Math.max(0, Math.min(1, (clientY - rect.top) / Math.max(1, rect.height))),
    };
  };

  const handlePointerDown = (e: React.PointerEvent<HTMLCanvasElement>) => {
    if (!source) return;
    try {
      e.currentTarget.setPointerCapture(e.pointerId);
    } catch {
      // ignore
    }
    const { nx, ny } = getNormPos(e.clientX, e.clientY);
    if (maskMode === 'box') {
      dragRef.current = { mode: 'box', startNx: nx, startNy: ny };
      setDraftBox({ nx, ny, nw: 0.005, nh: 0.005 });
    } else {
      const rect = e.currentTarget.getBoundingClientRect();
      const radiusNorm = brushPx / Math.max(100, rect.width);
      const stroke: MaskStroke = { kind: 'brush', points: [{ nx, ny }], radiusNorm };
      dragRef.current = { mode: 'brush', points: stroke.points! };
      setStrokes((prev) => [...prev, stroke]);
    }
  };

  const handlePointerMove = (e: React.PointerEvent<HTMLCanvasElement>) => {
    const d = dragRef.current;
    if (!d) return;
    const { nx, ny } = getNormPos(e.clientX, e.clientY);
    if (d.mode === 'box') {
      setDraftBox({
        nx: Math.min(d.startNx, nx),
        ny: Math.min(d.startNy, ny),
        nw: Math.abs(nx - d.startNx),
        nh: Math.abs(ny - d.startNy),
      });
    } else {
      d.points.push({ nx, ny });
      setStrokes((prev) => {
        if (prev.length === 0) return prev;
        const next = [...prev];
        next[next.length - 1] = { ...next[next.length - 1], points: [...d.points] };
        return next;
      });
    }
  };

  const handlePointerUp = () => {
    const d = dragRef.current;
    dragRef.current = null;
    if (!d) return;
    if (d.mode === 'box') {
      if (draftBox && draftBox.nw > 0.006 && draftBox.nh > 0.006) {
        setStrokes((prev) => [...prev, { kind: 'box', box: draftBox }]);
      }
      setDraftBox(null);
    }
  };

  const buildBinaryMaskBlobAndBuffer = async (w: number, h: number) => {
    const binCanvas = document.createElement('canvas');
    binCanvas.width = w;
    binCanvas.height = h;
    const ctx = binCanvas.getContext('2d');
    if (!ctx) throw new Error('Canvas unavailable.');

    ctx.fillStyle = '#000000';
    ctx.fillRect(0, 0, w, h);

    ctx.fillStyle = '#FFFFFF';
    ctx.strokeStyle = '#FFFFFF';
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';

    for (const s of strokes) {
      if (s.kind === 'box' && s.box) {
        ctx.fillRect(s.box.nx * w, s.box.ny * h, s.box.nw * w, s.box.nh * h);
      } else if (s.kind === 'brush' && s.points && s.points.length > 0) {
        const lw = Math.max(4, (s.radiusNorm || 0.03) * w);
        ctx.lineWidth = lw;
        ctx.beginPath();
        s.points.forEach((pt, idx) => {
          const px = pt.nx * w;
          const py = pt.ny * h;
          if (idx === 0) ctx.moveTo(px, py);
          else ctx.lineTo(px, py);
        });
        if (s.points.length === 1) {
          ctx.arc(s.points[0].nx * w, s.points[0].ny * h, lw / 2, 0, Math.PI * 2);
          ctx.fill();
        } else {
          ctx.stroke();
        }
      }
    }

    const maskImg = ctx.getImageData(0, 0, w, h).data;
    const binary = new Uint8Array(w * h);
    for (let i = 0; i < w * h; i++) {
      binary[i] = maskImg[i * 4];
    }

    const blob = await new Promise<Blob>((resolve, reject) => {
      binCanvas.toBlob((b) => (b ? resolve(b) : reject(new Error('Mask encoding failed.'))), 'image/png');
    });

    return { blob, binary, binCanvas };
  };

  const handleRunInpaint = async () => {
    if (!source || strokes.length === 0) {
      setStatus({ type: 'warning', message: 'Paint or draw a box over the watermark region first.' });
      return;
    }

    setProcessing(true);
    setStatus({
      type: 'info',
      message: 'Cleaning painted area...',
    });

    try {
      const { blob: maskBlob, binary } = await buildBinaryMaskBlobAndBuffer(
        source.width,
        source.height,
      );

      let outBlob: Blob | null = null;

      if (engineMode === 'cloud') {
        try {
          const cloudRes = await removeWatermarkViaCloud(source.file, maskBlob);
          outBlob = cloudRes.blob;
          setCloudOnline(true);
        } catch {
          // Automatically fall back to browser cleanup
        }
      }

      if (!outBlob) {
        // Local fast diffusion on browser canvas (clamped to max 1400px for responsive tab execution)
        const scale = Math.min(1, 1400 / Math.max(source.width, source.height));
        const lw = Math.max(1, Math.round(source.width * scale));
        const lh = Math.max(1, Math.round(source.height * scale));
        const workCanvas = document.createElement('canvas');
        workCanvas.width = lw;
        workCanvas.height = lh;
        const wCtx = workCanvas.getContext('2d');
        if (!wCtx) throw new Error('Canvas unavailable.');

        const imgEl = await new Promise<HTMLImageElement>((resolve, reject) => {
          const el = new Image();
          el.onload = () => resolve(el);
          el.onerror = reject;
          el.src = source.url;
        });
        wCtx.drawImage(imgEl, 0, 0, lw, lh);

        const localMask =
          lw === source.width && lh === source.height
            ? binary
            : (await buildBinaryMaskBlobAndBuffer(lw, lh)).binary;

        const srcData = wCtx.getImageData(0, 0, lw, lh);
        const cleanedRgba = inpaintRgbaLocal(srcData.data, localMask, lw, lh);
        wCtx.putImageData(new ImageData(new Uint8ClampedArray(cleanedRgba), lw, lh), 0, 0);

        outBlob = await new Promise<Blob>((resolve, reject) => {
          workCanvas.toBlob(
            (b) => (b ? resolve(b) : reject(new Error('Export encoding failed.'))),
            'image/png',
          );
        });
      }

      const outUrl = trackUrl(URL.createObjectURL(outBlob));
      setResult({ blob: outBlob, url: outUrl });
      setStatus({
        type: 'success',
        message:
          'Cleaned watermark/object cleanly. Compare before/after below or click Retouch Again to refine further.',
      });
    } catch (err) {
      setStatus({
        type: 'error',
        message: err instanceof Error ? err.message : 'Unable to process image.',
      });
    } finally {
      setProcessing(false);
    }
  };

  const handleUseResultAsSource = () => {
    if (!result || !source) return;
    const nextFile = new File(
      [result.blob],
      sanitizeOutputFilename(outputName || 'cleaned', '.png'),
      { type: 'image/png' },
    );
    setSource({ ...source, file: nextFile, url: result.url });
    setResult(null);
    setStrokes([]);
    setStatus({
      type: 'info',
      message: 'Loaded cleaned image onto canvas for another cleanup pass.',
    });
  };

  const handleDownload = (asJpg: boolean) => {
    if (!result) return;
    if (!asJpg) {
      const filename = sanitizeOutputFilename(outputName || 'cleaned', '.png');
      downloadBlob(result.blob, filename);
      return;
    }

    const img = new Image();
    img.onload = () => {
      const c = document.createElement('canvas');
      c.width = img.naturalWidth;
      c.height = img.naturalHeight;
      const ctx = c.getContext('2d');
      if (!ctx) return;
      ctx.fillStyle = '#FFFFFF';
      ctx.fillRect(0, 0, c.width, c.height);
      ctx.drawImage(img, 0, 0);
      c.toBlob(
        (jpg) => {
          if (jpg) downloadBlob(jpg, sanitizeOutputFilename(outputName || 'cleaned', '.jpg'));
        },
        'image/jpeg',
        0.94,
      );
    };
    img.src = result.url;
  };

  const resetAll = () => {
    revokeAllUrls();
    setSource(null);
    setResult(null);
    setStrokes([]);
    setStatus(null);
  };

  return (
    <div className="space-y-6">
      <ToolHeader
        toolId="watermark-remover"
        categoryLabel="Image Tools"
        breadcrumbLabel="Watermark Remover"
        title="AI Watermark & Object Remover"
        description="Erase text watermarks, camera timestamps, logos, or unwanted objects smoothly with instant browser fallback."
        onBack={onBack}
        onReset={resetAll}
        hasContent={Boolean(source)}
        processingBadge={engineMode === 'cloud' && cloudOnline ? 'cloud' : 'local'}
      />

      {/* Hybrid Cloud AI / On-Device Mode Switch */}
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-[#C7D2FE] bg-[#EEF2FF]/70 px-4 py-3 text-[12px] text-[#3730A3] dark:border-[#312E81] dark:bg-[#1E1B4B]/40 dark:text-[#C7D2FE]">
        <div className="flex min-w-[240px] flex-1 items-start gap-2.5">
          <Info size={15} className="mt-0.5 shrink-0" />
          <span>
            {engineMode === 'cloud' ? (
              <>
                <strong>Cloud AI Mode:</strong> Reconstructs painted areas automatically without saving your photos.
              </>
            ) : (
              <>
                <strong>On-Device Mode:</strong> Removes painted watermarks locally right inside your browser.
              </>
            )}
          </span>
        </div>

        <div className="flex items-center gap-1.5">
          <button
            type="button"
            disabled={!cloudConfigured}
            title={
              cloudConfigured
                ? 'Run with Cloud AI'
                : 'Cloud AI server processing — coming soon'
            }
            onClick={() => {
              if (cloudConfigured) setEngineMode('cloud');
            }}
            className={`inline-flex items-center gap-1.5 rounded-lg border px-2.5 py-1 text-[11.5px] font-medium transition ${
              !cloudConfigured
                ? 'cursor-not-allowed border-[#E5E7EB] bg-[#F7F8FA] text-[#667085] opacity-85 dark:border-[#23283B] dark:bg-[#0D1017] dark:text-[#94A3B8]'
                : engineMode === 'cloud'
                  ? 'border-[#5146E5] bg-[#5146E5] text-white'
                  : 'border-[#C7D2FE] bg-white text-[#3730A3] hover:bg-[#EEF2FF] dark:border-[#312E81] dark:bg-[#131620] dark:text-[#C7D2FE] dark:hover:bg-[#1E1B4B]'
            }`}
          >
            <Cloud size={13} />
            <span>Cloud AI</span>
            {!cloudConfigured && (
              <span className="rounded bg-amber-100 px-1.5 py-0.5 text-[9.5px] font-semibold uppercase tracking-wide text-amber-800 dark:bg-amber-950/60 dark:text-amber-300">
                Coming Soon
              </span>
            )}
          </button>
          <button
            type="button"
            onClick={() => setEngineMode('local')}
            className={`inline-flex items-center gap-1.5 rounded-lg border px-2.5 py-1 text-[11.5px] font-medium transition ${
              engineMode === 'local'
                ? 'border-[#5146E5] bg-[#5146E5] text-white'
                : 'border-[#C7D2FE] bg-white text-[#3730A3] hover:bg-[#EEF2FF] dark:border-[#312E81] dark:bg-[#131620] dark:text-[#C7D2FE] dark:hover:bg-[#1E1B4B]'
            }`}
          >
            <Cpu size={13} /> On-Device
          </button>
        </div>
      </div>

      {!source ? (
        <DropZone
          accept="image/png,image/jpeg,image/webp"
          title="Drop a photo with a watermark, date stamp, or stray object"
          subtitle="Paint with Brush or draw a Box mask · Cloud AI with private browser fallback"
          buttonText="Choose image"
          onFiles={(files) => {
            if (files[0]) void loadImageFile(files[0]);
          }}
        />
      ) : (
        <div className="space-y-4">
          {/* Toolbar */}
          <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-[#E5E7EB] bg-white p-3 dark:border-[#23283B] dark:bg-[#131620]">
            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={() => setMaskMode('brush')}
                className={`inline-flex items-center gap-1.5 rounded-lg border px-3 py-1.5 text-[12px] font-medium transition ${
                  maskMode === 'brush'
                    ? 'border-[#5146E5] bg-[#5146E5] text-white'
                    : 'border-[#E5E7EB] bg-[#F7F8FA] text-[#172033] hover:bg-[#EEF2FF] dark:border-[#23283B] dark:bg-[#0D1017] dark:text-[#E2E8F0] dark:hover:bg-[#1B2030]'
                }`}
              >
                <Brush size={14} /> Brush Mask
              </button>
              <button
                type="button"
                onClick={() => setMaskMode('box')}
                className={`inline-flex items-center gap-1.5 rounded-lg border px-3 py-1.5 text-[12px] font-medium transition ${
                  maskMode === 'box'
                    ? 'border-[#5146E5] bg-[#5146E5] text-white'
                    : 'border-[#E5E7EB] bg-[#F7F8FA] text-[#172033] hover:bg-[#EEF2FF] dark:border-[#23283B] dark:bg-[#0D1017] dark:text-[#E2E8F0] dark:hover:bg-[#1B2030]'
                }`}
              >
                <Square size={14} /> Box Region
              </button>

              {maskMode === 'brush' && (
                <div className="flex items-center gap-2 pl-2 text-[12px]">
                  <span className="text-[#667085] dark:text-[#A1AAC0]">Brush:</span>
                  <input
                    type="range"
                    min={6}
                    max={64}
                    value={brushPx}
                    onChange={(e) => setBrushPx(Number(e.target.value))}
                    className="w-24 accent-[#5146E5]"
                  />
                  <span className="font-mono text-[#172033] dark:text-white">{brushPx}px</span>
                </div>
              )}
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                disabled={strokes.length === 0}
                onClick={() => setStrokes((prev) => prev.slice(0, -1))}
                className="inline-flex items-center gap-1 rounded-lg border border-[#E5E7EB] px-2.5 py-1.5 text-[12px] font-medium text-[#172033] hover:bg-[#F7F8FA] disabled:opacity-40 dark:border-[#23283B] dark:text-[#E2E8F0] dark:hover:bg-[#1B2030]"
              >
                <Undo2 size={14} /> Undo Mask
              </button>
              <button
                type="button"
                disabled={strokes.length === 0}
                onClick={() => setStrokes([])}
                className="inline-flex items-center gap-1 rounded-lg border border-[#E5E7EB] px-2.5 py-1.5 text-[12px] font-medium text-[#667085] hover:bg-[#F7F8FA] disabled:opacity-40 dark:border-[#23283B] dark:text-[#A1AAC0] dark:hover:bg-[#1B2030]"
              >
                <Eraser size={14} /> Clear
              </button>
              <button
                type="button"
                disabled={processing || strokes.length === 0}
                onClick={() => void handleRunInpaint()}
                className="inline-flex items-center gap-1.5 rounded-lg bg-[#5146E5] px-4 py-1.5 text-[13px] font-medium text-white hover:bg-[#4338CA] disabled:opacity-50 dark:bg-[#6366F1] dark:hover:bg-[#4F46E5]"
              >
                {processing ? (
                  <Loader2 size={15} className="animate-spin" />
                ) : (
                  <Sparkles size={15} />
                )}
                {processing ? 'Removing...' : 'Remove Watermark'}
              </button>
            </div>
          </div>

          {/* Paint Mask Canvas */}
          <div className="flex justify-center overflow-auto rounded-xl border border-[#E5E7EB] bg-[#F1F5F9] p-4 dark:border-[#23283B] dark:bg-[#080A0F]">
            <div className="relative inline-block max-w-full">
              <img
                src={source.url}
                alt="Target photo for watermark cleanup"
                draggable={false}
                className="block max-h-[460px] w-auto select-none rounded shadow-sm"
              />
              <canvas
                ref={maskCanvasRef}
                onPointerDown={handlePointerDown}
                onPointerMove={handlePointerMove}
                onPointerUp={handlePointerUp}
                className="absolute inset-0 h-full w-full cursor-crosshair touch-none rounded"
              />
              {draftBox && (
                <div
                  style={{
                    left: `${draftBox.nx * 100}%`,
                    top: `${draftBox.ny * 100}%`,
                    width: `${draftBox.nw * 100}%`,
                    height: `${draftBox.nh * 100}%`,
                  }}
                  className="pointer-events-none absolute border-2 border-dashed border-rose-500 bg-rose-500/35"
                />
              )}
            </div>
          </div>

          {/* Result Comparison */}
          {result && (
            <div className="rounded-xl border border-[#E5E7EB] bg-white p-4 dark:border-[#23283B] dark:bg-[#131620]">
              <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
                <div className="text-[13px] font-semibold text-[#172033] dark:text-white">
                  Before / After Watermark Removal ({formatBytes(result.blob.size)})
                </div>
                <button
                  type="button"
                  onClick={handleUseResultAsSource}
                  className="inline-flex items-center gap-1.5 rounded-lg border border-[#E5E7EB] bg-[#F7F8FA] px-3 py-1.5 text-[12px] font-medium text-[#172033] hover:bg-[#EEF2FF] dark:border-[#23283B] dark:bg-[#0D1017] dark:text-[#E2E8F0] dark:hover:bg-[#1B2030]"
                >
                  <RotateCcw size={13} /> Retouch Again
                </button>
              </div>

              <SplitCompareView
                leftSrc={source.url}
                leftAlt="Original image"
                leftLabel="Original"
                rightSrc={result.url}
                rightAlt="Cleaned result"
                rightLabel="Cleaned"
                maxHeightClass="max-h-96"
              />

              <div className="mt-4 flex flex-wrap items-center justify-between gap-3 border-t border-[#E5E7EB] pt-3 dark:border-[#23283B]">
                <div className="flex min-w-[200px] flex-1 items-center gap-2">
                  <label className="text-[12px] font-medium text-[#667085] dark:text-[#A1AAC0]">
                    Filename
                  </label>
                  <input
                    type="text"
                    value={outputName}
                    onChange={(e) => setOutputName(e.target.value)}
                    className="w-full max-w-xs rounded-lg border border-[#E5E7EB] bg-[#F7F8FA] px-3 py-1.5 text-[13px] text-[#172033] dark:border-[#23283B] dark:bg-[#0D1017] dark:text-white"
                  />
                </div>

                <div className="flex flex-wrap gap-2">
                  <button
                    type="button"
                    onClick={() => handleDownload(true)}
                    className="inline-flex items-center gap-1.5 rounded-lg border border-[#E5E7EB] bg-white px-3.5 py-2 text-[13px] font-medium text-[#172033] hover:bg-[#F7F8FA] dark:border-[#23283B] dark:bg-[#0D1017] dark:text-[#E2E8F0] dark:hover:bg-[#1B2030]"
                  >
                    <Download size={15} /> Save JPG
                  </button>
                  <button
                    type="button"
                    onClick={() => handleDownload(false)}
                    className="inline-flex items-center gap-1.5 rounded-lg bg-[#5146E5] px-4 py-2 text-[13px] font-medium text-white hover:bg-[#4338CA] dark:bg-[#6366F1] dark:hover:bg-[#4F46E5]"
                  >
                    <Download size={15} /> Download PNG
                  </button>
                </div>
              </div>
            </div>
          )}
        </div>
      )}

      <StatusBanner status={status} />

      {result && (
        <ChainWorkflowBar
          sourceLabel="AI Watermark Remover"
          buildFiles={() => [
            new File([result.blob], sanitizeOutputFilename(outputName || 'cleaned', '.png'), {
              type: 'image/png',
            }),
          ]}
          actions={[
            { targetToolId: 'bg-remover', label: 'Remove Background' },
            { targetToolId: 'exact-kb-image', label: 'Compress under KB Limit' },
            { targetToolId: 'img-to-pdf', label: 'Convert to PDF' },
          ]}
        />
      )}
    </div>
  );
};
