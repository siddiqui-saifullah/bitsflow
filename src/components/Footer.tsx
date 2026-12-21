import React from 'react';
import { Lock } from 'lucide-react';
import {
  AppRoute,
  onSpaAnchorClick,
  routeToPath,
} from '../seo/routes';
import { FOUNDER_ORIGIN, GRAWITY_ORIGIN } from '../seo/schema';

export type { AppRoute } from '../seo/routes';

interface FooterProps {
  onNavigate: (route: AppRoute) => void;
}

export const Footer: React.FC<FooterProps> = ({ onNavigate }) => {
  const go = (
    e: React.MouseEvent<HTMLAnchorElement>,
    route: AppRoute,
  ) => {
    onSpaAnchorClick(e, route, (next) => {
      onNavigate(next);
      window.scrollTo({ top: 0, behavior: 'smooth' });
    });
  };

  return (
    <footer className="mt-16 border-t border-[#E5E7EB] bg-white pb-16 md:pb-0 dark:border-[#1E2232] dark:bg-[#0C0E15]">
      <div className="mx-auto max-w-6xl px-4 pt-12 pb-8 sm:px-6">
        <div className="grid gap-8 sm:grid-cols-2 lg:grid-cols-12">
          <div className="lg:col-span-5">
            <a
              href="/"
              onClick={(e) => go(e, { kind: 'home' })}
              className="inline-flex items-center gap-2.5"
            >
              <img
                src="/logo.png"
                alt="BitsFlow"
                className="h-9 w-9 shrink-0 object-contain"
              />
              <div>
                <div className="font-heading text-[16px] font-bold text-[#172033] dark:text-white">
                  BitsFlow
                </div>
                <div className="text-[12px] text-[#667085] dark:text-[#A1AAC0]">
                  Free browser-based utility platform by Grawity
                </div>
              </div>
            </a>
            <p className="mt-3 max-w-sm text-[13px] leading-relaxed text-[#667085] dark:text-[#A1AAC0]">
              A free online utility platform built by{' '}
              <a
                href={`${GRAWITY_ORIGIN}/`}
                target="_blank"
                rel="noopener noreferrer"
                className="font-medium text-[#172033] underline decoration-[#CBD5E1] underline-offset-2 transition hover:text-[#5146E5] dark:text-[#E5E7EB] dark:decoration-[#334155] dark:hover:text-[#818CF8]"
              >
                Grawity
              </a>
              . Designed and developed by{' '}
              <a
                href={`${FOUNDER_ORIGIN}/`}
                target="_blank"
                rel="noopener noreferrer"
                className="font-medium text-[#172033] underline decoration-[#CBD5E1] underline-offset-2 transition hover:text-[#5146E5] dark:text-[#E5E7EB] dark:decoration-[#334155] dark:hover:text-[#818CF8]"
              >
                Saifullah Siddiqui
              </a>
              .
            </p>
          </div>

          <div className="lg:col-span-2">
            <h3 className="text-[13px] font-semibold text-[#172033] dark:text-white">
              PDF &amp; Image
            </h3>
            <ul className="mt-3 space-y-2 text-[13px] text-[#667085] dark:text-[#A1AAC0]">
              <li>
                <a
                  href={routeToPath({ kind: 'tool', toolId: 'merge' })}
                  onClick={(e) => go(e, { kind: 'tool', toolId: 'merge' })}
                  className="transition hover:text-[#5146E5] dark:hover:text-white"
                >
                  Merge PDF
                </a>
              </li>
              <li>
                <a
                  href={routeToPath({ kind: 'tool', toolId: 'split' })}
                  onClick={(e) => go(e, { kind: 'tool', toolId: 'split' })}
                  className="transition hover:text-[#5146E5] dark:hover:text-white"
                >
                  Split PDF
                </a>
              </li>
              <li>
                <a
                  href={routeToPath({ kind: 'tool', toolId: 'exact-kb-image' })}
                  onClick={(e) =>
                    go(e, { kind: 'tool', toolId: 'exact-kb-image' })
                  }
                  className="transition hover:text-[#5146E5] dark:hover:text-white"
                >
                  Exact KB Compressor
                </a>
              </li>
              <li>
                <a
                  href={routeToPath({ kind: 'tool', toolId: 'image-cropper' })}
                  onClick={(e) =>
                    go(e, { kind: 'tool', toolId: 'image-cropper' })
                  }
                  className="transition hover:text-[#5146E5] dark:hover:text-white"
                >
                  Image Cropper
                </a>
              </li>
            </ul>
          </div>

          <div className="lg:col-span-2">
            <h3 className="text-[13px] font-semibold text-[#172033] dark:text-white">
              Dev, Security &amp; Calc
            </h3>
            <ul className="mt-3 space-y-2 text-[13px] text-[#667085] dark:text-[#A1AAC0]">
              <li>
                <a
                  href={routeToPath({ kind: 'tool', toolId: 'json-toolkit' })}
                  onClick={(e) =>
                    go(e, { kind: 'tool', toolId: 'json-toolkit' })
                  }
                  className="transition hover:text-[#5146E5] dark:hover:text-white"
                >
                  JSON Formatter &amp; TS
                </a>
              </li>
              <li>
                <a
                  href={routeToPath({ kind: 'tool', toolId: 'zip-toolkit' })}
                  onClick={(e) =>
                    go(e, { kind: 'tool', toolId: 'zip-toolkit' })
                  }
                  className="transition hover:text-[#5146E5] dark:hover:text-white"
                >
                  ZIP Safe Extractor
                </a>
              </li>
              <li>
                <a
                  href={routeToPath({ kind: 'tool', toolId: 'aes-file-vault' })}
                  onClick={(e) =>
                    go(e, { kind: 'tool', toolId: 'aes-file-vault' })
                  }
                  className="transition hover:text-[#5146E5] dark:hover:text-white"
                >
                  AES-256 File Vault
                </a>
              </li>
              <li>
                <a
                  href={routeToPath({
                    kind: 'tool',
                    toolId: 'invoice-generator',
                  })}
                  onClick={(e) =>
                    go(e, { kind: 'tool', toolId: 'invoice-generator' })
                  }
                  className="transition hover:text-[#5146E5] dark:hover:text-white"
                >
                  PDF Invoice Generator
                </a>
              </li>
            </ul>
          </div>

          <div className="lg:col-span-3">
            <h3 className="text-[13px] font-semibold text-[#172033] dark:text-white">
              Company &amp; Trust
            </h3>
            <ul className="mt-3 space-y-2 text-[13px] text-[#667085] dark:text-[#A1AAC0]">
              <li>
                <a
                  href={routeToPath({ kind: 'directory', filter: 'all' })}
                  onClick={(e) => go(e, { kind: 'directory', filter: 'all' })}
                  className="transition hover:text-[#5146E5] dark:hover:text-white"
                >
                  All Tools Directory
                </a>
              </li>
              <li>
                <a
                  href={routeToPath({ kind: 'guides' })}
                  onClick={(e) => go(e, { kind: 'guides' })}
                  className="transition hover:text-[#5146E5] dark:hover:text-white"
                >
                  Guides &amp; Tutorials
                </a>
              </li>
              <li>
                <a
                  href={routeToPath({ kind: 'about' })}
                  onClick={(e) => go(e, { kind: 'about' })}
                  className="transition hover:text-[#5146E5] dark:hover:text-white"
                >
                  About BitsFlow
                </a>
              </li>
              <li>
                <a
                  href={routeToPath({ kind: 'about-grawity' })}
                  onClick={(e) => go(e, { kind: 'about-grawity' })}
                  className="transition hover:text-[#5146E5] dark:hover:text-white"
                >
                  Built by Grawity
                </a>
              </li>
              <li>
                <a
                  href={routeToPath({ kind: 'founder' })}
                  onClick={(e) => go(e, { kind: 'founder' })}
                  className="transition hover:text-[#5146E5] dark:hover:text-white"
                >
                  Founder (Saifullah Siddiqui)
                </a>
              </li>
              <li>
                <a
                  href={routeToPath({ kind: 'security' })}
                  onClick={(e) => go(e, { kind: 'security' })}
                  className="transition hover:text-[#5146E5] dark:hover:text-white"
                >
                  Security &amp; Processing
                </a>
              </li>
            </ul>
          </div>
        </div>
      </div>

      {/* Centered Legal Bar + Tagline + Oversized Cropped Brand Wordmark */}
      <div className="border-t border-[#E5E7EB] dark:border-[#1E293B]">
        <div className="mx-auto flex max-w-6xl flex-wrap items-center justify-center gap-x-4 gap-y-2 px-4 pt-5 pb-2 text-[13px] text-[#667085] sm:px-6 dark:text-[#A1AAC0]">
          <a
            href={routeToPath({ kind: 'privacy' })}
            onClick={(e) => go(e, { kind: 'privacy' })}
            title="100% Client-Side Privacy"
            aria-label="Privacy Policy"
            className="inline-flex items-center gap-1.5 transition hover:text-[#172033] dark:hover:text-white"
          >
            <Lock size={14} />
            <span>Privacy</span>
          </a>
          <span aria-hidden="true" className="text-[#CBD5E1] dark:text-[#334155]">
            ·
          </span>
          <a
            href={routeToPath({ kind: 'terms' })}
            onClick={(e) => go(e, { kind: 'terms' })}
            className="transition hover:text-[#172033] dark:hover:text-white"
          >
            Terms
          </a>
          <span aria-hidden="true" className="text-[#CBD5E1] dark:text-[#334155]">
            ·
          </span>
          <a
            href={routeToPath({ kind: 'contact' })}
            onClick={(e) => go(e, { kind: 'contact' })}
            className="transition hover:text-[#172033] dark:hover:text-white"
          >
            Contact
          </a>
          <span aria-hidden="true" className="text-[#CBD5E1] dark:text-[#334155]">
            ·
          </span>
          <span>
            © 2026 BitsFlow by{' '}
            <a
              href={`${GRAWITY_ORIGIN}/`}
              target="_blank"
              rel="noopener noreferrer"
              className="font-medium text-[#172033] underline decoration-[#CBD5E1] underline-offset-4 transition hover:text-[#5146E5] hover:decoration-[#5146E5] dark:text-[#E5E7EB] dark:decoration-[#334155] dark:hover:text-[#818CF8] dark:hover:decoration-[#818CF8]"
            >
              Grawity
            </a>
            . Built by{' '}
            <a
              href={`${FOUNDER_ORIGIN}/`}
              target="_blank"
              rel="noopener noreferrer"
              className="font-medium text-[#172033] underline decoration-[#CBD5E1] underline-offset-4 transition hover:text-[#5146E5] hover:decoration-[#5146E5] dark:text-[#E5E7EB] dark:decoration-[#334155] dark:hover:text-[#818CF8] dark:hover:decoration-[#818CF8]"
            >
              Saifullah Siddiqui
            </a>
            .
          </span>
        </div>

        <p className="font-heading px-4 pb-3 text-center text-[13px] font-semibold tracking-wide text-[#5146E5] sm:text-[14px] dark:text-[#818CF8]">
          Your files. Your device. Your privacy.
        </p>

        <div
          aria-hidden="true"
          className="overflow-hidden px-1 pt-2 sm:px-3 select-none pointer-events-none"
        >
          <div className="font-heading mx-auto max-w-6xl text-center text-[clamp(4.4rem,20.2vw,12.5rem)] font-black uppercase leading-[0.8] tracking-[-0.05em] bg-gradient-to-b from-[#172033]/24 via-[#172033]/12 to-transparent bg-clip-text text-transparent -mb-1.5 sm:-mb-4 md:-mb-6 dark:from-white/22 dark:via-white/10 dark:to-transparent">
            BITSFLOW
          </div>
        </div>
      </div>
    </footer>
  );
};
