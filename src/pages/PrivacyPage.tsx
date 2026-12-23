import React from 'react';
import { ArrowLeft, Check, FileWarning, Lock, Shield } from 'lucide-react';
import { WORKSPACE_LIMITS } from '../utils/limits';

interface PrivacyPageProps {
  onBack: () => void;
}

export const PrivacyPage: React.FC<PrivacyPageProps> = ({ onBack }) => {
  return (
    <div className="mx-auto max-w-4xl">
      <button
        type="button"
        onClick={onBack}
        className="mb-5 inline-flex items-center gap-1.5 rounded-lg border border-[#E5E7EB] bg-white px-3 py-1.5 text-[13px] font-medium text-[#172033] transition hover:bg-[#F7F8FA] dark:border-[#23283B] dark:bg-[#131620] dark:text-[#E5E7EB] dark:hover:bg-[#1B2030]"
      >
        <ArrowLeft size={15} />
        Back to workspace
      </button>

      <div className="rounded-xl border border-[#E5E7EB] bg-white p-6 sm:p-8 dark:border-[#23283B] dark:bg-[#131620]">
        <div className="flex items-center gap-2 text-[12px] font-semibold uppercase tracking-wider text-[#5146E5] dark:text-[#818CF8]">
          <Shield size={15} />
          Privacy &amp; Security
        </div>
        <h1 className="font-heading mt-2 text-[28px] font-bold tracking-tight text-[#172033] sm:text-[32px] dark:text-white">
          Your files. Your device. Your privacy.
        </h1>
        <p className="mt-2 text-[14px] leading-relaxed text-[#667085] dark:text-[#A1AAC0]">
          Your files stay on your device. BitsFlow processes supported documents
          and images directly in your browser, without uploading them to
          BitsFlow servers.
        </p>

        <div className="mt-8 grid gap-4 sm:grid-cols-2">
          <div className="rounded-xl border border-[#E5E7EB] bg-[#F7F8FA] p-5 dark:border-[#23283B] dark:bg-[#090B10]">
            <div className="flex items-center gap-2 text-[15px] font-semibold text-[#172033] dark:text-white">
              <Lock size={17} className="text-[#15966A]" />
              How your files are handled
            </div>
            <ul className="mt-3 space-y-2 text-[13px] text-[#667085] dark:text-[#A1AAC0]">
              <li className="flex items-start gap-2">
                <Check size={15} className="mt-0.5 shrink-0 text-[#15966A]" />
                <span>
                  <strong className="text-[#172033] dark:text-white">
                    Local processing:
                  </strong>{' '}
                  All PDF and image tools run directly on your device inside
                  your active browser tab.
                </span>
              </li>
              <li className="flex items-start gap-2">
                <Check size={15} className="mt-0.5 shrink-0 text-[#15966A]" />
                <span>
                  <strong className="text-[#172033] dark:text-white">
                    No file uploads:
                  </strong>{' '}
                  Documents are not sent to BitsFlow servers for processing or
                  storage.
                </span>
              </li>
              <li className="flex items-start gap-2">
                <Check size={15} className="mt-0.5 shrink-0 text-[#15966A]" />
                <span>
                  <strong className="text-[#172033] dark:text-white">
                    No account required:
                  </strong>{' '}
                  Every tool is available without registration, sign-in, or
                  document tracking.
                </span>
              </li>
            </ul>
          </div>

          <div className="rounded-xl border border-[#E5E7EB] bg-[#F7F8FA] p-5 dark:border-[#23283B] dark:bg-[#090B10]">
            <div className="flex items-center gap-2 text-[15px] font-semibold text-[#172033] dark:text-white">
              <FileWarning
                size={17}
                className="text-[#5146E5] dark:text-[#818CF8]"
              />
              Important notes &amp; transparency
            </div>
            <ul className="mt-3 space-y-2 text-[13px] text-[#667085] dark:text-[#A1AAC0]">
              <li>
                <strong className="text-[#172033] dark:text-white">
                  Visual signatures:
                </strong>{' '}
                The Sign PDF tool places a drawn or typed signature image onto
                PDF pages. It is not a certificate-based cryptographic digital
                signature.
              </li>
              <li>
                <strong className="text-[#172033] dark:text-white">
                  Browser preferences:
                </strong>{' '}
                Only your light/dark theme preference and recently opened tool
                shortcuts are saved locally. Document contents and filenames
                are never stored.
              </li>
              <li>
                <strong className="text-[#172033] dark:text-white">
                  Public visit counter:
                </strong>{' '}
                When configured, the homepage fetches and increments a single
                aggregate visit total via Supabase without cookies, tracking
                IDs, filenames, or document data.
              </li>
              <li>
                <strong className="text-[#172033] dark:text-white">
                  AI Background Removal, Watermark Cleanup &amp; OCR:
                </strong>{' '}
                In On-Device mode, photos remain inside your browser. When Cloud AI
                mode is active, images are processed temporarily in memory
                without being written to disk or logged, and are discarded
                immediately after returning the result.
              </li>
              <li>
                <strong className="text-[#172033] dark:text-white">
                  Document metadata:
                </strong>{' '}
                PDFs may contain embedded properties such as author or title.
                Use the Metadata &amp; Flatten tool to review or remove them
                before sharing.
              </li>
            </ul>
          </div>
        </div>

        <div className="mt-6 rounded-xl border border-[#E5E7EB] p-5 dark:border-[#23283B]">
          <h2 className="text-[16px] font-semibold text-[#172033] dark:text-white">
            Supported formats &amp; processing limits
          </h2>
          <p className="mt-1.5 text-[13px] text-[#667085] dark:text-[#A1AAC0]">
            BitsFlow validates uploaded files (PDF, PNG, JPG, WebP, GIF, BMP,
            and SVG) and applies safe browser limits so large files remain
            responsive on your device:
          </p>
          <div className="tabular-meta mt-4 grid grid-cols-2 gap-3 text-[13px] sm:grid-cols-4">
            <div className="rounded-lg bg-[#F7F8FA] p-3 dark:bg-[#090B10]">
              <div className="text-[12px] text-[#667085] dark:text-[#A1AAC0]">
                Max PDF size
              </div>
              <div className="mt-0.5 font-semibold text-[#172033] dark:text-white">
                {Math.round(WORKSPACE_LIMITS.MAX_PDF_BYTES / (1024 * 1024))} MB
              </div>
            </div>
            <div className="rounded-lg bg-[#F7F8FA] p-3 dark:bg-[#090B10]">
              <div className="text-[12px] text-[#667085] dark:text-[#A1AAC0]">
                Max PDF pages
              </div>
              <div className="mt-0.5 font-semibold text-[#172033] dark:text-white">
                {WORKSPACE_LIMITS.MAX_PDF_PAGES} pages
              </div>
            </div>
            <div className="rounded-lg bg-[#F7F8FA] p-3 dark:bg-[#090B10]">
              <div className="text-[12px] text-[#667085] dark:text-[#A1AAC0]">
                Max image size
              </div>
              <div className="mt-0.5 font-semibold text-[#172033] dark:text-white">
                {Math.round(WORKSPACE_LIMITS.MAX_IMAGE_BYTES / (1024 * 1024))} MB
              </div>
            </div>
            <div className="rounded-lg bg-[#F7F8FA] p-3 dark:bg-[#090B10]">
              <div className="text-[12px] text-[#667085] dark:text-[#A1AAC0]">
                Batch ZIP limit
              </div>
              <div className="mt-0.5 font-semibold text-[#172033] dark:text-white">
                {WORKSPACE_LIMITS.MAX_ZIP_ENTRIES} files
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
