import React, { useEffect, useRef, useState } from 'react';
import { Crop, Download, Eye } from 'lucide-react';
import { ChainWorkflowBar } from '../components/ChainWorkflowBar';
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
import { canvasToBlob, loadImageFromFile } from '../utils/imageUtils';
import { useStagedToolFiles } from '../utils/toolChain';

interface AspectPreset {
  id: string;
  label: string;
  ratio: number | null;
}

const ASPECT_PRESETS: AspectPreset[] = [
  { id: 'free', label: 'Free', ratio: null },
  { id: '1:1', label: '1:1 Square', ratio: 1 },
  { id: '4:3', label: '4:3 Standard', ratio: 4 / 3 },
  { id: '16:9', label: '16:9 Wide', ratio: 16 / 9 },
  { id: 'passport', label: 'Passport (35:45)', ratio: 35 / 45 },
  { id: 'signature', label: 'Signature (3:1)', ratio: 3 },
];

type CropRect = { x: number; y: number; w: number; h: number };
type CornerHandle = 'nw' | 'ne' | 'sw' | 'se';
type DragState =
  | {
      mode: 'move';
      clientX: number;
      clientY: number;
      origCrop: CropRect;
    }
  | {
      mode: 'resize';
      corner: CornerHandle;
      clientX: number;
      clientY: number;
      origCrop: CropRect;
      ratio: number | null;
    };

function safeSetPointerCapture(el: HTMLElement, pointerId: number): void {
  try {
    el.setPointerCapture(pointerId);
  } catch {
    // Ignore on synthetic or non-capturable pointers
  }
}

function clampCropResize(
  orig: CropRect,
  corner: CornerHandle,
  dx: number,
  dy: number,
  imgW: number,
  imgH: number,
  ratio: number | null,
): CropRect {
  const minSize = Math.min(24, imgW, imgH);
  const anchorX = corner === 'nw' || corner === 'sw' ? orig.x + orig.w : orig.x;
  const anchorY = corner === 'nw' || corner === 'ne' ? orig.y + orig.h : orig.y;

  let freeX =
    corner === 'nw' || corner === 'sw' ? orig.x + dx : orig.x + orig.w + dx;
  let freeY =
    corner === 'nw' || corner === 'ne' ? orig.y + dy : orig.y + orig.h + dy;

  freeX = Math.max(0, Math.min(imgW, freeX));
  freeY = Math.max(0, Math.min(imgH, freeY));

  let newW =
    corner === 'nw' || corner === 'sw'
      ? anchorX - freeX
      : freeX - anchorX;
  let newH =
    corner === 'nw' || corner === 'ne'
      ? anchorY - freeY
      : freeY - anchorY;

  newW = Math.max(minSize, newW);
  newH = Math.max(minSize, newH);

  if (ratio !== null && ratio > 0) {
    if (Math.abs(dx) >= Math.abs(dy)) {
      newH = newW / ratio;
    } else {
      newW = newH * ratio;
    }
    const maxW = corner === 'nw' || corner === 'sw' ? anchorX : imgW - anchorX;
    const maxH = corner === 'nw' || corner === 'ne' ? anchorY : imgH - anchorY;
    if (newW > maxW) {
      newW = maxW;
      newH = newW / ratio;
    }
    if (newH > maxH) {
      newH = maxH;
      newW = newH * ratio;
    }
  }

  newW = Math.max(1, Math.round(newW));
  newH = Math.max(1, Math.round(newH));

  let x =
    corner === 'nw' || corner === 'sw'
      ? Math.round(anchorX - newW)
      : Math.round(anchorX);
  let y =
    corner === 'nw' || corner === 'ne'
      ? Math.round(anchorY - newH)
      : Math.round(anchorY);

  x = Math.max(0, Math.min(imgW - 1, x));
  y = Math.max(0, Math.min(imgH - 1, y));
  newW = Math.max(1, Math.min(newW, imgW - x));
  newH = Math.max(1, Math.min(newH, imgH - y));

  return { x, y, w: newW, h: newH };
}

