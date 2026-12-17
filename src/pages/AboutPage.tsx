import React from 'react';
import {
  ArrowLeft,
  CheckCircle2,
  ExternalLink,
  Layers,
  ShieldCheck,
  Zap,
} from 'lucide-react';
import { AppRoute, onSpaAnchorClick } from '../seo/routes';
import {
  FOUNDER_ORIGIN,
  GRAWITY_ORIGIN,
  REPO_URL,
} from '../seo/schema';

interface AboutPageProps {
  onBack: () => void;
  onOpenPrivacy: () => void;
  onNavigate?: (route: AppRoute) => void;
}

export const AboutPage: React.FC<AboutPageProps> = ({
  onBack,
  onOpenPrivacy,
  onNavigate,
}) => {
  return (
    <div className="mx-auto max-w-4xl">
      <button
        type="button"
        onClick={onBack}
        className="mb-5 inline-flex items-center gap-1.5 rounded-lg border border-[#E5E7EB] bg-white px-3 py-1.5 text-[13px] font-medium text-[#172033] transition hover:bg-[#F7F8FA] dark:border-[#253045] dark:bg-[#111827] dark:text-[#E5E7EB] dark:hover:bg-[#1A2234]"
      >
        <ArrowLeft size={15} />
        Back to workspace
      </button>

      <div className="rounded-xl border border-[#E5E7EB] bg-white p-6 sm:p-8 dark:border-[#253045] dark:bg-[#111827]">
        <div className="flex items-center gap-3.5">
          <img
            src="/logo.png"
            alt="BitsFlow"
            className="h-12 w-12 shrink-0 object-contain"
          />
          <div>
            <div className="text-[12px] font-semibold uppercase tracking-wider text-[#5146E5] dark:text-[#818CF8]">
              BitsFlow by Grawity
            </div>
            <h1 className="font-heading mt-0.5 text-[28px] font-bold tracking-tight text-[#172033] sm:text-[32px] dark:text-white">
              About BitsFlow
            </h1>
          </div>
        </div>
        <p className="mt-2 text-[14px] leading-relaxed text-[#667085] dark:text-[#9CA3AF]">
          BitsFlow is a focused document and image workspace built by Grawity.
          It brings essential PDF and image utilities into one fast, predictable
          interface so you can get work done without sign-ups, clutter, or file
          uploads.
        </p>

        <div className="mt-8 grid gap-4 sm:grid-cols-3">
          <div className="rounded-xl border border-[#E5E7EB] p-4 dark:border-[#253045]">
            <Zap size={20} className="text-[#5146E5] dark:text-[#818CF8]" />
            <h2 className="mt-3 text-[15px] font-semibold text-[#172033] dark:text-white">
              Fast &amp; Predictable
            </h2>
            <p className="mt-1 text-[13px] text-[#667085] dark:text-[#9CA3AF]">
              Instant page previews, keyboard navigation, and consistent tool
              controls with clear progress and predictable downloads.
            </p>
          </div>

          <div className="rounded-xl border border-[#E5E7EB] p-4 dark:border-[#253045]">
            <ShieldCheck size={20} className="text-[#15966A]" />
            <h2 className="mt-3 text-[15px] font-semibold text-[#172033] dark:text-white">
              Privacy-First Processing
            </h2>
            <p className="mt-1 text-[13px] text-[#667085] dark:text-[#9CA3AF]">
              Supported files are processed directly on your device inside your
              browser, without uploading your documents to external servers.
            </p>
          </div>

          <div className="rounded-xl border border-[#E5E7EB] p-4 dark:border-[#253045]">
            <Layers size={20} className="text-[#5146E5] dark:text-[#818CF8]" />
            <h2 className="mt-3 text-[15px] font-semibold text-[#172033] dark:text-white">
              Complete Utility Suite
            </h2>
            <p className="mt-1 text-[13px] text-[#667085] dark:text-[#9CA3AF]">
              Merge, split, compress, rotate, watermark, visually sign, inspect
              metadata, and convert between PDFs and images in one workspace.
            </p>
          </div>
        </div>

        <div className="mt-6 rounded-xl border border-[#E5E7EB] bg-[#F7F8FA] p-5 dark:border-[#253045] dark:bg-[#0B1120]">
          <h2 className="text-[15px] font-semibold text-[#172033] dark:text-white">
            Supported workflows
          </h2>
          <div className="mt-3 grid gap-2 text-[13px] text-[#667085] sm:grid-cols-2 dark:text-[#9CA3AF]">
            <div className="flex items-center gap-2">
              <CheckCircle2 size={15} className="text-[#15966A]" />
              <span>PDF combining, splitting, extraction &amp; page deletion</span>
            </div>
            <div className="flex items-center gap-2">
              <CheckCircle2 size={15} className="text-[#15966A]" />
              <span>Page rotation, reordering &amp; size normalization</span>
            </div>
            <div className="flex items-center gap-2">
              <CheckCircle2 size={15} className="text-[#15966A]" />
              <span>PDF to PNG/JPG/WebP &amp; Images to PDF</span>
            </div>
            <div className="flex items-center gap-2">
              <CheckCircle2 size={15} className="text-[#15966A]" />
              <span>Watermarks, numbering, metadata &amp; batch image optimization</span>
            </div>
          </div>
        </div>

        <div className="mt-6 rounded-xl border border-[#E5E7EB] p-5 dark:border-[#253045]">
          <h2 className="text-[15px] font-semibold text-[#172033] dark:text-white">
            Built by Grawity · Created by Saifullah Siddiqui
          </h2>
          <p className="mt-2 text-[13.5px] leading-relaxed text-[#667085] dark:text-[#9CA3AF]">
            BitsFlow is developed and maintained by{' '}
            <a
              href={`${GRAWITY_ORIGIN}/`}
              target="_blank"
              rel="noopener noreferrer"
              className="font-semibold text-[#5146E5] hover:underline dark:text-[#818CF8]"
            >
              Grawity
            </a>
            , a software and education technology brand founded by{' '}
            <a
              href={`${FOUNDER_ORIGIN}/`}
              target="_blank"
              rel="noopener noreferrer"
              className="font-semibold text-[#5146E5] hover:underline dark:text-[#818CF8]"
            >
              Saifullah Siddiqui
            </a>{' '}
            that also builds custom software for clients on demand. Alongside
            its institutional and custom software solutions, BitsFlow brings 38
            browser-based utilities into one free, accessible workspace.
          </p>
          {onNavigate && (
            <div className="mt-4 flex flex-wrap gap-2.5">
              <a
                href="/about/grawity"
                onClick={(e) =>
                  onSpaAnchorClick(e, { kind: 'about-grawity' }, onNavigate)
                }
                className="rounded-lg border border-[#E5E7EB] bg-[#F7F8FA] px-3 py-1.5 text-[12.5px] font-medium text-[#172033] transition hover:border-[#5146E5] dark:border-[#253045] dark:bg-[#0B1120] dark:text-[#E5E7EB] dark:hover:border-[#818CF8] dark:hover:bg-[#161F33]"
              >
                About Grawity
              </a>
              <a
                href="/about/founder"
                onClick={(e) =>
                  onSpaAnchorClick(e, { kind: 'founder' }, onNavigate)
                }
                className="rounded-lg border border-[#E5E7EB] bg-[#F7F8FA] px-3 py-1.5 text-[12.5px] font-medium text-[#172033] transition hover:border-[#5146E5] dark:border-[#253045] dark:bg-[#0B1120] dark:text-[#E5E7EB] dark:hover:border-[#818CF8] dark:hover:bg-[#161F33]"
              >
                Saifullah Siddiqui (Founder)
              </a>
              <a
                href={REPO_URL}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1 rounded-lg border border-[#E5E7EB] bg-[#F7F8FA] px-3 py-1.5 text-[12.5px] font-medium text-[#172033] transition hover:border-[#5146E5] dark:border-[#253045] dark:bg-[#0B1120] dark:text-[#E5E7EB] dark:hover:border-[#818CF8] dark:hover:bg-[#161F33]"
              >
                GitHub Repository
                <ExternalLink size={12} />
              </a>
            </div>
          )}
        </div>

        <div className="mt-8 flex flex-wrap items-center justify-between gap-3 border-t border-[#E5E7EB] pt-5 dark:border-[#253045]">
          <p className="text-[13px] text-[#667085] dark:text-[#9CA3AF]">
            Review our exact file-handling commitments and processing limits.
          </p>
          <a
            href="/privacy"
            onClick={(e) => {
              e.preventDefault();
              onOpenPrivacy();
            }}
            className="rounded-lg bg-[#5146E5] px-4 py-2 text-[13px] font-medium text-white transition hover:bg-[#4338CA]"
          >
            View Privacy &amp; Security
          </a>
        </div>
      </div>
    </div>
  );
};
