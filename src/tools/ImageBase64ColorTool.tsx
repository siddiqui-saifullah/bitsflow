import React, { useEffect, useRef, useState } from 'react';
import { Check, Copy, Pipette } from 'lucide-react';
import { DropZone } from '../components/DropZone';
import { StatusBanner, StatusState } from '../components/StatusBanner';
import { ToolHeader } from '../components/ToolHeader';
import { rgbToHex, rgbToHsl } from '../utils/devTextUtils';
import { validateImageFile } from '../utils/fileValidation';
import { formatBytes } from '../utils/format';
import { loadImageFromFile } from '../utils/imageUtils';
import { useStagedToolFiles } from '../utils/toolChain';

interface PickedColor {
  hex: string;
  rgb: string;
  hsl: string;
}

export const ImageBase64ColorTool: React.FC<{ onBack: () => void }> = ({
  onBack,
}) => {
  const [file, setFile] = useState<File | null>(null);
  const [dataUri, setDataUri] = useState<string>('');
  const [picked, setPicked] = useState<PickedColor | null>(null);
  const [swatches, setSwatches] = useState<string[]>([]);
  const [copiedKey, setCopiedKey] = useState<string | null>(null);
  const [status, setStatus] = useState<StatusState | null>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    return () => {
      // No object URL stored persistently after load
    };
  }, []);

  const resetWorkspace = () => {
    setFile(null);
    setDataUri('');
    setPicked(null);
    setSwatches([]);
    setStatus(null);
  };

  const handleFiles = async (fileList: FileList | File[]) => {
    const f = Array.from(fileList)[0];
    if (!f) return;
    const check = await validateImageFile(f);
    if (!check.valid) {
      setStatus({ type: 'error', message: check.reason || 'Invalid image.' });
      return;
    }

    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string') {
        setDataUri(reader.result);
      }
    };
    reader.readAsDataURL(f);

    let loadedUrl: string | null = null;
    try {
      const loaded = await loadImageFromFile(f);
      loadedUrl = loaded.url;
      setFile(f);
      setPicked(null);
      setSwatches([]);
      setStatus(null);

      requestAnimationFrame(() => {
        const canvas = canvasRef.current;
        if (!canvas) return;
        canvas.width = loaded.width;
        canvas.height = loaded.height;
        const ctx = canvas.getContext('2d');
        if (!ctx) return;
        ctx.drawImage(loaded.img, 0, 0);
      });
    } catch (err) {
      setStatus({
        type: 'error',
        message: err instanceof Error ? err.message : 'Unable to decode image.',
      });
    } finally {
      if (loadedUrl) URL.revokeObjectURL(loadedUrl);
    }
  };

  useStagedToolFiles('image-to-base64', (incoming) => {
    void handleFiles(incoming);
  });

  const pickAt = (e: React.MouseEvent<HTMLCanvasElement>, saveSwatch: boolean) => {
    const canvas = canvasRef.current;
    if (!canvas || !canvas.width || !canvas.height) return;
    const rect = canvas.getBoundingClientRect();
    if (!rect.width || !rect.height) return;
    const scaleX = canvas.width / rect.width;
    const scaleY = canvas.height / rect.height;
    const x = Math.max(0, Math.min(canvas.width - 1, Math.floor((e.clientX - rect.left) * scaleX)));
    const y = Math.max(0, Math.min(canvas.height - 1, Math.floor((e.clientY - rect.top) * scaleY)));
    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    const [r, g, b] = ctx.getImageData(x, y, 1, 1).data;
    const hex = rgbToHex(r, g, b);
    const hsl = rgbToHsl(r, g, b);
    setPicked({
      hex,
      rgb: `rgb(${r}, ${g}, ${b})`,
      hsl: `hsl(${hsl.h}, ${hsl.s}%, ${hsl.l}%)`,
    });
    if (saveSwatch) {
      setSwatches((prev) => [hex, ...prev.filter((c) => c !== hex)].slice(0, 12));
    }
  };

  const copyValue = async (key: string, value: string) => {
    try {
      await navigator.clipboard.writeText(value);
      setCopiedKey(key);
      setTimeout(() => setCopiedKey(null), 1500);
    } catch {
      setStatus({ type: 'warning', message: 'Clipboard access was blocked by the browser.' });
    }
  };

  return (
    <div>
      <ToolHeader
        toolId="image-to-base64"
        categoryLabel="Image Tools"
        breadcrumbLabel="Base64 & Colors"
        title="Image to Base64 & Color Picker"
        description="Click any pixel to pick HEX, RGB, and HSL colors, or copy ready-to-use Base64 Data URI, HTML, and CSS snippets."
        onBack={onBack}
        onReset={resetWorkspace}
        hasContent={Boolean(file)}
      />

      <div className="rounded-xl border border-[#E5E7EB] bg-white p-5 sm:p-6 dark:border-[#23283B] dark:bg-[#131620]">
        <DropZone
          accept="image/png,image/jpeg,image/webp,image/gif,image/bmp,image/svg+xml"
          compact={Boolean(file)}
          title="Drop an image to inspect colors or encode as Base64"
          subtitle="Click anywhere on the image canvas to sample pixels locally"
          buttonText={file ? 'Replace image' : 'Select image'}
          onFiles={handleFiles}
        />

        {file && (
          <div className="mt-5 grid gap-5 lg:grid-cols-12">
            <div className="lg:col-span-7">
              <div className="mb-2 flex items-center justify-between text-[12px] text-[#667085] dark:text-[#A1AAC0]">
                <span className="inline-flex items-center gap-1.5 font-medium">
                  <Pipette size={14} /> Click image to save color swatch
                </span>
                <span className="tabular-meta">
                  {file.name} ({formatBytes(file.size)})
                </span>
              </div>
              <div className="flex max-h-[380px] items-center justify-center overflow-hidden rounded-lg border border-[#E5E7EB] bg-[#F7F8FA] p-3 dark:border-[#23283B] dark:bg-[#090B10]">
                <canvas
                  ref={canvasRef}
                  onPointerMove={(e) => pickAt(e, false)}
                  onClick={(e) => pickAt(e, true)}
                  className="max-h-[350px] max-w-full cursor-crosshair touch-none rounded border border-[#E5E7EB] bg-white dark:border-[#23283B]"
                />
              </div>

              {swatches.length > 0 && (
                <div className="mt-3 flex flex-wrap items-center gap-2">
                  <span className="text-[12px] font-medium text-[#667085] dark:text-[#A1AAC0]">
                    Swatches:
                  </span>
                  {swatches.map((hex) => (
                    <button
                      key={hex}
                      type="button"
                      onClick={() => void copyValue(`swatch-${hex}`, hex)}
                      title={`Copy ${hex}`}
                      className="inline-flex items-center gap-1.5 rounded-md border border-[#E5E7EB] bg-[#F7F8FA] px-2 py-1 text-[11px] font-medium text-[#172033] transition hover:border-[#5146E5] dark:border-[#23283B] dark:bg-[#090B10] dark:text-white dark:hover:border-[#818CF8]"
                    >
                      <span
                        className="h-3.5 w-3.5 rounded-xs border border-black/15"
                        style={{ backgroundColor: hex }}
                      />
                      {copiedKey === `swatch-${hex}` ? 'Copied' : hex}
                    </button>
                  ))}
                </div>
              )}
            </div>

            <div className="space-y-4 lg:col-span-5">
              <div className="rounded-lg border border-[#E5E7EB] bg-[#F7F8FA] p-4 dark:border-[#23283B] dark:bg-[#090B10]">
                <div className="text-[12px] font-semibold text-[#172033] dark:text-white">
                  Sampled pixel color
                </div>
                {picked ? (
                  <div className="mt-3 space-y-2">
                    <div className="flex items-center gap-3">
                      <div
                        className="h-10 w-10 shrink-0 rounded-lg border border-[#E5E7EB] dark:border-[#23283B]"
                        style={{ backgroundColor: picked.hex }}
                      />
                      <div className="tabular-meta text-[13px] font-semibold text-[#172033] dark:text-white">
                        {picked.hex}
                      </div>
                    </div>
                    {[
                      { label: 'HEX', val: picked.hex },
                      { label: 'RGB', val: picked.rgb },
                      { label: 'HSL', val: picked.hsl },
                    ].map((row) => (
                      <div
                        key={row.label}
                        className="flex items-center justify-between rounded-md border border-[#E5E7EB] bg-white px-2.5 py-1.5 text-[12px] dark:border-[#23283B] dark:bg-[#131620]"
                      >
                        <span className="tabular-meta text-[#172033] dark:text-[#E5E7EB]">
                          <strong className="mr-2 text-[#667085] dark:text-[#A1AAC0]">
                            {row.label}
                          </strong>
                          {row.val}
                        </span>
                        <button
                          type="button"
                          onClick={() => void copyValue(row.label, row.val)}
                          className="rounded p-1 text-[#667085] transition hover:bg-[#F7F8FA] hover:text-[#172033] dark:text-[#A1AAC0] dark:hover:bg-[#1B2030] dark:hover:text-white"
                        >
                          {copiedKey === row.label ? <Check size={13} /> : <Copy size={13} />}
                        </button>
                      </div>
                    ))}
                  </div>
                ) : (
                  <p className="mt-2 text-[12px] text-[#667085] dark:text-[#A1AAC0]">
                    Hover or click on the image to inspect pixel colors.
                  </p>
                )}
              </div>

              {dataUri && (
                <div className="rounded-lg border border-[#E5E7EB] bg-[#F7F8FA] p-4 dark:border-[#23283B] dark:bg-[#090B10]">
                  <div className="flex items-center justify-between">
                    <span className="text-[12px] font-semibold text-[#172033] dark:text-white">
                      Base64 Data URI ({formatBytes(dataUri.length)})
                    </span>
                    <div className="flex gap-1.5">
                      <button
                        type="button"
                        onClick={() => void copyValue('uri', dataUri)}
                        className="rounded-md border border-[#E5E7EB] bg-white px-2.5 py-1 text-[11px] font-medium text-[#172033] transition hover:bg-[#F7F8FA] dark:border-[#23283B] dark:bg-[#131620] dark:text-[#E5E7EB] dark:hover:bg-[#1B2030]"
                      >
                        {copiedKey === 'uri' ? 'Copied URI' : 'Copy URI'}
                      </button>
                      <button
                        type="button"
                        onClick={() =>
                          void copyValue(
                            'img',
                            `<img src="${dataUri}" alt="${file.name}" />`,
                          )
                        }
                        className="rounded-md border border-[#E5E7EB] bg-white px-2.5 py-1 text-[11px] font-medium text-[#172033] transition hover:bg-[#F7F8FA] dark:border-[#23283B] dark:bg-[#131620] dark:text-[#E5E7EB] dark:hover:bg-[#1B2030]"
                      >
                        {copiedKey === 'img' ? 'Copied <img>' : 'Copy <img>'}
                      </button>
                    </div>
                  </div>
                  <textarea
                    readOnly
                    rows={5}
                    value={dataUri}
                    aria-label="Base64 Data URI output"
                    className="mt-2 w-full rounded-lg border border-[#E5E7EB] bg-white p-2.5 font-mono text-[11px] text-[#172033] dark:border-[#23283B] dark:bg-[#131620] dark:text-[#E5E7EB]"
                  />
                </div>
              )}
            </div>
          </div>
        )}

        <StatusBanner status={status} />
      </div>
    </div>
  );
};
