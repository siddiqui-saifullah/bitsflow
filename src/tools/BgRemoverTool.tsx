import React, { useEffect, useRef, useState } from 'react';
import JSZip from 'jszip';
import {
  Archive,
  Brush,
  Cloud,
  Cpu,
  Crop,
  Download,
  Eraser,
  ImagePlus,
  Info,
  Loader2,
  RotateCcw,
  Sparkles,
} from 'lucide-react';
import { ChainWorkflowBar } from '../components/ChainWorkflowBar';
import { DropZone } from '../components/DropZone';
import { SplitCompareView } from '../components/SplitCompareView';
import { StatusBanner, StatusState } from '../components/StatusBanner';
import { ToolHeader } from '../components/ToolHeader';
import {
  fetchCloudAiCapabilities,
  isCloudAiConfigured,
  removeBackgroundViaCloud,
} from '../utils/aiBackendClient';
import { computeAlphaBoundingBox, removeUniformBackdropRgba } from '../utils/bgRemoverUtils';
import { validateImageFile } from '../utils/fileValidation';
import {
  downloadBlob,
  formatBytes,
  sanitizeBaseName,
  sanitizeOutputFilename,
} from '../utils/format';
import { useStagedToolFiles } from '../utils/toolChain';

type SegmentationModelTier = 'isnet_fp16' | 'isnet' | 'isnet_quint8';
type BackdropMode = 'transparent' | 'white' | 'solid' | 'studio' | 'photo';
type BrushMode = 'none' | 'erase' | 'restore';

interface BgQueueItem {
  id: string;
  file: File;
  sourceUrl: string;
  width: number;
  height: number;
  cutoutBaseUrl: string | null;
  refinedUrl: string | null;
  composedBlob: Blob | null;
  composedUrl: string | null;
}

const SOLID_PRESETS = ['#FFFFFF', '#F1F5F9', '#0F172A', '#5146E5', '#DBEAFE', '#FCE7F3'];
const STUDIO_GRADIENTS: { id: string; label: string; from: string; to: string }[] = [
  { id: 'slate', label: 'Soft Studio', from: '#E2E8F0', to: '#F8FAFC' },
  { id: 'sky', label: 'Passport Blue', from: '#DBEAFE', to: '#EFF6FF' },
  { id: 'indigo', label: 'Vibrant Indigo', from: '#4F46E5', to: '#0EA5E9' },
  { id: 'sunset', label: 'Warm Studio', from: '#FDE68A', to: '#FCA5A5' },
];

