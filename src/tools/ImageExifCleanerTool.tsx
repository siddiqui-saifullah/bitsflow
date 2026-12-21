import React, { useEffect, useRef, useState } from 'react';
import { Download, Eraser, ShieldCheck } from 'lucide-react';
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
import {
  canvasToBlob,
  inspectImageMetadataMarkers,
  loadImageFromFile,
} from '../utils/imageUtils';
import { useStagedToolFiles } from '../utils/toolChain';

interface InspectedImage {
  id: string;
  file: File;
  thumbUrl: string;
  format: 'JPEG' | 'PNG' | 'Other';
  markersFound: string[];
  cleanedBlob?: Blob;
  cleanedName?: string;
}

export const ImageExifCleanerTool: React.FC<{ onBack: () => void }> = ({
  onBack,
}) => {
  const [items, setItems] = useState<InspectedImage[]>([]);
  const [busy, setBusy] = useState(false);
  const [status, setStatus] = useState<StatusState | null>(null);
  const itemsRef = useRef<InspectedImage[]>([]);
  itemsRef.current = items;

  useEffect(() => {
    return () => {
      itemsRef.current.forEach((it) => URL.revokeObjectURL(it.thumbUrl));
    };
  }, []);

  const resetWorkspace = () => {
    items.forEach((it) => URL.revokeObjectURL(it.thumbUrl));
    setItems([]);
    setStatus(null);
  };

  const handleFiles = async (fileList: FileList | File[]) => {
    const incoming = Array.from(fileList).slice(0, 30);
    const added: InspectedImage[] = [];
    const errors: string[] = [];

    for (const file of incoming) {
      const check = await validateImageFile(file);
      if (!check.valid) {
        errors.push(check.reason || file.name);
        continue;
      }
      const bytes = new Uint8Array(await file.slice(0, 256 * 1024).arrayBuffer());
      const info = inspectImageMetadataMarkers(bytes);
      added.push({
        id: `${file.name}-${file.lastModified}-${Math.random().toString(36).slice(2, 6)}`,
        file,
        thumbUrl: URL.createObjectURL(file),
        format: info.format,
        markersFound: info.markersFound,
      });
    }

    if (added.length) {
      setItems((prev) => [...prev, ...added]);
      setStatus(
        errors.length
          ? { type: 'warning', message: `Added ${added.length} image(s). Skipped: ${errors.join(' ')}` }
          : null,
      );
    } else if (errors.length) {
      setStatus({ type: 'error', message: errors.join(' ') });
    }
  };

  useStagedToolFiles('image-exif-cleaner', (incoming) => {
    void handleFiles(incoming);
  });

  const handleStripAll = async () => {
    if (!items.length || busy) return;
    setBusy(true);
    setStatus({ type: 'info', message: 'Re-encoding images locally without metadata...' });

    try {
      const next: InspectedImage[] = [];
      for (const item of items) {
        let loadedUrl: string | null = null;
        try {
          const loaded = await loadImageFromFile(item.file);
          loadedUrl = loaded.url;
          const canvas = document.createElement('canvas');
          canvas.width = loaded.width;
          canvas.height = loaded.height;
          const ctx = canvas.getContext('2d');
          if (!ctx) throw new Error('Canvas 2D context unavailable.');
          const outMime =
            item.file.type === 'image/png'
              ? 'image/png'
              : item.file.type === 'image/webp'
                ? 'image/webp'
                : 'image/jpeg';
          if (outMime === 'image/jpeg') {
            ctx.fillStyle = '#ffffff';
            ctx.fillRect(0, 0, canvas.width, canvas.height);
          }
          ctx.drawImage(loaded.img, 0, 0);
          const blob = await canvasToBlob(canvas, outMime, 0.94);
          const ext =
            outMime === 'image/png'
              ? 'png'
              : outMime === 'image/webp'
                ? 'webp'
                : 'jpg';
          const cleanedName = sanitizeOutputFilename(
            `${sanitizeBaseName(item.file.name)}-clean`,
            ext,
          );
          next.push({ ...item, cleanedBlob: blob, cleanedName });
        } finally {
          if (loadedUrl) URL.revokeObjectURL(loadedUrl);
        }
      }
      setItems(next);
      setStatus({
        type: 'success',
        message: `Stripped metadata from ${next.length} image(s). Download cleaned files below.`,
      });
    } catch (err) {
      setStatus({
        type: 'error',
        message: err instanceof Error ? err.message : 'Failed to strip metadata.',
      });
    } finally {
      setBusy(false);
    }
  };

  return (
    <div>
      <ToolHeader
        toolId="image-exif-cleaner"
        categoryLabel="Image Tools"
        breadcrumbLabel="EXIF Remover"
        title="Image EXIF & Metadata Remover"
        description="Inspect JPEG/PNG metadata markers (EXIF, GPS, XMP, text chunks) and export clean images without camera or location data."
        onBack={onBack}
        onReset={resetWorkspace}
        hasContent={items.length > 0}
      />

      <div className="rounded-xl border border-[#E5E7EB] bg-white p-5 sm:p-6 dark:border-[#23283B] dark:bg-[#131620]">
        <DropZone
          accept="image/png,image/jpeg,image/webp,image/bmp"
          multiple
          compact={items.length > 0}
          title="Drop photos to inspect and strip EXIF metadata"
          subtitle="JPG, PNG, WebP · Re-encoded locally via Canvas to remove EXIF, GPS, and camera tags"
          buttonText={items.length ? 'Add more photos' : 'Select photos'}
          onFiles={handleFiles}
        />

        {items.length > 0 && (
          <div className="mt-5 space-y-2.5">
            {items.map((item) => (
              <div
                key={item.id}
                className="flex flex-col justify-between gap-3 rounded-lg border border-[#E5E7EB] bg-[#F7F8FA] p-3.5 sm:flex-row sm:items-center dark:border-[#23283B] dark:bg-[#090B10]"
              >
                <div className="flex min-w-0 items-center gap-3">
                  <img
                    src={item.thumbUrl}
                    alt={item.file.name}
                    className="h-12 w-12 shrink-0 rounded-md border border-[#E5E7EB] bg-white object-cover dark:border-[#23283B] dark:bg-[#131620]"
                  />
                  <div className="min-w-0">
                    <div className="truncate text-[14px] font-medium text-[#172033] dark:text-white">
                      {item.file.name}
                    </div>
                    <div className="tabular-meta mt-0.5 text-[12px] text-[#667085] dark:text-[#A1AAC0]">
                      {item.format} · {formatBytes(item.file.size)} ·{' '}
                      {item.markersFound.length > 0 ? (
                        <span className="font-medium text-amber-700 dark:text-amber-300">
                          Found: {item.markersFound.join(', ')}
                        </span>
                      ) : (
                        <span className="text-[#15966A] dark:text-[#34D399]">
                          No standard EXIF/XMP headers detected
                        </span>
                      )}
                    </div>
                  </div>
                </div>

                {item.cleanedBlob && item.cleanedName ? (
                  <button
                    type="button"
                    onClick={() =>
                      downloadBlob(item.cleanedBlob!, item.cleanedName!)
                    }
                    className="inline-flex shrink-0 items-center gap-1.5 rounded-lg bg-emerald-600 px-3.5 py-1.5 text-[12px] font-medium text-white transition hover:bg-emerald-700"
                  >
                    <Download size={14} />
                    Download ({formatBytes(item.cleanedBlob.size)})
                  </button>
                ) : (
                  <span className="inline-flex shrink-0 items-center gap-1 text-[12px] text-[#667085] dark:text-[#A1AAC0]">
                    <ShieldCheck size={14} /> Ready to strip
                  </span>
                )}
              </div>
            ))}
          </div>
        )}

        <div className="mt-6 flex flex-col items-stretch justify-between gap-3 border-t border-[#E5E7EB] pt-5 sm:flex-row sm:items-center dark:border-[#23283B]">
          <div className="text-[13px] text-[#667085] dark:text-[#A1AAC0]">
            {items.length
              ? `${items.length} image(s) queued for metadata removal.`
              : 'Select one or more photos above.'}
          </div>
          <button
            type="button"
            disabled={!items.length || busy}
            onClick={handleStripAll}
            className="inline-flex items-center justify-center gap-2 rounded-lg bg-[#5146E5] px-5 py-2.5 text-[14px] font-medium text-white transition hover:bg-[#4338CA] disabled:cursor-not-allowed disabled:opacity-45"
          >
            <Eraser size={16} />
            {busy ? 'Cleaning...' : 'Strip Metadata & Prepare Clean Files'}
          </button>
        </div>

        <StatusBanner status={status} />
      </div>
    </div>
  );
};
