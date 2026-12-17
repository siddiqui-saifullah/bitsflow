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

export const ImageCropperTool: React.FC<{ onBack: () => void }> = ({ onBack }) => {
  const [file, setFile] = useState<File | null>(null);
  const [imgUrl, setImgUrl] = useState<string | null>(null);
  const [dims, setDims] = useState<{ w: number; h: number } | null>(null);
  const [crop, setCrop] = useState({ x: 0, y: 0, w: 100, h: 100 });
  const [presetId, setPresetId] = useState('free');
  const [format, setFormat] = useState<'image/png' | 'image/jpeg' | 'image/webp'>('image/png');
  const [livePreviewUrl, setLivePreviewUrl] = useState<string | null>(null);
  const [showLivePreview, setShowLivePreview] = useState(true);
  const [status, setStatus] = useState<StatusState | null>(null);

  const imgBoxRef = useRef<HTMLDivElement>(null);
  const dragStartRef = useRef<{
    clientX: number;
    clientY: number;
    origX: number;
    origY: number;
  } | null>(null);

  useEffect(() => {
    return () => {
      if (imgUrl) URL.revokeObjectURL(imgUrl);
    };
  }, [imgUrl]);

  // Debounced live preview of cropped output
  useEffect(() => {
    if (!file || !dims || !showLivePreview) {
      setLivePreviewUrl(null);
      return;
    }
    let cancelled = false;
    const timer = setTimeout(async () => {
      let loadedUrl: string | null = null;
      try {
        const loaded = await loadImageFromFile(file);
        loadedUrl = loaded.url;
        if (cancelled) return;
        const canvas = document.createElement('canvas');
        canvas.width = crop.w;
        canvas.height = crop.h;
        const ctx = canvas.getContext('2d');
        if (!ctx) return;
        if (format === 'image/jpeg') {
          ctx.fillStyle = '#ffffff';
          ctx.fillRect(0, 0, canvas.width, canvas.height);
        }
        ctx.drawImage(
          loaded.img,
          crop.x,
          crop.y,
          crop.w,
          crop.h,
          0,
          0,
          crop.w,
          crop.h,
        );
        if (!cancelled) {
          setLivePreviewUrl(canvas.toDataURL(format, 0.85));
        }
      } catch {
        // Ignore transient preview error
      } finally {
        if (loadedUrl) URL.revokeObjectURL(loadedUrl);
      }
    }, 120);

    return () => {
      cancelled = true;
      clearTimeout(timer);
    };
  }, [file, dims, crop, format, showLivePreview]);

  const resetWorkspace = () => {
    if (imgUrl) URL.revokeObjectURL(imgUrl);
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

  const updateCropField = (key: 'x' | 'y' | 'w' | 'h', raw: number) => {
    if (!dims) return;
    const val = Math.max(0, Math.round(raw || 0));
    setCrop((prev) => {
      const next = { ...prev, [key]: val };
      next.x = Math.min(next.x, Math.max(0, dims.w - 1));
      next.y = Math.min(next.y, Math.max(0, dims.h - 1));
      next.w = Math.max(1, Math.min(next.w, dims.w - next.x));
      next.h = Math.max(1, Math.min(next.h, dims.h - next.y));
      return next;
    });
  };

  const handlePointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    e.currentTarget.setPointerCapture(e.pointerId);
    dragStartRef.current = {
      clientX: e.clientX,
      clientY: e.clientY,
      origX: crop.x,
      origY: crop.y,
    };
  };

  const handlePointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    if (!dragStartRef.current || !dims || !imgBoxRef.current) return;
    const rect = imgBoxRef.current.getBoundingClientRect();
    if (!rect.width || !rect.height) return;
    const dxPx = ((e.clientX - dragStartRef.current.clientX) / rect.width) * dims.w;
    const dyPx = ((e.clientY - dragStartRef.current.clientY) / rect.height) * dims.h;
    const maxX = Math.max(0, dims.w - crop.w);
    const maxY = Math.max(0, dims.h - crop.h);
    setCrop((prev) => ({
      ...prev,
      x: Math.max(0, Math.min(maxX, Math.round(dragStartRef.current!.origX + dxPx))),
      y: Math.max(0, Math.min(maxY, Math.round(dragStartRef.current!.origY + dyPx))),
    }));
  };

  const handlePointerUp = () => {
    dragStartRef.current = null;
  };

  const buildCroppedFile = async (): Promise<{ blob: Blob; filename: string } | null> => {
    if (!file || !dims) return null;
    let loadedUrl: string | null = null;
    try {
      const loaded = await loadImageFromFile(file);
      loadedUrl = loaded.url;
      const canvas = document.createElement('canvas');
      canvas.width = crop.w;
      canvas.height = crop.h;
      const ctx = canvas.getContext('2d');
      if (!ctx) throw new Error('Canvas 2D context is unavailable.');
      if (format === 'image/jpeg') {
        ctx.fillStyle = '#ffffff';
        ctx.fillRect(0, 0, canvas.width, canvas.height);
      }
      ctx.drawImage(
        loaded.img,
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
        description="Drag the crop frame or use aspect presets (Square, 16:9, Passport, Signature) with live output preview."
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
                <span>Drag the highlighted frame to position</span>
                <span className="tabular-meta">
                  Image: {dims.w}×{dims.h}px · Crop: {crop.w}×{crop.h}px
                </span>
              </div>
              <div className="relative flex items-center justify-center overflow-hidden rounded-lg border border-[#E5E7EB] bg-[#F7F8FA] p-3 dark:border-[#23283B] dark:bg-[#090B10]">
                <div ref={imgBoxRef} className="relative inline-block max-h-[400px]">
                  <img
                    src={imgUrl}
                    alt={file.name}
                    draggable={false}
                    className="block max-h-[380px] max-w-full rounded select-none"
                  />
                  <div
                    onPointerDown={handlePointerDown}
                    onPointerMove={handlePointerMove}
                    onPointerUp={handlePointerUp}
                    onPointerCancel={handlePointerUp}
                    title="Drag to move crop area"
                    className="absolute cursor-move touch-none border-2 border-[#5146E5] bg-[#5146E5]/10 shadow-[0_0_0_9999px_rgba(15,23,42,0.45)] dark:border-[#818CF8]"
                    style={{
                      left: `${(crop.x / dims.w) * 100}%`,
                      top: `${(crop.y / dims.h) * 100}%`,
                      width: `${(crop.w / dims.w) * 100}%`,
                      height: `${(crop.h / dims.h) * 100}%`,
                    }}
                  />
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