export const BgRemoverTool: React.FC<{ onBack: () => void }> = ({ onBack }) => {
  const [items, setItems] = useState<BgQueueItem[]>([]);
  const [activeId, setActiveId] = useState<string | null>(null);

  const [modelTier, setModelTier] = useState<SegmentationModelTier>('isnet_quint8');
  const [cutoutType, setCutoutType] = useState<'ai-subject' | 'smart-color'>('ai-subject');
  const [colorTolerance, setColorTolerance] = useState(28);
  const [eraseEnclosedHoles, setEraseEnclosedHoles] = useState(true);
  const cloudConfigured = isCloudAiConfigured();
  const [engineMode, setEngineMode] = useState<'cloud' | 'local'>('local');
  const [cloudOnline, setCloudOnline] = useState<boolean | null>(null);
  const [backdrop, setBackdrop] = useState<BackdropMode>('transparent');
  const [solidColor, setSolidColor] = useState('#FFFFFF');
  const [gradientId, setGradientId] = useState('slate');
  const [customPhotoUrl, setCustomPhotoUrl] = useState<string | null>(null);

  const [autoCropSubject, setAutoCropSubject] = useState(false);
  const [dropShadow, setDropShadow] = useState(false);
  const [featherPx, setFeatherPx] = useState(0);

  // Brush Edge Refiner state
  const [brushMode, setBrushMode] = useState<BrushMode>('none');
  const [brushSizePx, setBrushSizePx] = useState(24);
  const [brushBusy, setBrushBusy] = useState(false);

  const [processing, setProcessing] = useState(false);
  const [stageLabel, setStageLabel] = useState('');
  const [progressPct, setProgressPct] = useState(0);
  const [outputName, setOutputName] = useState('');
  const [status, setStatus] = useState<StatusState | null>(null);

  const urlsRef = useRef<string[]>([]);
  const refineCanvasRef = useRef<HTMLCanvasElement | null>(null);
  const refineSrcCanvasRef = useRef<HTMLCanvasElement | null>(null);
  const drawingBrushRef = useRef(false);
  const customPhotoInputRef = useRef<HTMLInputElement | null>(null);

  const trackUrl = (url: string) => {
    urlsRef.current.push(url);
    return url;
  };
  const revokeAllUrls = () => {
    for (const u of urlsRef.current) {
      URL.revokeObjectURL(u);
    }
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
      const ok = Boolean(caps?.ok && caps.features?.backgroundRemoval?.enabled);
      setCloudOnline(ok);
      if (ok) setEngineMode('cloud');
    });
    return () => ctrl.abort();
  }, [cloudConfigured]);

  useEffect(() => {
    return () => {
      revokeAllUrls();
    };
  }, []);

  const activeItem = items.find((i) => i.id === activeId) || items[0] || null;

  const loadImageFiles = async (fileList: FileList | File[]) => {
    const arr = Array.from(fileList).slice(0, 15);
    const loaded: BgQueueItem[] = [];

    for (const file of arr) {
      const check = await validateImageFile(file);
      if (!check.valid) {
        setStatus({ type: 'error', message: check.reason || 'Unsupported image file.' });
        continue;
      }
      const url = trackUrl(URL.createObjectURL(file));
      const dims = await new Promise<{ w: number; h: number } | null>((resolve) => {
        const img = new Image();
        img.onload = () => resolve({ w: img.naturalWidth, h: img.naturalHeight });
        img.onerror = () => resolve(null);
        img.src = url;
      });
      if (!dims) continue;

      loaded.push({
        id: `bg-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
        file,
        sourceUrl: url,
        width: dims.w,
        height: dims.h,
        cutoutBaseUrl: null,
        refinedUrl: null,
        composedBlob: null,
        composedUrl: null,
      });
    }

    if (loaded.length === 0) return;
    setItems((prev) => [...prev, ...loaded].slice(0, 15));
    setActiveId(loaded[0].id);
    setOutputName(sanitizeBaseName(loaded[0].file.name) + '-cutout');
    setBrushMode('none');
    setStatus({
      type: 'info',
      message: `Loaded ${loaded.length} image${loaded.length === 1 ? '' : 's'}. Click Remove Background to segment locally.`,
    });
  };

  useStagedToolFiles('bg-remover', (staged) => {
    if (staged.length > 0) void loadImageFiles(staged);
  });

  // Compose final preview whenever post-processing options or refined cutouts update
  useEffect(() => {
    if (items.length === 0) return;
    let cancelled = false;

    const renderCompositeForItem = async (item: BgQueueItem): Promise<{ blob: Blob; url: string } | null> => {
      const cutoutUrl = item.refinedUrl || item.cutoutBaseUrl;
      if (!cutoutUrl) return null;

      return new Promise((resolve) => {
        const fg = new Image();
        fg.onload = () => {
          const rawW = fg.naturalWidth || item.width;
          const rawH = fg.naturalHeight || item.height;

          // Step 1: Apply optional feather filter onto a temp foreground canvas
          const fgCanvas = document.createElement('canvas');
          fgCanvas.width = rawW;
          fgCanvas.height = rawH;
          const fgCtx = fgCanvas.getContext('2d');
          if (!fgCtx) {
            resolve(null);
            return;
          }
          if (featherPx > 0) {
            fgCtx.filter = `blur(${featherPx * 0.45}px)`;
          }
          fgCtx.drawImage(fg, 0, 0, rawW, rawH);
          fgCtx.filter = 'none';

          // Step 2: Optional Auto-Crop tight to subject bounds
          let bounds = { x: 0, y: 0, width: rawW, height: rawH };
          if (autoCropSubject) {
            try {
              const data = fgCtx.getImageData(0, 0, rawW, rawH);
              bounds = computeAlphaBoundingBox(data.data, rawW, rawH, 16, 12);
            } catch {
              // ignore
            }
          }

          const outCanvas = document.createElement('canvas');
          outCanvas.width = bounds.width;
          outCanvas.height = bounds.height;
          const ctx = outCanvas.getContext('2d');
          if (!ctx) {
            resolve(null);
            return;
          }

          const finishDraw = () => {
            if (dropShadow && backdrop !== 'transparent') {
              ctx.save();
              ctx.shadowColor = 'rgba(15, 23, 42, 0.28)';
              ctx.shadowBlur = Math.max(8, Math.round(Math.min(bounds.width, bounds.height) * 0.03));
              ctx.shadowOffsetY = Math.max(4, Math.round(bounds.height * 0.015));
              ctx.drawImage(
                fgCanvas,
                bounds.x,
                bounds.y,
                bounds.width,
                bounds.height,
                0,
                0,
                bounds.width,
                bounds.height,
              );
              ctx.restore();
            } else {
              ctx.drawImage(
                fgCanvas,
                bounds.x,
                bounds.y,
                bounds.width,
                bounds.height,
                0,
                0,
                bounds.width,
                bounds.height,
              );
            }

            outCanvas.toBlob((blob) => {
              if (!blob) {
                resolve(null);
                return;
              }
              resolve({ blob, url: trackUrl(URL.createObjectURL(blob)) });
            }, 'image/png');
          };

          if (backdrop === 'white') {
            ctx.fillStyle = '#FFFFFF';
            ctx.fillRect(0, 0, outCanvas.width, outCanvas.height);
            finishDraw();
          } else if (backdrop === 'solid') {
            ctx.fillStyle = solidColor;
            ctx.fillRect(0, 0, outCanvas.width, outCanvas.height);
            finishDraw();
          } else if (backdrop === 'studio') {
            const gradDef =
              STUDIO_GRADIENTS.find((g) => g.id === gradientId) || STUDIO_GRADIENTS[0];
            const g = ctx.createLinearGradient(0, 0, outCanvas.width, outCanvas.height);
            g.addColorStop(0, gradDef.from);
            g.addColorStop(1, gradDef.to);
            ctx.fillStyle = g;
            ctx.fillRect(0, 0, outCanvas.width, outCanvas.height);
            finishDraw();
          } else if (backdrop === 'photo' && customPhotoUrl) {
            const bgImg = new Image();
            bgImg.onload = () => {
              const scale = Math.max(
                outCanvas.width / Math.max(1, bgImg.width),
                outCanvas.height / Math.max(1, bgImg.height),
              );
              const dw = bgImg.width * scale;
              const dh = bgImg.height * scale;
              ctx.drawImage(
                bgImg,
                (outCanvas.width - dw) / 2,
                (outCanvas.height - dh) / 2,
                dw,
                dh,
              );
              finishDraw();
            };
            bgImg.onerror = finishDraw;
            bgImg.src = customPhotoUrl;
          } else {
            finishDraw();
          }
        };
        fg.src = cutoutUrl;
      });
    };

    const runAll = async () => {
      const updates = new Map<string, { blob: Blob; url: string }>();
      for (const it of items) {
        if (!it.cutoutBaseUrl && !it.refinedUrl) continue;
        const res = await renderCompositeForItem(it);
        if (cancelled) return;
        if (res) updates.set(it.id, res);
      }
      if (cancelled || updates.size === 0) return;
      setItems((prev) =>
        prev.map((it) => {
          const u = updates.get(it.id);
          return u ? { ...it, composedBlob: u.blob, composedUrl: u.url } : it;
        }),
      );
    };

    void runAll();
    return () => {
      cancelled = true;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [
    backdrop,
    solidColor,
    gradientId,
    customPhotoUrl,
    autoCropSubject,
    dropShadow,
    featherPx,
    items.map((i) => `${i.id}:${i.cutoutBaseUrl || ''}:${i.refinedUrl || ''}`).join('|'),
  ]);

  // Populate interactive brush canvas when user opens Brush Refine Mode
  useEffect(() => {
    if (brushMode === 'none' || !activeItem) return;
    const cutoutSrc = activeItem.refinedUrl || activeItem.cutoutBaseUrl;
    if (!cutoutSrc) return;

    const canvas = refineCanvasRef.current;
    if (!canvas) return;
    const fg = new Image();
    fg.onload = () => {
      canvas.width = fg.naturalWidth || activeItem.width;
      canvas.height = fg.naturalHeight || activeItem.height;
      const ctx = canvas.getContext('2d');
      if (ctx) {
        ctx.clearRect(0, 0, canvas.width, canvas.height);
        ctx.drawImage(fg, 0, 0, canvas.width, canvas.height);
      }

      // Prepare aligned original image offscreen for "Restore" brush stamping
      const origImg = new Image();
      origImg.onload = () => {
        const sc = document.createElement('canvas');
        sc.width = canvas.width;
        sc.height = canvas.height;
        const sctx = sc.getContext('2d');
        if (sctx) sctx.drawImage(origImg, 0, 0, sc.width, sc.height);
        refineSrcCanvasRef.current = sc;
      };
      origImg.src = activeItem.sourceUrl;
    };
    fg.src = cutoutSrc;
  }, [brushMode, activeItem?.id]);

  const paintBrushAt = (clientX: number, clientY: number) => {
    const canvas = refineCanvasRef.current;
    if (!canvas || brushMode === 'none') return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const rect = canvas.getBoundingClientRect();
    const scaleX = canvas.width / Math.max(1, rect.width);
    const scaleY = canvas.height / Math.max(1, rect.height);
    const x = (clientX - rect.left) * scaleX;
    const y = (clientY - rect.top) * scaleY;
    const radius = Math.max(3, (brushSizePx * scaleX) / 2);

    ctx.save();
    ctx.beginPath();
    ctx.arc(x, y, radius, 0, Math.PI * 2);
    ctx.clip();

    if (brushMode === 'erase') {
      ctx.clearRect(x - radius - 2, y - radius - 2, radius * 2 + 4, radius * 2 + 4);
    } else if (brushMode === 'restore' && refineSrcCanvasRef.current) {
      ctx.drawImage(refineSrcCanvasRef.current, 0, 0);
    }
    ctx.restore();
  };

  const commitBrushEdits = () => {
    const canvas = refineCanvasRef.current;
    if (!canvas || !activeItem) return;
    setBrushBusy(true);
    canvas.toBlob((blob) => {
      setBrushBusy(false);
      if (!blob) return;
      const newUrl = trackUrl(URL.createObjectURL(blob));
      setItems((prev) =>
        prev.map((it) => (it.id === activeItem.id ? { ...it, refinedUrl: newUrl } : it)),
      );
      setStatus({ type: 'success', message: 'Applied manual edge refinement to cutout.' });
    }, 'image/png');
  };

  const handleRunRemoval = async (onlyActive = false) => {
    const targets = onlyActive && activeItem ? [activeItem] : items;
    if (targets.length === 0) return;

    setProcessing(true);
    setBrushMode('none');
    setProgressPct(2);
    const useCloud = engineMode === 'cloud';
    setStageLabel(
      useCloud
        ? 'Preparing image for background removal...'
        : 'Preparing on-device cutout...',
    );
    setStatus({
      type: 'info',
      message: `Removing background from ${targets.length} image${targets.length === 1 ? '' : 's'}...`,
    });

    try {
      let localRemoveBg: ((src: Blob, cfg: Record<string, unknown>) => Promise<Blob>) | null = null;
      let fellBackToLocal = false;

      for (let i = 0; i < targets.length; i++) {
        const target = targets[i];
        const prefix = targets.length > 1 ? `[${i + 1}/${targets.length}] ` : '';
        let resultBlob: Blob | null = null;

        if (cutoutType === 'smart-color') {
          setStageLabel(`${prefix}Isolating graphic/card borders cleanly...`);
          setProgressPct(Math.max(30, Math.round(((i + 0.6) / targets.length) * 100)));
          const imgEl = await new Promise<HTMLImageElement>((resolve, reject) => {
            const el = new Image();
            el.onload = () => resolve(el);
            el.onerror = reject;
            el.src = target.sourceUrl;
          });
          const c = document.createElement('canvas');
          c.width = imgEl.naturalWidth || target.width;
          c.height = imgEl.naturalHeight || target.height;
          const ctx = c.getContext('2d');
          if (!ctx) throw new Error('Canvas unavailable.');
          ctx.drawImage(imgEl, 0, 0, c.width, c.height);
          const imgData = ctx.getImageData(0, 0, c.width, c.height);
          const cleaned = removeUniformBackdropRgba(
            imgData.data,
            c.width,
            c.height,
            colorTolerance,
            eraseEnclosedHoles,
          );
          ctx.putImageData(new ImageData(new Uint8ClampedArray(cleaned), c.width, c.height), 0, 0);
          resultBlob = await new Promise<Blob>((resolve, reject) => {
            c.toBlob(
              (b) => (b ? resolve(b) : reject(new Error('PNG export failed.'))),
              'image/png',
            );
          });
        } else if (useCloud && !fellBackToLocal) {
          try {
            setStageLabel(`${prefix}Removing background...`);
            setProgressPct(Math.max(12, Math.round(((i + 0.5) / targets.length) * 100)));
            const cloudRes = await removeBackgroundViaCloud(
              target.file,
              modelTier === 'isnet_quint8' ? 'small' : 'medium',
            );
            resultBlob = cloudRes.blob;
          } catch {
            fellBackToLocal = true;
            setStageLabel(`${prefix}Switching to on-device cutout...`);
          }
        }

        if (!resultBlob) {
          if (!localRemoveBg) {
            const mod = await import('@imgly/background-removal');
            localRemoveBg = mod.removeBackground as unknown as (
              src: Blob,
              cfg: Record<string, unknown>,
            ) => Promise<Blob>;
          }
          resultBlob = await localRemoveBg(target.file, {
            model: modelTier,
            progress: (key: string, current: number, total: number) => {
              const ratio = total > 0 ? Math.min(1, current / total) : 0;
              let itemPct = 70;
              if (key.startsWith('fetch:')) {
                itemPct = Math.round(5 + ratio * 60);
                setStageLabel(`${prefix}Loading AI cutout model (${Math.round(ratio * 100)}%)...`);
              } else if (key.startsWith('compute:')) {
                itemPct = Math.round(70 + ratio * 25);
                setStageLabel(`${prefix}Separating subject from background...`);
              } else {
                itemPct = 95;
                setStageLabel(`${prefix}Refining cutout edges...`);
              }
              const overall = ((i + itemPct / 100) / targets.length) * 100;
              setProgressPct(Math.max(5, Math.min(99, Math.round(overall))));
            },
            output: { format: 'image/png', quality: 1 },
          });
        }

        const cutoutUrl = trackUrl(URL.createObjectURL(resultBlob));
        setItems((prev) =>
          prev.map((it) =>
            it.id === target.id
              ? { ...it, cutoutBaseUrl: cutoutUrl, refinedUrl: null }
              : it,
          ),
        );
      }

      setProgressPct(100);
      setStatus({
        type: 'success',
        message:
          'Completed background removal. Use Brush Refine to touch up tiny details or download your image.',
      });
    } catch (err) {
      setStatus({
        type: 'error',
        message:
          err instanceof Error
            ? `Background removal failed: ${err.message}. Try switching to Quick mode or On-Device processing.`
            : 'Unable to run background removal in this browser.',
      });
    } finally {
      setProcessing(false);
      setStageLabel('');
    }
  };

  const handleDownloadSingle = (asJpg: boolean) => {
    if (!activeItem?.composedBlob || !activeItem.composedUrl) return;
    if (!asJpg) {
      const filename = sanitizeOutputFilename(
        outputName || sanitizeBaseName(activeItem.file.name) + '-cutout',
        '.png',
      );
      downloadBlob(activeItem.composedBlob, filename);
      setStatus({
        type: 'success',
        message: `Downloaded "${filename}" (${formatBytes(activeItem.composedBlob.size)}).`,
      });
      return;
    }

    const img = new Image();
    img.onload = () => {
      const canvas = document.createElement('canvas');
      canvas.width = img.naturalWidth;
      canvas.height = img.naturalHeight;
      const ctx = canvas.getContext('2d');
      if (!ctx) return;
      ctx.fillStyle = '#FFFFFF';
      ctx.fillRect(0, 0, canvas.width, canvas.height);
      ctx.drawImage(img, 0, 0);
      canvas.toBlob(
        (jpgBlob) => {
          if (!jpgBlob) return;
          const filename = sanitizeOutputFilename(
            outputName || sanitizeBaseName(activeItem.file.name) + '-cutout',
            '.jpg',
          );
          downloadBlob(jpgBlob, filename);
          setStatus({
            type: 'success',
            message: `Downloaded "${filename}" (${formatBytes(jpgBlob.size)}).`,
          });
        },
        'image/jpeg',
        0.94,
      );
    };
    img.src = activeItem.composedUrl;
  };

  const handleDownloadBatchZip = async () => {
    const completed = items.filter((i) => i.composedBlob);
    if (completed.length === 0) return;

    const zip = new JSZip();
    completed.forEach((it, idx) => {
      if (!it.composedBlob) return;
      const name = sanitizeOutputFilename(`${sanitizeBaseName(it.file.name)}-cutout-${idx + 1}`, '.png');
      zip.file(name, it.composedBlob);
    });
    const zipBlob = await zip.generateAsync({ type: 'blob' });
    downloadBlob(zipBlob, 'bitsflow-cutouts.zip');
    setStatus({
      type: 'success',
      message: `Downloaded ZIP bundle with ${completed.length} cutouts (${formatBytes(zipBlob.size)}).`,
    });
  };

  const handleCustomPhotoBackdrop = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const f = e.target.files?.[0];
    e.target.value = '';
    if (!f) return;
    const valid = await validateImageFile(f);
    if (!valid.valid) {
      setStatus({ type: 'error', message: valid.reason || 'Invalid backdrop image.' });
      return;
    }
    const u = trackUrl(URL.createObjectURL(f));
    setCustomPhotoUrl(u);
    setBackdrop('photo');
  };

  const resetAll = () => {
    revokeAllUrls();
    setItems([]);
    setActiveId(null);
    setBrushMode('none');
    setCustomPhotoUrl(null);
    setStatus(null);
  };

  const readyCutoutsCount = items.filter((i) => i.composedBlob).length;

  return (
    <div className="space-y-6">
      <ToolHeader
        toolId="bg-remover"
        categoryLabel="Image Tools"
        breadcrumbLabel="Background Remover"
        title="AI Background Remover"
        description="Remove backgrounds automatically, refine hair or edges with Restore & Erase brushes, auto-crop subjects, add shadows, or batch-export ZIPs."
        onBack={onBack}
        onReset={resetAll}
        hasContent={items.length > 0}
        processingBadge={engineMode === 'cloud' && cloudOnline ? 'cloud' : 'local'}
      />

      <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-[#C7D2FE] bg-[#EEF2FF]/70 px-4 py-3 text-[12px] text-[#3730A3] dark:border-[#312E81] dark:bg-[#1E1B4B]/40 dark:text-[#C7D2FE]">
        <div className="flex min-w-[240px] flex-1 items-start gap-2.5">
          <Info size={15} className="mt-0.5 shrink-0" />
          <span>
            {engineMode === 'cloud' ? (
              <>
                <strong>Cloud AI Mode:</strong> Fast processing with automatic file deletion after cutout and local fallback if busy.
              </>
            ) : (
              <>
                <strong>On-Device Mode:</strong> Photos stay privately on your device and never leave your browser.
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

      {items.length === 0 ? (
        <DropZone
          accept="image/png,image/jpeg,image/webp"
          multiple
          title="Drop 1 or more photos, product shots, or passport images"
          subtitle="Supports batch up to 15 photos · Local AI cutout, manual Restore/Erase brush, Auto-Crop & Studio backdrops"
          buttonText="Choose images"
          onFiles={(files) => void loadImageFiles(files)}
        />
      ) : (
        <div className="space-y-4">
          {/* Batch Thumbnail Queue */}
          <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-[#E5E7EB] bg-white p-3 dark:border-[#23283B] dark:bg-[#131620]">
            <div className="flex flex-wrap items-center gap-2">
              {items.map((it) => {
                const isActive = it.id === activeItem?.id;
                return (
                  <button
                    key={it.id}
                    type="button"
                    onClick={() => {
                      setActiveId(it.id);
                      setOutputName(sanitizeBaseName(it.file.name) + '-cutout');
                      setBrushMode('none');
                    }}
                    className={`relative overflow-hidden rounded-lg border p-1 transition ${
                      isActive
                        ? 'border-[#5146E5] ring-2 ring-[#5146E5]/30 dark:border-[#6366F1]'
                        : 'border-[#E5E7EB] hover:border-[#5146E5]/50 dark:border-[#23283B] dark:hover:border-[#6366F1]/50'
                    }`}
                  >
                    <img
                      src={it.composedUrl || it.sourceUrl}
                      alt={it.file.name}
                      className="h-12 w-12 rounded object-cover"
                    />
                    {it.composedBlob && (
                      <span className="absolute bottom-1 right-1 rounded bg-emerald-600 px-1 text-[9px] font-bold text-white">
                        ✓
                      </span>
                    )}
                  </button>
                );
              })}

              {items.length < 15 && (
                <label className="flex h-14 w-14 cursor-pointer flex-col items-center justify-center rounded-lg border border-dashed border-[#CBD5E1] text-[10px] font-medium text-[#667085] hover:border-[#5146E5] hover:text-[#5146E5] dark:border-[#334155] dark:text-[#94A3B8] dark:hover:border-[#6366F1] dark:hover:text-[#A5B4FC]">
                  <ImagePlus size={15} />
                  <span>Add</span>
                  <input
                    type="file"
                    multiple
                    accept="image/png,image/jpeg,image/webp"
                    onChange={(e) => {
                      if (e.target.files) void loadImageFiles(e.target.files);
                      e.target.value = '';
                    }}
                    className="hidden"
                  />
                </label>
              )}
            </div>

            <div className="flex flex-wrap gap-2">
              {readyCutoutsCount > 1 && (
                <button
                  type="button"
                  onClick={() => void handleDownloadBatchZip()}
                  className="inline-flex items-center gap-1.5 rounded-lg border border-[#E5E7EB] bg-[#F7F8FA] px-3 py-1.5 text-[12px] font-medium text-[#172033] hover:bg-[#EEF2FF] dark:border-[#23283B] dark:bg-[#0D1017] dark:text-[#E2E8F0] dark:hover:bg-[#1B2030]"
                >
                  <Archive size={14} /> Download ZIP ({readyCutoutsCount})
                </button>
              )}
            </div>
          </div>

          {/* Controls */}
          <div className="rounded-xl border border-[#E5E7EB] bg-white p-4 dark:border-[#23283B] dark:bg-[#131620]">
            <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
              <div className="space-y-3">
                <div>
                  <div className="mb-1.5 text-[12px] font-semibold text-[#172033] dark:text-white">
                    Cutout Mode
                  </div>
                  <div className="grid grid-cols-2 gap-2 text-[12px]">
                    <button
                      type="button"
                      onClick={() => setCutoutType('ai-subject')}
                      className={`rounded-lg border p-2 text-left transition ${
                        cutoutType === 'ai-subject'
                          ? 'border-[#5146E5] bg-[#EEF2FF] text-[#3730A3] dark:border-[#6366F1] dark:bg-[#312E81]/60 dark:text-[#C7D2FE]'
                          : 'border-[#E5E7EB] bg-[#F7F8FA] text-[#172033] hover:bg-[#EEF2FF]/60 dark:border-[#23283B] dark:bg-[#0D1017] dark:text-[#E2E8F0] dark:hover:bg-[#1B2030]'
                      }`}
                    >
                      <div className="font-semibold">AI Subject</div>
                      <div className="text-[11px] opacity-75">Portraits, products, animals</div>
                    </button>
                    <button
                      type="button"
                      onClick={() => setCutoutType('smart-color')}
                      className={`rounded-lg border p-2 text-left transition ${
                        cutoutType === 'smart-color'
                          ? 'border-[#5146E5] bg-[#EEF2FF] text-[#3730A3] dark:border-[#6366F1] dark:bg-[#312E81]/60 dark:text-[#C7D2FE]'
                          : 'border-[#E5E7EB] bg-[#F7F8FA] text-[#172033] hover:bg-[#EEF2FF]/60 dark:border-[#23283B] dark:bg-[#0D1017] dark:text-[#E2E8F0] dark:hover:bg-[#1B2030]'
                      }`}
                    >
                      <div className="font-semibold">Graphic / Card / Logo</div>
                      <div className="text-[11px] opacity-75">Razor-sharp text &amp; solid BG</div>
                    </button>
                  </div>
                </div>

                {cutoutType === 'ai-subject' ? (
                  <div>
                    <div className="mb-1.5 text-[12px] font-semibold text-[#172033] dark:text-white">
                      Cutout Quality
                    </div>
                    <div className="grid grid-cols-3 gap-2 text-[12px]">
                      {[
                        { id: 'isnet_quint8' as const, name: 'Quick', desc: 'Faster results' },
                        { id: 'isnet_fp16' as const, name: 'Balanced', desc: 'Crisp edges' },
                        { id: 'isnet' as const, name: 'High Detail', desc: 'Fine hair & detail' },
                      ].map((m) => (
                        <button
                          key={m.id}
                          type="button"
                          onClick={() => setModelTier(m.id)}
                          className={`rounded-lg border p-2 text-left transition ${
                            modelTier === m.id
                              ? 'border-[#5146E5] bg-[#EEF2FF] text-[#3730A3] dark:border-[#6366F1] dark:bg-[#312E81]/60 dark:text-[#C7D2FE]'
                              : 'border-[#E5E7EB] bg-[#F7F8FA] text-[#172033] hover:bg-[#EEF2FF]/60 dark:border-[#23283B] dark:bg-[#0D1017] dark:text-[#E2E8F0] dark:hover:bg-[#1B2030]'
                          }`}
                        >
                          <div className="font-semibold">{m.name}</div>
                          <div className="text-[11px] opacity-75">{m.desc}</div>
                        </button>
                      ))}
                    </div>
                  </div>
                ) : (
                  <div className="rounded-lg border border-[#E5E7EB] bg-[#F7F8FA] p-2.5 text-[12px] dark:border-[#23283B] dark:bg-[#0D1017]">
                    <div className="flex items-center justify-between">
                      <span className="font-medium text-[#172033] dark:text-white">
                        Outer Color Tolerance
                      </span>
                      <span className="font-mono text-[#5146E5] dark:text-[#A5B4FC]">
                        {colorTolerance}
                      </span>
                    </div>
                    <input
                      type="range"
                      min={6}
                      max={65}
                      value={colorTolerance}
                      onChange={(e) => setColorTolerance(Number(e.target.value))}
                      className="mt-1.5 w-full accent-[#5146E5]"
                    />
                    <label className="mt-2 inline-flex cursor-pointer items-center gap-1.5 text-[11.5px] text-[#172033] dark:text-[#E2E8F0]">
                      <input
                        type="checkbox"
                        checked={eraseEnclosedHoles}
                        onChange={(e) => setEraseEnclosedHoles(e.target.checked)}
                        className="rounded accent-[#5146E5]"
                      />
                      Also erase closed letter/logo holes (o, B, A, e)
                    </label>
                  </div>
                )}

                {/* Live Studio Refinements */}
                <div className="flex flex-wrap items-center gap-4 text-[12px]">
                  <label className="inline-flex cursor-pointer items-center gap-1.5 text-[#172033] dark:text-[#E2E8F0]">
                    <input
                      type="checkbox"
                      checked={autoCropSubject}
                      onChange={(e) => setAutoCropSubject(e.target.checked)}
                      className="rounded accent-[#5146E5]"
                    />
                    <Crop size={13} className="text-[#5146E5]" /> Auto-Crop to Subject
                  </label>

                  <label className="inline-flex cursor-pointer items-center gap-1.5 text-[#172033] dark:text-[#E2E8F0]">
                    <input
                      type="checkbox"
                      checked={dropShadow}
                      onChange={(e) => setDropShadow(e.target.checked)}
                      className="rounded accent-[#5146E5]"
                    />
                    Studio Drop Shadow
                  </label>

                  <div className="flex items-center gap-1.5">
                    <span className="text-[#667085] dark:text-[#A1AAC0]">Edge Feather:</span>
                    <input
                      type="range"
                      min={0}
                      max={4}
                      step={0.5}
                      value={featherPx}
                      onChange={(e) => setFeatherPx(Number(e.target.value))}
                      className="w-16 accent-[#5146E5]"
                    />
                    <span className="font-mono text-[#172033] dark:text-white">{featherPx}px</span>
                  </div>
                </div>
              </div>

              <div>
                <div className="mb-1.5 text-[12px] font-semibold text-[#172033] dark:text-white">
                  Output Backdrop
                </div>
                <div className="flex flex-wrap gap-1.5 text-[12px]">
                  {[
                    { id: 'transparent' as const, label: 'Transparent PNG' },
                    { id: 'white' as const, label: 'Passport White' },
                    { id: 'solid' as const, label: 'Custom Color' },
                    { id: 'studio' as const, label: 'Studio Gradient' },
                  ].map((b) => (
                    <button
                      key={b.id}
                      type="button"
                      onClick={() => setBackdrop(b.id)}
                      className={`rounded-lg border px-2.5 py-1.5 font-medium transition ${
                        backdrop === b.id
                          ? 'border-[#5146E5] bg-[#5146E5] text-white dark:border-[#6366F1] dark:bg-[#6366F1]'
                          : 'border-[#E5E7EB] bg-[#F7F8FA] text-[#172033] hover:bg-[#EEF2FF] dark:border-[#23283B] dark:bg-[#0D1017] dark:text-[#E2E8F0] dark:hover:bg-[#1B2030]'
                      }`}
                    >
                      {b.label}
                    </button>
                  ))}
                  <button
                    type="button"
                    onClick={() => customPhotoInputRef.current?.click()}
                    className={`inline-flex items-center gap-1 rounded-lg border px-2.5 py-1.5 font-medium transition ${
                      backdrop === 'photo'
                        ? 'border-[#5146E5] bg-[#5146E5] text-white dark:border-[#6366F1] dark:bg-[#6366F1]'
                        : 'border-[#E5E7EB] bg-[#F7F8FA] text-[#172033] hover:bg-[#EEF2FF] dark:border-[#23283B] dark:bg-[#0D1017] dark:text-[#E2E8F0] dark:hover:bg-[#1B2030]'
                    }`}
                  >
                    <ImagePlus size={13} /> Custom Photo
                  </button>
                  <input
                    ref={customPhotoInputRef}
                    type="file"
                    accept="image/png,image/jpeg,image/webp"
                    onChange={(e) => void handleCustomPhotoBackdrop(e)}
                    className="hidden"
                  />
                </div>

                {backdrop === 'solid' && (
                  <div className="mt-2 flex flex-wrap items-center gap-1.5">
                    {SOLID_PRESETS.map((hex) => (
                      <button
                        key={hex}
                        type="button"
                        onClick={() => setSolidColor(hex)}
                        className={`h-6 w-6 rounded-full border ${
                          solidColor === hex ? 'ring-2 ring-[#5146E5]' : 'border-[#CBD5E1]'
                        }`}
                        style={{ backgroundColor: hex }}
                      />
                    ))}
                    <input
                      type="color"
                      value={solidColor}
                      onChange={(e) => setSolidColor(e.target.value)}
                      className="h-6 w-8 cursor-pointer rounded border border-[#E5E7EB] bg-transparent p-0"
                    />
                  </div>
                )}

                {backdrop === 'studio' && (
                  <div className="mt-2 flex flex-wrap gap-1.5">
                    {STUDIO_GRADIENTS.map((g) => (
                      <button
                        key={g.id}
                        type="button"
                        onClick={() => setGradientId(g.id)}
                        className={`rounded-md border px-2 py-1 text-[11px] font-medium ${
                          gradientId === g.id
                            ? 'border-[#5146E5] ring-1 ring-[#5146E5]'
                            : 'border-[#E5E7EB] dark:border-[#23283B]'
                        }`}
                        style={{
                          backgroundImage: `linear-gradient(135deg, ${g.from}, ${g.to})`,
                          color: '#111827',
                        }}
                      >
                        {g.label}
                      </button>
                    ))}
                  </div>
                )}
              </div>
            </div>

            {processing && (
              <div className="mt-4 space-y-1.5">
                <div className="flex items-center justify-between text-[12px] text-[#667085] dark:text-[#A1AAC0]">
                  <span className="inline-flex items-center gap-1.5">
                    <Loader2 size={14} className="animate-spin text-[#5146E5]" />
                    {stageLabel || 'Processing image...'}
                  </span>
                  <span className="font-mono">{progressPct}%</span>
                </div>
                <div className="h-1.5 overflow-hidden rounded-full bg-[#E5E7EB] dark:bg-[#23283B]">
                  <div
                    className={`h-full bg-[#5146E5] transition-all duration-300 ${
                      progressPct >= 70 && progressPct < 98 ? 'animate-pulse' : ''
                    }`}
                    style={{ width: `${progressPct}%` }}
                  />
                </div>
              </div>
            )}

            <div className="mt-4 flex flex-wrap items-center justify-between gap-3 border-t border-[#E5E7EB] pt-3 dark:border-[#23283B]">
              {activeItem && (
                <div className="text-[12px] text-[#667085] dark:text-[#A1AAC0]">
                  Selected: <strong className="text-[#172033] dark:text-white">{activeItem.file.name}</strong> ({activeItem.width}×{activeItem.height}px · {formatBytes(activeItem.file.size)})
                </div>
              )}

              <div className="flex flex-wrap gap-2">
                {items.length > 1 && (
                  <button
                    type="button"
                    disabled={processing}
                    onClick={() => void handleRunRemoval(true)}
                    className="inline-flex items-center gap-1.5 rounded-lg border border-[#E5E7EB] bg-white px-3.5 py-2 text-[13px] font-medium text-[#172033] hover:bg-[#F7F8FA] disabled:opacity-50 dark:border-[#23283B] dark:bg-[#0D1017] dark:text-[#E2E8F0] dark:hover:bg-[#1B2030]"
                  >
                    Process Selected Only
                  </button>
                )}
                <button
                  type="button"
                  disabled={processing}
                  onClick={() => void handleRunRemoval(false)}
                  className="inline-flex items-center gap-1.5 rounded-lg bg-[#5146E5] px-4 py-2 text-[13px] font-medium text-white hover:bg-[#4338CA] disabled:opacity-50 dark:bg-[#6366F1] dark:hover:bg-[#4F46E5]"
                >
                  <Sparkles size={15} />
                  {processing
                    ? 'Removing Background...'
                    : items.length > 1
                      ? `Remove Background (${items.length})`
                      : activeItem?.cutoutBaseUrl
                        ? 'Re-run Cutout'
                        : 'Remove Background'}
                </button>
              </div>
            </div>
          </div>

          {/* Interactive Cutout / Brush Refine Stage */}
          {activeItem?.composedUrl && activeItem.composedBlob ? (
            <div className="rounded-xl border border-[#E5E7EB] bg-white p-4 dark:border-[#23283B] dark:bg-[#131620]">
              <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
                <div>
                  <div className="text-[13px] font-semibold text-[#172033] dark:text-white">
                    {brushMode === 'none'
                      ? `Before / After Cutout (${formatBytes(activeItem.composedBlob.size)})`
                      : `Manual Edge Refiner — ${brushMode === 'restore' ? 'Restore Original Brush' : 'Erase Mask Brush'}`}
                  </div>
                  <div className="text-[11px] text-[#667085] dark:text-[#A1AAC0]">
                    {brushMode === 'none'
                      ? 'Drag split slider or switch to Brush Refine to touch up hair or corners'
                      : 'Paint directly on canvas, then click Apply Brush Edits'}
                  </div>
                </div>

                <div className="flex flex-wrap items-center gap-1.5">
                  <button
                    type="button"
                    onClick={() => setBrushMode((m) => (m === 'erase' ? 'none' : 'erase'))}
                    className={`inline-flex items-center gap-1 rounded-lg border px-2.5 py-1.5 text-[12px] font-medium transition ${
                      brushMode === 'erase'
                        ? 'border-[#5146E5] bg-[#5146E5] text-white'
                        : 'border-[#E5E7EB] bg-[#F7F8FA] text-[#172033] hover:bg-[#EEF2FF] dark:border-[#23283B] dark:bg-[#0D1017] dark:text-[#E2E8F0] dark:hover:bg-[#1B2030]'
                    }`}
                  >
                    <Eraser size={13} /> Erase Brush
                  </button>
                  <button
                    type="button"
                    onClick={() => setBrushMode((m) => (m === 'restore' ? 'none' : 'restore'))}
                    className={`inline-flex items-center gap-1 rounded-lg border px-2.5 py-1.5 text-[12px] font-medium transition ${
                      brushMode === 'restore'
                        ? 'border-[#5146E5] bg-[#5146E5] text-white'
                        : 'border-[#E5E7EB] bg-[#F7F8FA] text-[#172033] hover:bg-[#EEF2FF] dark:border-[#23283B] dark:bg-[#0D1017] dark:text-[#E2E8F0] dark:hover:bg-[#1B2030]'
                    }`}
                  >
                    <Brush size={13} /> Restore Brush
                  </button>
                  {activeItem.refinedUrl && (
                    <button
                      type="button"
                      onClick={() =>
                        setItems((prev) =>
                          prev.map((it) =>
                            it.id === activeItem.id ? { ...it, refinedUrl: null } : it,
                          ),
                        )
                      }
                      className="inline-flex items-center gap-1 rounded-lg border border-[#E5E7EB] px-2.5 py-1.5 text-[12px] font-medium text-[#667085] hover:bg-[#F7F8FA] dark:border-[#23283B] dark:text-[#A1AAC0] dark:hover:bg-[#1B2030]"
                    >
                      <RotateCcw size={13} /> Reset Mask
                    </button>
                  )}
                </div>
              </div>

              {brushMode !== 'none' ? (
                <div className="space-y-3">
                  <div className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-[#E5E7EB] bg-[#F7F8FA] px-3 py-2 text-[12px] dark:border-[#23283B] dark:bg-[#0D1017]">
                    <div className="flex items-center gap-2">
                      <span className="text-[#667085] dark:text-[#A1AAC0]">Brush size:</span>
                      <input
                        type="range"
                        min={6}
                        max={80}
                        value={brushSizePx}
                        onChange={(e) => setBrushSizePx(Number(e.target.value))}
                        className="w-28 accent-[#5146E5]"
                      />
                      <span className="font-mono text-[#172033] dark:text-white">{brushSizePx}px</span>
                    </div>

                    <div className="flex gap-2">
                      <button
                        type="button"
                        onClick={() => setBrushMode('none')}
                        className="rounded-lg border border-[#E5E7EB] bg-white px-3 py-1 text-[12px] font-medium text-[#172033] hover:bg-[#F1F5F9] dark:border-[#23283B] dark:bg-[#131620] dark:text-[#E2E8F0] dark:hover:bg-[#1B2030]"
                      >
                        Done Editing
                      </button>
                      <button
                        type="button"
                        disabled={brushBusy}
                        onClick={commitBrushEdits}
                        className="rounded-lg bg-[#5146E5] px-3 py-1 text-[12px] font-medium text-white hover:bg-[#4338CA]"
                      >
                        {brushBusy ? 'Saving...' : 'Apply Brush Edits'}
                      </button>
                    </div>
                  </div>

                  <div
                    className="flex justify-center overflow-auto rounded-lg border border-[#E5E7EB] p-3 dark:border-[#23283B]"
                    style={{
                      backgroundImage:
                        'linear-gradient(45deg, #e2e8f0 25%, transparent 25%), linear-gradient(-45deg, #e2e8f0 25%, transparent 25%), linear-gradient(45deg, transparent 75%, #e2e8f0 75%), linear-gradient(-45deg, transparent 75%, #e2e8f0 75%)',
                      backgroundSize: '16px 16px',
                      backgroundPosition: '0 0, 0 8px, 8px -8px, -8px 0px',
                    }}
                  >
                    <canvas
                      ref={refineCanvasRef}
                      onPointerDown={(e) => {
                        drawingBrushRef.current = true;
                        try {
                          e.currentTarget.setPointerCapture(e.pointerId);
                        } catch {
                          // ignore
                        }
                        paintBrushAt(e.clientX, e.clientY);
                      }}
                      onPointerMove={(e) => {
                        if (drawingBrushRef.current) paintBrushAt(e.clientX, e.clientY);
                      }}
                      onPointerUp={() => {
                        drawingBrushRef.current = false;
                        commitBrushEdits();
                      }}
                      className="max-h-96 max-w-full cursor-crosshair touch-none rounded shadow-xs"
                    />
                  </div>
                </div>
              ) : (
                <SplitCompareView
                  leftSrc={activeItem.sourceUrl}
                  leftAlt="Original photo"
                  leftLabel="Original"
                  rightSrc={activeItem.composedUrl}
                  rightAlt="Background removed"
                  rightLabel={backdrop === 'transparent' ? 'Cutout PNG' : 'New Backdrop'}
                  maxHeightClass="max-h-96"
                  checkerboard={backdrop === 'transparent'}
                />
              )}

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
                    onClick={() => handleDownloadSingle(true)}
                    className="inline-flex items-center gap-1.5 rounded-lg border border-[#E5E7EB] bg-white px-3.5 py-2 text-[13px] font-medium text-[#172033] hover:bg-[#F7F8FA] dark:border-[#23283B] dark:bg-[#0D1017] dark:text-[#E2E8F0] dark:hover:bg-[#1B2030]"
                  >
                    <Download size={15} /> Save JPG (White BG)
                  </button>
                  <button
                    type="button"
                    onClick={() => handleDownloadSingle(false)}
                    className="inline-flex items-center gap-1.5 rounded-lg bg-[#5146E5] px-4 py-2 text-[13px] font-medium text-white hover:bg-[#4338CA] dark:bg-[#6366F1] dark:hover:bg-[#4F46E5]"
                  >
                    <Download size={15} /> Download PNG
                  </button>
                </div>
              </div>
            </div>
          ) : (
            activeItem && (
              <div className="flex justify-center rounded-xl border border-[#E5E7EB] bg-white p-4 dark:border-[#23283B] dark:bg-[#131620]">
                <img
                  src={activeItem.sourceUrl}
                  alt="Source preview"
                  className="max-h-72 rounded-lg object-contain"
                />
              </div>
            )
          )}
        </div>
      )}

      <StatusBanner status={status} />

      {readyCutoutsCount > 0 && (
        <ChainWorkflowBar
          sourceLabel="AI Background Remover"
          buildFiles={() =>
            items
              .filter((i) => i.composedBlob)
              .map(
                (i) =>
                  new File(
                    [i.composedBlob!],
                    sanitizeOutputFilename(`${sanitizeBaseName(i.file.name)}-cutout`, '.png'),
                    { type: 'image/png' },
                  ),
              )
          }
          actions={[
            { targetToolId: 'image-cropper', label: 'Crop to Passport 35×45mm' },
            { targetToolId: 'exact-kb-image', label: 'Compress under 50 KB / 100 KB' },
            { targetToolId: 'img-to-pdf', label: 'Convert to PDF' },
          ]}
        />
      )}
    </div>
  );
};
