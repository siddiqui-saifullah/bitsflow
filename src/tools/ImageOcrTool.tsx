import React, { useEffect, useState } from 'react';
import {
  Check,
  Copy,
  Download,
  FileText,
  RotateCw,
  ScanText,
  Sparkles,
} from 'lucide-react';
import { DropZone } from '../components/DropZone';
import { StatusBanner, StatusState } from '../components/StatusBanner';
import { ToolHeader } from '../components/ToolHeader';
import {
  CloudAiCapabilities,
  extractTextViaCloudOcr,
  fetchCloudAiCapabilities,
  isCloudAiConfigured,
} from '../utils/aiBackendClient';
import { validateImageFile } from '../utils/fileValidation';
import {
  downloadBlob,
  formatBytes,
  sanitizeBaseName,
  sanitizeOutputFilename,
} from '../utils/format';
import { canvasToBlob, loadImageFromFile } from '../utils/imageUtils';
import { trackToolEvent } from '../utils/toolAnalytics';

interface OcrLangOption {
  code: string;
  label: string;
  hint: string;
}

const OCR_LANGUAGES: OcrLangOption[] = [
  { code: 'eng', label: 'English', hint: 'Printed docs & screenshots' },
  { code: 'hin', label: 'Hindi (हिन्दी)', hint: 'Devanagari documents' },
  { code: 'eng+hin', label: 'English + Hindi', hint: 'Mixed forms & IDs' },
  { code: 'spa', label: 'Spanish', hint: 'Español' },
  { code: 'fra', label: 'French', hint: 'Français' },
  { code: 'deu', label: 'German', hint: 'Deutsch' },
];