export const ImageCropperTool: React.FC<{ onBack: () => void }> = ({ onBack }) => {
  const [file, setFile] = useState<File | null>(null);
  const [imgUrl, setImgUrl] = useState<string | null>(null);
  const [dims, setDims] = useState<{ w: number; h: number } | null>(null);
  const [crop, setCrop] = useState<CropRect>({ x: 0, y: 0, w: 100, h: 100 });
  const [presetId, setPresetId] = useState('free');
  const [format, setFormat] = useState<'image/png' | 'image/jpeg' | 'image/webp'>('image/png');
  const [livePreviewUrl, setLivePreviewUrl] = useState<string | null>(null);
  const [showLivePreview, setShowLivePreview] = useState(true);
  const [status, setStatus] = useState<StatusState | null>(null);

  const imgBoxRef = useRef<HTMLDivElement>(null);
  const decodedImgRef = useRef<HTMLImageElement | null>(null);
  const dragStartRef = useRef<DragState | null>(null);
  const imgUrlRef = useRef<string | null>(null);
  imgUrlRef.current = imgUrl;

  useEffect(() => {
    return () => {
      if (imgUrlRef.current) URL.revokeObjectURL(imgUrlRef.current);
      decodedImgRef.current = null;
    };
  }, []);

  // Fast debounced live preview reusing the already-decoded image (no mobile re-decode churn)
  useEffect(() => {
    const imgEl = decodedImgRef.current;
    if (!file || !dims || !showLivePreview || !imgEl) {
      setLivePreviewUrl(null);
      return;
    }
    let cancelled = false;
    const timer = window.setTimeout(() => {
      if (cancelled) return;
      try {
        const previewScale = Math.min(1, 480 / Math.max(1, crop.w, crop.h));
        const canvas = document.createElement('canvas');
        canvas.width = Math.max(1, Math.round(crop.w * previewScale));
        canvas.height = Math.max(1, Math.round(crop.h * previewScale));
        const ctx = canvas.getContext('2d');
        if (!ctx) return;
        if (format === 'image/jpeg') {
          ctx.fillStyle = '#ffffff';
          ctx.fillRect(0, 0, canvas.width, canvas.height);
        }
        ctx.imageSmoothingEnabled = true;
        ctx.imageSmoothingQuality = 'high';
        ctx.drawImage(
          imgEl,
          crop.x,
          crop.y,
          crop.w,
          crop.h,
          0,
          0,
          canvas.width,
          canvas.height,
        );
        if (!cancelled) {
          setLivePreviewUrl(canvas.toDataURL(format, 0.86));
        }
      } catch {
        // Ignore transient preview error
      }
    }, 80);

    return () => {
      cancelled = true;
      window.clearTimeout(timer);
    };
  }, [file, dims, crop, format, showLivePreview]);

  const resetWorkspace = () => {
    if (imgUrl) URL.revokeObjectURL(imgUrl);
    decodedImgRef.current = null;
    dragStartRef.current = null;
    setFile(null);
    setImgUrl(null);
    setDims(null);
    setLivePreviewUrl(null);
    setStatus(null);
  };

  const applyPreset = (id: string, imgW: number, imgH: number) => {
    setPresetId(id);
    const preset = ASPECT_PRESETS.find((p) => p.id === id);
    if (!preset || preset.ratio === null) {
      const marginX = Math.round(imgW * 0.08);
      const marginY = Math.round(imgH * 0.08);
      setCrop({
        x: marginX,
        y: marginY,
        w: Math.max(1, imgW - marginX * 2),
        h: Math.max(1, imgH - marginY * 2),
      });
      return;
    }
    const r = preset.ratio;
    let w = imgW;
    let h = Math.round(w / r);
    if (h > imgH) {
      h = imgH;
      w = Math.round(h * r);
    }
    setCrop({
      x: Math.round((imgW - w) / 2),
      y: Math.round((imgH - h) / 2),
      w: Math.max(1, w),
      h: Math.max(1, h),
    });
  };

  const handleFiles = async (fileList: FileList | File[]) => {
    const picked = Array.from(fileList)[0];
    if (!picked) return;
    const check = await validateImageFile(picked);
    if (!check.valid) {
      setStatus({ type: 'error', message: check.reason || 'Invalid image.' });
      return;
    }
    try {
      const loaded = await loadImageFromFile(picked);
      if (imgUrl) URL.revokeObjectURL(imgUrl);
      decodedImgRef.current = loaded.img;
      dragStartRef.current = null;
      setFile(picked);
      setImgUrl(loaded.url);
      setDims({ w: loaded.width, h: loaded.height });
      applyPreset(presetId, loaded.width, loaded.height);
      setStatus(null);
    } catch (err) {
      setStatus({
        type: 'error',
        message: err instanceof Error ? err.message : 'Unable to load image.',
      });
    }
  };

  useStagedToolFiles('image-cropper', (incoming) => {
    void handleFiles(incoming);
  });

  const updateCropField = (key: 'x' | 'y' | 'w' | 'h', raw: number) => {
    if (!dims) return;
    const val = Math.max(0, Math.round(Number.isFinite(raw) ? raw : 0));
    setCrop((prev) => {
      const next = { ...prev, [key]: val };
      next.x = Math.min(next.x, Math.max(0, dims.w - 1));
      next.y = Math.min(next.y, Math.max(0, dims.h - 1));
      next.w = Math.max(1, Math.min(next.w, dims.w - next.x));
      next.h = Math.max(1, Math.min(next.h, dims.h - next.y));
      return next;
    });
  };

  const activeRatio = ASPECT_PRESETS.find((p) => p.id === presetId)?.ratio ?? null;

  const handleBoxPointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    safeSetPointerCapture(e.currentTarget, e.pointerId);
    dragStartRef.current = {
      mode: 'move',
      clientX: e.clientX,
      clientY: e.clientY,
      origCrop: { ...crop },
    };
  };

  const handleCornerPointerDown = (
    corner: CornerHandle,
    e: React.PointerEvent<HTMLButtonElement>,
  ) => {
    e.stopPropagation();
    if (imgBoxRef.current) {
      safeSetPointerCapture(imgBoxRef.current, e.pointerId);
    }
    dragStartRef.current = {
      mode: 'resize',
      corner,
      clientX: e.clientX,
      clientY: e.clientY,
      origCrop: { ...crop },
      ratio: activeRatio,
    };
  };

  const handlePointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    // Snapshot drag state synchronously so async React updaters never see a cleared ref
    const drag = dragStartRef.current;
    if (!drag || !dims || !imgBoxRef.current) return;
    const rect = imgBoxRef.current.getBoundingClientRect();
    if (!rect.width || !rect.height) return;

    const dxPx = ((e.clientX - drag.clientX) / rect.width) * dims.w;
    const dyPx = ((e.clientY - drag.clientY) / rect.height) * dims.h;

    if (drag.mode === 'move') {
      const { origCrop } = drag;
      setCrop((prev) => {
        const maxX = Math.max(0, dims.w - prev.w);
        const maxY = Math.max(0, dims.h - prev.h);
        return {
          ...prev,
          x: Math.max(0, Math.min(maxX, Math.round(origCrop.x + dxPx))),
          y: Math.max(0, Math.min(maxY, Math.round(origCrop.y + dyPx))),
        };
      });
      return;
    }

    const nextRect = clampCropResize(
      drag.origCrop,
      drag.corner,
      dxPx,
      dyPx,
      dims.w,
      dims.h,
      drag.ratio,
    );
    setCrop(nextRect);
  };

  const handlePointerUp = () => {
    dragStartRef.current = null;
  };

  const buildCroppedFile = async (): Promise<{ blob: Blob; filename: string } | null> => {
    if (!file || !dims) return null;
    const cachedImg = decodedImgRef.current;
    let loadedUrl: string | null = null;
    try {
      const imgSource = cachedImg ?? (await loadImageFromFile(file)).img;
      if (!cachedImg && imgSource.src.startsWith('blob:')) {
        loadedUrl = imgSource.src;
      }
      const canvas = document.createElement('canvas');
      canvas.width = crop.w;
      canvas.height = crop.h;
      const ctx = canvas.getContext('2d');
      if (!ctx) throw new Error('Canvas 2D context is unavailable.');
      if (format === 'image/jpeg') {
        ctx.fillStyle = '#ffffff';
        ctx.fillRect(0, 0, canvas.width, canvas.height);
      }
      ctx.imageSmoothingEnabled = true;
      ctx.imageSmoothingQuality = 'high';
      ctx.drawImage(
        imgSource,
        crop.x,
        crop.y,
        crop.w,
        crop.h,
        0,
        0,
        crop.w,
        crop.h,
      );
      const blob = await canvasToBlob(canvas, format, 0.92);
      const ext =
        format === 'image/jpeg' ? 'jpg' : format === 'image/webp' ? 'webp' : 'png';
      const outName = sanitizeOutputFilename(
        `${sanitizeBaseName(file.name)}-cropped`,
        ext,
      );
      return { blob, filename: outName };
    } finally {
      if (loadedUrl) URL.revokeObjectURL(loadedUrl);
    }
  };

  const handleExport = async () => {
    try {
      const built = await buildCroppedFile();
      if (!built) return;
      downloadBlob(built.blob, built.filename);
      setStatus({
        type: 'success',
        message: `Downloaded ${built.filename} (${crop.w}×${crop.h}px · ${formatBytes(built.blob.size)}).`,
      });
    } catch (err) {
      setStatus({
        type: 'error',
        message: err instanceof Error ? err.message : 'Crop failed.',
      });
    }
  };

  return (
    <div>
      <ToolHeader
        toolId="image-cropper"
        categoryLabel="Image Tools"
        breadcrumbLabel="Image Cropper"
        title="Image Cropper"
        description="Drag the crop frame or corner handles, or use aspect presets (Square, 16:9, Passport, Signature) with live output preview."
        onBack={onBack}
        onReset={resetWorkspace}
        hasContent={Boolean(file)}
      />

      <div className="rounded-xl border border-[#E5E7EB] bg-white p-5 sm:p-6 dark:border-[#23283B] dark:bg-[#131620]">
        <DropZone
          accept="image/png,image/jpeg,image/webp,image/bmp,image/gif,image/svg+xml"
          compact={Boolean(file)}
          title="Drop an image to crop"
          subtitle="JPG, PNG, WebP, BMP, GIF, or SVG · Zero uploads"
          buttonText={file ? 'Replace image' : 'Select image'}
          onFiles={handleFiles}
        />

        {file && dims && imgUrl && (
          <div className="mt-5 grid gap-5 lg:grid-cols-12">
            <div className="lg:col-span-7">
              <div className="mb-2 flex items-center justify-between text-[12px] text-[#667085] dark:text-[#A1AAC0]">
                <span>Drag frame or corners to crop</span>
                <span className="tabular-meta">
                  Image: {dims.w}×{dims.h}px · Crop: {crop.w}×{crop.h}px
                </span>
              </div>
              <div className="relative flex items-center justify-center overflow-hidden rounded-lg border border-[#E5E7EB] bg-[#F7F8FA] p-3 dark:border-[#23283B] dark:bg-[#090B10]">
                <div
                  ref={imgBoxRef}
                  onPointerMove={handlePointerMove}
                  onPointerUp={handlePointerUp}
                  onPointerCancel={handlePointerUp}
                  className="relative inline-block max-h-[400px] touch-none select-none"
                >
                  <img
                    src={imgUrl}
                    alt={file.name}
                    draggable={false}
                    className="block max-h-[380px] max-w-full rounded select-none"
                  />
                  <div
                    onPointerDown={handleBoxPointerDown}
                    title="Drag to move crop area"
                    className="absolute cursor-move touch-none border-2 border-[#5146E5] bg-[#5146E5]/10 shadow-[0_0_0_9999px_rgba(15,23,42,0.45)] dark:border-[#818CF8]"
                    style={{
                      left: `${(crop.x / dims.w) * 100}%`,
                      top: `${(crop.y / dims.h) * 100}%`,
                      width: `${(crop.w / dims.w) * 100}%`,
                      height: `${(crop.h / dims.h) * 100}%`,
                    }}
                  >
                    {(
                      [
                        { id: 'nw', pos: '-top-2.5 -left-2.5 cursor-nwse-resize' },
                        { id: 'ne', pos: '-top-2.5 -right-2.5 cursor-nesw-resize' },
                        { id: 'sw', pos: '-bottom-2.5 -left-2.5 cursor-nesw-resize' },
                        { id: 'se', pos: '-bottom-2.5 -right-2.5 cursor-nwse-resize' },
                      ] as const
                    ).map((h) => (
                      <button
                        key={h.id}
                        type="button"
                        aria-label={`Resize ${h.id} corner`}
                        onPointerDown={(e) => handleCornerPointerDown(h.id, e)}
                        className={`absolute ${h.pos} h-5 w-5 touch-none rounded-full border-2 border-[#5146E5] bg-white shadow dark:border-[#818CF8] dark:bg-[#131620]`}
                      />
                    ))}
                  </div>
                </div>
              </div>

              {showLivePreview && livePreviewUrl && (
                <div className="mt-4 rounded-lg border border-[#E5E7EB] bg-[#F7F8FA] p-3 dark:border-[#23283B] dark:bg-[#090B10]">
                  <div className="mb-2 flex items-center justify-between text-[12px]">
                    <span className="inline-flex items-center gap-1.5 font-semibold text-[#172033] dark:text-white">
                      <Eye size={13} /> Live cropped preview
                    </span>
                    <span className="tabular-meta text-[#667085] dark:text-[#A1AAC0]">
                      {crop.w}×{crop.h}px
                    </span>
                  </div>
                  <img
                    src={livePreviewUrl}
                    alt="Cropped output preview"
                    className="mx-auto max-h-44 rounded border border-[#E5E7EB] bg-white object-contain dark:border-[#23283B]"
                  />
                </div>
              )}
            </div>

            <div className="space-y-4 lg:col-span-5">
              <div className="rounded-lg border border-[#E5E7EB] bg-[#F7F8FA] p-4 dark:border-[#23283B] dark:bg-[#090B10]">
                <div className="text-[12px] font-semibold text-[#172033] dark:text-[#E5E7EB]">
                  Aspect ratio presets
                </div>
                <div className="mt-2 flex flex-wrap gap-1.5">
                  {ASPECT_PRESETS.map((p) => (
                    <button
                      key={p.id}
                      type="button"
                      onClick={() => applyPreset(p.id, dims.w, dims.h)}
                      className={`rounded-lg px-2.5 py-1.5 text-[12px] font-medium transition ${
                        presetId === p.id
                          ? 'bg-[#5146E5] text-white'
                          : 'border border-[#E5E7EB] bg-white text-[#172033] hover:bg-[#F1F3F6] dark:border-[#23283B] dark:bg-[#131620] dark:text-[#E5E7EB] dark:hover:bg-[#1B2030]'
                      }`}
                    >
                      {p.label}
                    </button>
                  ))}
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3 rounded-lg border border-[#E5E7EB] bg-[#F7F8FA] p-4 dark:border-[#23283B] dark:bg-[#090B10]">
                {(
                  [
                    { key: 'x', label: 'X offset (px)' },
                    { key: 'y', label: 'Y offset (px)' },
                    { key: 'w', label: 'Width (px)' },
                    { key: 'h', label: 'Height (px)' },
                  ] as const
                ).map((field) => (
                  <label key={field.key}>
                    <span className="block text-[11px] font-semibold text-[#667085] dark:text-[#A1AAC0]">
                      {field.label}
                    </span>
                    <input
                      type="number"
                      min={field.key === 'w' || field.key === 'h' ? 1 : 0}
                      max={
                        field.key === 'x' || field.key === 'w' ? dims.w : dims.h
                      }
                      value={crop[field.key]}
                      onChange={(e) =>
                        updateCropField(field.key, Number(e.target.value))
                      }
                      className="tabular-meta mt-1 w-full rounded-lg border border-[#E5E7EB] bg-white px-2.5 py-1.5 text-[13px] text-[#172033] dark:border-[#23283B] dark:bg-[#131620] dark:text-white"
                    />
                  </label>
                ))}
              </div>

              <label className="block rounded-lg border border-[#E5E7EB] bg-[#F7F8FA] p-4 dark:border-[#23283B] dark:bg-[#090B10]">
                <span className="block text-[12px] font-semibold text-[#172033] dark:text-[#E5E7EB]">
                  Output format
                </span>
                <select
                  value={format}
                  onChange={(e) =>
                    setFormat(
                      e.target.value as 'image/png' | 'image/jpeg' | 'image/webp',
                    )
                  }
                  className="mt-1.5 w-full rounded-lg border border-[#E5E7EB] bg-white px-3 py-2 text-[13px] text-[#172033] dark:border-[#23283B] dark:bg-[#131620] dark:text-white"
                >
                  <option value="image/png">PNG (Lossless)</option>
                  <option value="image/jpeg">JPG</option>
                  <option value="image/webp">WebP</option>
                </select>
              </label>

              <label className="flex cursor-pointer items-center gap-2 text-[12.5px] font-medium text-[#172033] dark:text-[#E5E7EB]">
                <input
                  type="checkbox"
                  checked={showLivePreview}
                  onChange={(e) => setShowLivePreview(e.target.checked)}
                  className="h-4 w-4 accent-[#5146E5]"
                />
                Show live cropped output preview
              </label>

              <button
                type="button"
                onClick={handleExport}
                className="inline-flex w-full items-center justify-center gap-2 rounded-lg bg-[#5146E5] px-5 py-2.5 text-[14px] font-medium text-white transition hover:bg-[#4338CA]"
              >
                <Crop size={16} />
                <Download size={15} />
                Crop &amp; Download
              </button>
            </div>
          </div>
        )}

        {file && dims && (
          <ChainWorkflowBar
            sourceLabel="Image Cropper"
            buildFiles={async () => {
              const built = await buildCroppedFile();
              return built
                ? [
                    new File([built.blob], built.filename, {
                      type: built.blob.type || format,
                    }),
                  ]
                : [];
            }}
            actions={[
              { targetToolId: 'exact-kb-image', label: 'Compress to Exact KB' },
              { targetToolId: 'document-scanner', label: 'Scan & Enhance' },
              { targetToolId: 'image-studio', label: 'Convert / Resize' },
              { targetToolId: 'img-to-pdf', label: 'Create PDF' },
              { targetToolId: 'image-exif-cleaner', label: 'Strip EXIF Metadata' },
            ]}
          />
        )}

        <StatusBanner status={status} />
      </div>
    </div>
  );
};