export const ImageOcrTool: React.FC<{ onBack: () => void }> = ({ onBack }) => {
  const [file, setFile] = useState<File | null>(null);
  const [previewUrl, setPreviewUrl] = useState<string | null>(null);
  const [dimensions, setDimensions] = useState<{ w: number; h: number } | null>(
    null,
  );
  const [rotation, setRotation] = useState<0 | 90 | 180 | 270>(0);
  const [lang, setLang] = useState<string>('eng');
  const [extractedText, setExtractedText] = useState<string>('');
  const [ocrMeta, setOcrMeta] = useState<{
    confidence: number;
    wordsCount: number;
    processingMs: number;
  } | null>(null);
  const [copied, setCopied] = useState(false);
  const cloudConfigured = isCloudAiConfigured();
  const [cloudCaps, setCloudCaps] = useState<CloudAiCapabilities | null>(null);
  const [checkingCloud, setCheckingCloud] = useState(cloudConfigured);
  const [isProcessing, setIsProcessing] = useState(false);
  const [status, setStatus] = useState<StatusState | null>(null);

  useEffect(() => {
    if (!cloudConfigured) {
      setCheckingCloud(false);
      setCloudCaps(null);
      return;
    }
    const controller = new AbortController();
    setCheckingCloud(true);
    fetchCloudAiCapabilities(controller.signal)
      .then((caps) => setCloudCaps(caps))
      .finally(() => setCheckingCloud(false));
    return () => controller.abort();
  }, [cloudConfigured]);

  useEffect(() => {
    return () => {
      if (previewUrl) URL.revokeObjectURL(previewUrl);
    };
  }, [previewUrl]);

  const handleReset = () => {
    if (previewUrl) URL.revokeObjectURL(previewUrl);
    setFile(null);
    setPreviewUrl(null);
    setDimensions(null);
    setRotation(0);
    setExtractedText('');
    setOcrMeta(null);
    setCopied(false);
    setIsProcessing(false);
    setStatus(null);
  };

  const handleFiles = async (selected: File[] | FileList) => {
    const first = Array.from(selected)[0];
    if (!first) return;
    const validation = await validateImageFile(first);
    if (!validation.valid) {
      setStatus({
        type: 'error',
        message: validation.reason ?? 'Invalid image file.',
      });
      return;
    }

    try {
      const loaded = await loadImageFromFile(first);
      if (previewUrl) URL.revokeObjectURL(previewUrl);
      setFile(first);
      setPreviewUrl(loaded.url);
      setDimensions({ w: loaded.width, h: loaded.height });
      setRotation(0);
      setExtractedText('');
      setOcrMeta(null);
      setCopied(false);
      setStatus(null);
    } catch (e) {
      setStatus({
        type: 'error',
        message:
          e instanceof Error ? e.message : 'Unable to read the selected image.',
      });
    }
  };

  const buildUploadBlob = async (sourceFile: File): Promise<Blob> => {
    if (rotation === 0) return sourceFile;
    const loaded = await loadImageFromFile(sourceFile);
    try {
      const canvas = document.createElement('canvas');
      const swap = rotation === 90 || rotation === 270;
      canvas.width = swap ? loaded.height : loaded.width;
      canvas.height = swap ? loaded.width : loaded.height;
      const ctx = canvas.getContext('2d');
      if (!ctx) return sourceFile;
      ctx.translate(canvas.width / 2, canvas.height / 2);
      ctx.rotate((rotation * Math.PI) / 180);
      ctx.drawImage(loaded.img, -loaded.width / 2, -loaded.height / 2);
      return await canvasToBlob(canvas, 'image/png', 0.96);
    } finally {
      URL.revokeObjectURL(loaded.url);
    }
  };

  const handleRunOcr = async () => {
    if (!file || isProcessing) return;
    trackToolEvent('tool_start', 'image-ocr');
    setIsProcessing(true);
    setStatus({
      type: 'info',
      message: 'Preprocessing image & extracting text via Cloud OCR...',
    });
    try {
      const blob = await buildUploadBlob(file);
      const result = await extractTextViaCloudOcr(blob, lang);
      setExtractedText(result.text);
      setOcrMeta({
        confidence: result.confidence,
        wordsCount: result.wordsCount,
        processingMs: result.processingMs,
      });
      trackToolEvent('tool_success', 'image-ocr');
      if (!result.text) {
        setStatus({
          type: 'warning',
          message:
            'No readable text detected. Try rotating the image upright or switching the language preset.',
        });
      } else {
        setStatus({
          type: 'success',
          message: `Extracted ${result.wordsCount} words (${result.confidence}% confidence) in ${Math.max(1, Math.round(result.processingMs))} ms.`,
        });
      }
    } catch (e) {
      trackToolEvent('tool_error', 'image-ocr');
      const msg =
        e instanceof Error ? e.message : 'OCR service request failed.';
      setStatus({
        type: 'error',
        message: `${msg} Text extraction service is currently unreachable — please try again shortly.`,
      });
    } finally {
      setIsProcessing(false);
    }
  };

  const handleCopy = async () => {
    if (!extractedText) return;
    try {
      await navigator.clipboard.writeText(extractedText);
      setCopied(true);
      setTimeout(() => setCopied(false), 1800);
    } catch {
      setStatus({
        type: 'error',
        message:
          'Clipboard permission denied. Select and copy the text box manually.',
      });
    }
  };

  const handleDownload = (ext: 'txt' | 'md') => {
    if (!extractedText) return;
    const base = sanitizeBaseName(file?.name ?? 'extracted_text', 'extracted_text');
    const outName = sanitizeOutputFilename(`${base}_ocr.${ext}`, ext, 'extracted');
    const mime =
      ext === 'md'
        ? 'text/markdown;charset=utf-8'
        : 'text/plain;charset=utf-8';
    downloadBlob(new Blob([extractedText], { type: mime }), outName);
  };

  const ocrAvailable = Boolean(cloudCaps?.features.ocr.enabled);

  return (
    <div>
      <ToolHeader
        toolId="image-ocr"
        categoryLabel="Image Tools"
        breadcrumbLabel="Image to Text (OCR)"
        title="Image to Text (OCR)"
        description="Extract editable text from photos, scanned receipts, screenshots, and forms."
        onBack={onBack}
        onReset={handleReset}
        hasContent={Boolean(file || extractedText)}
        processingBadge="cloud"
      />

      {!checkingCloud && !ocrAvailable && (
        <div className="mb-4 flex items-center justify-between gap-2 rounded-xl border border-amber-300 bg-amber-50 px-4 py-3 text-[13px] font-medium text-amber-900 dark:border-amber-800/70 dark:bg-amber-950/30 dark:text-amber-200">
          <span>Image to Text (OCR)</span>
          <span className="shrink-0 rounded bg-amber-200/80 px-2 py-0.5 text-[10.5px] font-semibold uppercase tracking-wide text-amber-900 dark:bg-amber-900/60 dark:text-amber-200">
            Coming Soon
          </span>
        </div>
      )}

      {!file ? (
        <DropZone
          accept="image/png,image/jpeg,image/webp,.png,.jpg,.jpeg,.webp"
          multiple={false}
          title="Drop a photo, receipt, or screenshot to extract text"
          subtitle="Supports JPG, PNG, and WebP · Upright or rotated images processed without storage"
          buttonText="Choose image"
          onFiles={handleFiles}
        />
      ) : (
        <div className="space-y-5">
          <div className="rounded-xl border border-[#E5E7EB] bg-white p-5 dark:border-[#23283B] dark:bg-[#131620]">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <div className="text-[14px] font-semibold text-[#172033] dark:text-white">
                  {file.name}
                </div>
                <div className="tabular-meta mt-0.5 text-[12px] text-[#667085] dark:text-[#A1AAC0]">
                  {formatBytes(file.size)}
                  {dimensions ? ` · ${dimensions.w}×${dimensions.h} px` : ''}
                  {rotation ? ` · Rotated ${rotation}°` : ''}
                </div>
              </div>

              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  onClick={() =>
                    setRotation((r) => ((r + 90) % 360) as 0 | 90 | 180 | 270)
                  }
                  className="inline-flex items-center gap-1.5 rounded-lg border border-[#E5E7EB] bg-[#F7F8FA] px-3 py-2 text-[12.5px] font-medium text-[#172033] transition hover:border-[#5146E5] dark:border-[#23283B] dark:bg-[#090B10] dark:text-white dark:hover:border-[#818CF8]"
                >
                  <RotateCw size={14} />
                  Rotate 90°
                </button>

                <button
                  type="button"
                  disabled={isProcessing || !ocrAvailable}
                  onClick={handleRunOcr}
                  className="inline-flex items-center gap-1.5 rounded-lg bg-[#5146E5] px-4 py-2 text-[13px] font-semibold text-white transition hover:bg-[#4338CA] disabled:cursor-not-allowed disabled:opacity-60"
                >
                  <ScanText size={15} />
                  {!ocrAvailable
                    ? 'Extract Text (Coming Soon)'
                    : isProcessing
                      ? 'Extracting...'
                      : 'Extract Text'}
                </button>
              </div>
            </div>

            <div className="mt-4 border-t border-[#E5E7EB] pt-4 dark:border-[#23283B]">
              <div className="mb-2 text-[12px] font-semibold text-[#667085] dark:text-[#A1AAC0]">
                Recognition Language
              </div>
              <div className="flex flex-wrap gap-2">
                {OCR_LANGUAGES.map((opt) => (
                  <button
                    key={opt.code}
                    type="button"
                    onClick={() => setLang(opt.code)}
                    className={`rounded-lg border px-3 py-1.5 text-left text-[12px] transition ${
                      lang === opt.code
                        ? 'border-[#5146E5] bg-[#5146E5]/10 font-semibold text-[#5146E5] dark:border-[#818CF8] dark:bg-[#6366F1]/20 dark:text-[#A5B4FC]'
                        : 'border-[#E5E7EB] bg-[#F7F8FA] text-[#667085] hover:border-[#9CA3AF] dark:border-[#23283B] dark:bg-[#090B10] dark:text-[#A1AAC0] dark:hover:border-[#475569]'
                    }`}
                  >
                    <div>{opt.label}</div>
                    <div className="text-[10.5px] opacity-80">{opt.hint}</div>
                  </button>
                ))}
              </div>
            </div>
          </div>

          <StatusBanner status={status} />

          <div className="grid gap-5 lg:grid-cols-2">
            <div className="rounded-xl border border-[#E5E7EB] bg-white p-4 dark:border-[#23283B] dark:bg-[#131620]">
              <div className="mb-2.5 flex items-center justify-between text-[12.5px] font-semibold text-[#172033] dark:text-white">
                <span>Source Image Preview</span>
                <span className="text-[11px] font-normal text-[#667085] dark:text-[#A1AAC0]">
                  Deleted right after text extraction
                </span>
              </div>
              {previewUrl && (
                <div className="grid min-h-[260px] place-items-center overflow-hidden rounded-lg border border-[#E5E7EB] bg-[#F7F8FA] p-3 dark:border-[#23283B] dark:bg-[#090B10]">
                  <img
                    src={previewUrl}
                    alt={file.name}
                    style={{ transform: `rotate(${rotation}deg)` }}
                    className="max-h-[380px] max-w-full rounded object-contain transition-transform duration-200"
                  />
                </div>
              )}
            </div>

            <div className="flex flex-col rounded-xl border border-[#E5E7EB] bg-white p-4 dark:border-[#23283B] dark:bg-[#131620]">
              <div className="mb-2.5 flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-2 text-[12.5px] font-semibold text-[#172033] dark:text-white">
                  <FileText size={15} className="text-[#5146E5] dark:text-[#818CF8]" />
                  <span>Extracted Text</span>
                  {ocrMeta && (
                    <span className="tabular-meta rounded-md border border-emerald-200 bg-emerald-50 px-2 py-0.5 text-[11px] font-medium text-emerald-700 dark:border-emerald-800/60 dark:bg-emerald-950/30 dark:text-emerald-300">
                      {ocrMeta.wordsCount} words · {ocrMeta.confidence}% conf.
                    </span>
                  )}
                </div>

                <div className="flex items-center gap-1.5">
                  <button
                    type="button"
                    disabled={!extractedText}
                    onClick={handleCopy}
                    className="inline-flex items-center gap-1 rounded-md border border-[#E5E7EB] bg-[#F7F8FA] px-2.5 py-1 text-[11.5px] font-medium text-[#172033] transition hover:border-[#5146E5] disabled:opacity-45 dark:border-[#23283B] dark:bg-[#090B10] dark:text-white dark:hover:border-[#818CF8]"
                  >
                    {copied ? <Check size={13} /> : <Copy size={13} />}
                    {copied ? 'Copied' : 'Copy'}
                  </button>
                  <button
                    type="button"
                    disabled={!extractedText}
                    onClick={() => handleDownload('txt')}
                    className="inline-flex items-center gap-1 rounded-md border border-[#E5E7EB] bg-[#F7F8FA] px-2.5 py-1 text-[11.5px] font-medium text-[#172033] transition hover:border-[#5146E5] disabled:opacity-45 dark:border-[#23283B] dark:bg-[#090B10] dark:text-white dark:hover:border-[#818CF8]"
                  >
                    <Download size={13} />
                    .txt
                  </button>
                  <button
                    type="button"
                    disabled={!extractedText}
                    onClick={() => handleDownload('md')}
                    className="inline-flex items-center gap-1 rounded-md border border-[#E5E7EB] bg-[#F7F8FA] px-2.5 py-1 text-[11.5px] font-medium text-[#172033] transition hover:border-[#5146E5] disabled:opacity-45 dark:border-[#23283B] dark:bg-[#090B10] dark:text-white dark:hover:border-[#818CF8]"
                  >
                    <Sparkles size={13} />
                    .md
                  </button>
                </div>
              </div>

              <textarea
                value={extractedText}
                onChange={(e) => setExtractedText(e.target.value)}
                rows={14}
                placeholder="Click Extract Text above to run OCR and inspect or edit recognized text here..."
                className="flex-1 rounded-lg border border-[#E5E7EB] bg-[#F7F8FA] p-3 text-[13.5px] leading-relaxed text-[#172033] focus:border-[#5146E5] focus:outline-none dark:border-[#23283B] dark:bg-[#090B10] dark:text-[#F3F4F6]"
              />
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
