import React from 'react';
import {
  Archive,
  ArrowLeft,
  ArrowRight,
  Braces,
  Building2,
  Calculator,
  CheckCircle2,
  ExternalLink,
  FileText,
  Image as ImageIcon,
  Layers,
  ShieldCheck,
  Sparkles,
  User,
} from 'lucide-react';
import { AppRoute, onSpaAnchorClick, routeToPath } from '../seo/routes';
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

const WorkspaceHeroIllustration: React.FC = () => (
  <svg
    viewBox="0 0 360 240"
    role="img"
    aria-label="Illustration of PDF, image, developer, text, and file utilities running inside a single browser workspace"
    className="h-auto w-full max-w-[340px]"
  >
    <defs>
      <linearGradient id="bfHeroGrad" x1="0" y1="0" x2="1" y2="1">
        <stop offset="0%" stopColor="#5146E5" stopOpacity="0.18" />
        <stop offset="100%" stopColor="#15966A" stopOpacity="0.14" />
      </linearGradient>
    </defs>
    <rect
      x="12"
      y="14"
      width="336"
      height="212"
      rx="18"
      fill="url(#bfHeroGrad)"
      className="stroke-[#E5E7EB] dark:stroke-[#253045]"
      strokeWidth="1.5"
    />
    {/* Browser top chrome */}
    <rect
      x="28"
      y="30"
      width="304"
      height="180"
      rx="12"
      className="fill-white stroke-[#E5E7EB] dark:fill-[#090b10] dark:stroke-[#253045]"
      strokeWidth="1.5"
    />
    <circle cx="46" cy="46" r="4" fill="#F87171" />
    <circle cx="60" cy="46" r="4" fill="#FBBF24" />
    <circle cx="74" cy="46" r="4" fill="#34D399" />
    <rect
      x="94"
      y="40"
      width="150"
      height="12"
      rx="6"
      className="fill-[#F1F3F6] dark:fill-[#1A2234]"
    />

    {/* Floating module cards inside browser */}
    <rect
      x="44"
      y="70"
      width="84"
      height="54"
      rx="9"
      className="fill-[#EEF2FF] stroke-[#C7D2FE] dark:fill-[#1E1B4B]/60 dark:stroke-[#4338CA]"
      strokeWidth="1.25"
    />
    <rect x="54" y="82" width="32" height="8" rx="4" fill="#5146E5" />
    <rect
      x="54"
      y="96"
      width="56"
      height="6"
      rx="3"
      className="fill-[#818CF8]/50"
    />
    <rect
      x="54"
      y="108"
      width="42"
      height="6"
      rx="3"
      className="fill-[#818CF8]/35"
    />

    <rect
      x="138"
      y="70"
      width="84"
      height="54"
      rx="9"
      className="fill-[#ECFDF5] stroke-[#A7F3D0] dark:fill-[#064E3B]/40 dark:stroke-[#10B981]/60"
      strokeWidth="1.25"
    />
    <rect x="148" y="82" width="36" height="8" rx="4" fill="#15966A" />
    <circle cx="164" cy="104" r="10" fill="#15966A" fillOpacity="0.22" />
    <path
      d="M159 107 L164 101 L168 105 L172 100 L176 107 Z"
      fill="#15966A"
    />

    <rect
      x="232"
      y="70"
      width="84"
      height="54"
      rx="9"
      className="fill-[#F7F8FA] stroke-[#E5E7EB] dark:fill-[#1A2234] dark:stroke-[#334155]"
      strokeWidth="1.25"
    />
    <text
      x="244"
      y="92"
      fontSize="11"
      fontWeight="700"
      fontFamily="monospace"
      className="fill-[#5146E5] dark:fill-[#818CF8]"
    >
      {'{ JSON }'}
    </text>
    <rect
      x="244"
      y="100"
      width="56"
      height="6"
      rx="3"
      className="fill-[#CBD5E1] dark:fill-[#475569]"
    />
    <rect
      x="244"
      y="110"
      width="38"
      height="6"
      rx="3"
      className="fill-[#CBD5E1] dark:fill-[#475569]"
    />

    {/* Unified local processing hub bar */}
    <rect
      x="44"
      y="142"
      width="272"
      height="50"
      rx="10"
      className="fill-[#111827] dark:fill-[#161F33]"
    />
    <circle cx="70" cy="167" r="13" fill="#5146E5" />
    <path
      d="M65 167 L69 171 L76 163"
      fill="none"
      stroke="#FFFFFF"
      strokeWidth="2.2"
      strokeLinecap="round"
      strokeLinejoin="round"
    />
    <rect x="94" y="157" width="118" height="8" rx="4" fill="#FFFFFF" fillOpacity="0.9" />
    <rect x="94" y="171" width="84" height="6" rx="3" fill="#34D399" fillOpacity="0.85" />
    <rect
      x="242"
      y="156"
      width="60"
      height="22"
      rx="6"
      fill="#15966A"
      fillOpacity="0.22"
      stroke="#34D399"
      strokeWidth="1"
    />
    <text
      x="272"
      y="170"
      textAnchor="middle"
      fontSize="9.5"
      fontWeight="700"
      fill="#34D399"
    >
      LOCAL
    </text>
  </svg>
);

const LocalPrivacyIllustration: React.FC = () => (
  <svg
    viewBox="0 0 280 190"
    role="img"
    aria-label="Illustration showing local file processing happening inside the user's device boundary"
    className="h-auto w-full max-w-[260px]"
  >
    <rect
      x="12"
      y="16"
      width="176"
      height="158"
      rx="16"
      strokeDasharray="5 4"
      className="fill-[#ECFDF5]/60 stroke-[#15966A] dark:fill-[#064E3B]/20 dark:stroke-[#34D399]"
      strokeWidth="1.5"
    />
    <text
      x="26"
      y="36"
      fontSize="10"
      fontWeight="700"
      className="fill-[#15966A] dark:fill-[#34D399]"
    >
      YOUR BROWSER
    </text>
    {/* File icon */}
    <rect
      x="30"
      y="54"
      width="52"
      height="66"
      rx="8"
      className="fill-white stroke-[#E5E7EB] dark:fill-[#111827] dark:stroke-[#334155]"
      strokeWidth="1.5"
    />
    <rect x="40" y="72" width="32" height="6" rx="3" fill="#5146E5" />
    <rect
      x="40"
      y="84"
      width="24"
      height="5"
      rx="2.5"
      className="fill-[#CBD5E1] dark:fill-[#475569]"
    />
    <rect
      x="40"
      y="95"
      width="28"
      height="5"
      rx="2.5"
      className="fill-[#CBD5E1] dark:fill-[#475569]"
    />
    {/* Shield node */}
    <path
      d="M140 56 L166 66 V92 C166 109 154 121 140 127 C126 121 114 109 114 92 V66 Z"
      className="fill-[#5146E5]"
    />
    <path
      d="M132 91 L138 97 L150 84"
      fill="none"
      stroke="#FFFFFF"
      strokeWidth="2.8"
      strokeLinecap="round"
      strokeLinejoin="round"
    />
    {/* Bidirectional local loop arrow */}
    <path
      d="M88 86 H108"
      fill="none"
      stroke="#15966A"
      strokeWidth="2"
      strokeLinecap="round"
    />
    <rect
      x="30"
      y="138"
      width="140"
      height="22"
      rx="6"
      className="fill-white stroke-[#E5E7EB] dark:fill-[#111827] dark:stroke-[#334155]"
      strokeWidth="1"
    />
    <text
      x="100"
      y="153"
      textAnchor="middle"
      fontSize="9.5"
      fontWeight="600"
      className="fill-[#172033] dark:fill-[#E5E7EB]"
    >
      Zero Server Upload
    </text>

    {/* External server isolated */}
    <circle
      cx="236"
      cy="92"
      r="28"
      className="fill-[#F1F3F6] stroke-[#CBD5E1] dark:fill-[#1A2234] dark:stroke-[#334155]"
      strokeWidth="1.5"
    />
    <rect
      x="222"
      y="80"
      width="28"
      height="9"
      rx="3"
      className="fill-[#94A3B8] dark:fill-[#64748B]"
    />
    <rect
      x="222"
      y="94"
      width="28"
      height="9"
      rx="3"
      className="fill-[#94A3B8] dark:fill-[#64748B]"
    />
    <line
      x1="216"
      y1="72"
      x2="256"
      y2="112"
      stroke="#EF4444"
      strokeWidth="2.5"
      strokeLinecap="round"
    />
    <text
      x="236"
      y="136"
      textAnchor="middle"
      fontSize="9"
      fontWeight="600"
      className="fill-[#667085] dark:fill-[#9CA3AF]"
    >
      External Servers
    </text>
  </svg>
);

const ABOUT_CATEGORIES: {
  title: string;
  description: string;
  route: AppRoute;
  ctaLabel: string;
  icon: React.ReactNode;
}[] = [
  {
    title: 'PDF Tools',
    description:
      'Manage PDF documents with tools to merge, split, compress, rotate, sign, watermark and organize PDF pages.',
    route: { kind: 'directory', filter: 'pdf' },
    ctaLabel: 'Explore PDF Tools',
    icon: <Layers size={19} />,
  },
  {
    title: 'Image Tools',
    description:
      'Compress, resize, crop, convert and manage image files using practical image utilities.',
    route: { kind: 'directory', filter: 'image' },
    ctaLabel: 'Explore Image Tools',
    icon: <ImageIcon size={19} />,
  },
  {
    title: 'Developer Tools',
    description:
      'Simplify everyday development tasks with JSON formatting, JWT decoding, Base64 encoding, regex testing, code comparison and other developer utilities.',
    route: { kind: 'directory', filter: 'developer' },
    ctaLabel: 'Explore Developer Tools',
    icon: <Braces size={19} />,
  },
  {
    title: 'Text Tools',
    description:
      'Clean, compare, format and analyze text with word counters, case converters, duplicate-line removers and Markdown tools.',
    route: { kind: 'directory', filter: 'text' },
    ctaLabel: 'Explore Text Tools',
    icon: <FileText size={19} />,
  },
  {
    title: 'File & Data Tools',
    description:
      'Work with ZIP archives, CSV files and other supported file formats using file and data utilities.',
    route: { kind: 'directory', filter: 'files' },
    ctaLabel: 'Explore File Tools',
    icon: <Archive size={19} />,
  },
  {
    title: 'Security & Privacy Tools',
    description:
      'Access utilities for password-strength estimation, text redaction and supported browser-based encryption workflows.',
    route: { kind: 'directory', filter: 'security' },
    ctaLabel: 'Explore Security Tools',
    icon: <ShieldCheck size={19} />,
  },
  {
    title: 'Calculators & Productivity Tools',
    description:
      'Calculate GST, EMI, SIP estimates, attendance and other everyday values. Organize tasks, manage focus sessions and split group expenses.',
    route: { kind: 'directory', filter: 'calculators' },
    ctaLabel: 'Explore Calculators & Productivity',
    icon: <Calculator size={19} />,
  },
];

export const AboutPage: React.FC<AboutPageProps> = ({
  onBack,
  onOpenPrivacy,
  onNavigate,
}) => {
  const go = (e: React.MouseEvent<HTMLAnchorElement>, route: AppRoute) => {
    if (onNavigate) {
      onSpaAnchorClick(e, route, onNavigate);
      return;
    }
    e.preventDefault();
    if (route.kind === 'privacy') onOpenPrivacy();
    else onBack();
  };

  return (
    <div className="mx-auto max-w-5xl space-y-8">
      <a
        href="/"
        onClick={(e) => go(e, { kind: 'home' })}
        className="inline-flex items-center gap-1.5 rounded-lg border border-[#E5E7EB] bg-white px-3 py-1.5 text-[13px] font-medium text-[#172033] transition hover:bg-[#F7F8FA] dark:border-[#23283B] dark:bg-[#131620] dark:text-[#E5E7EB] dark:hover:bg-[#1B2030]"
      >
        <ArrowLeft size={15} />
        Back to workspace
      </a>

      {/* 1. Hero Section */}
      <section className="rounded-xl border border-[#E5E7EB] bg-white p-6 sm:p-8 dark:border-[#23283B] dark:bg-[#131620]">
        <div className="grid items-center gap-8 lg:grid-cols-12">
          <div className="lg:col-span-7">
            <div className="inline-flex items-center gap-2.5 rounded-full border border-[#E5E7EB] bg-[#F7F8FA] px-3 py-1 text-[12px] font-semibold text-[#5146E5] dark:border-[#23283B] dark:bg-[#090B10] dark:text-[#818CF8]">
              <img
                src="/logo.png"
                alt="BitsFlow"
                className="h-4 w-4 object-contain"
              />
              BitsFlow by Grawity
            </div>

            <h1 className="font-heading mt-3 text-[30px] font-bold tracking-tight text-[#172033] sm:text-[36px] dark:text-white">
              About BitsFlow
            </h1>
            <h2 className="font-heading mt-2 text-[18px] font-semibold text-[#5146E5] sm:text-[20px] dark:text-[#818CF8]">
              One Platform. Tools for Everyday Digital Tasks.
            </h2>

            <div className="mt-4 space-y-3 text-[14.5px] leading-relaxed text-[#667085] dark:text-[#A1AAC0]">
              <p>
                BitsFlow is a free online utility platform that brings together
                PDF tools, image tools, developer utilities, text tools, file
                management tools, security utilities, calculators and
                productivity tools in one place.
              </p>
              <p>
                Whether you need to merge PDF files, compress images, format
                JSON, convert data, calculate everyday values or simplify
                routine digital tasks, BitsFlow provides practical tools through
                a simple and accessible interface.
              </p>
              <p>
                Our goal is to make useful digital utilities easier to find,
                easier to use and accessible without unnecessary complexity.
              </p>
            </div>
          </div>

          <div className="flex justify-center lg:col-span-5">
            <WorkspaceHeroIllustration />
          </div>
        </div>
      </section>

      {/* 2. Tool Categories — 7 Category Cards */}
      <section className="rounded-xl border border-[#E5E7EB] bg-white p-6 sm:p-8 dark:border-[#23283B] dark:bg-[#131620]">
        <div className="max-w-2xl">
          <h2 className="font-heading text-[22px] font-bold tracking-tight text-[#172033] sm:text-[24px] dark:text-white">
            What Can You Do with BitsFlow?
          </h2>
          <p className="mt-1.5 text-[14px] text-[#667085] dark:text-[#A1AAC0]">
            BitsFlow brings different categories of online tools together in one
            workspace.
          </p>
        </div>

        <div className="mt-6 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {ABOUT_CATEGORIES.map((cat) => (
            <a
              key={cat.title}
              href={routeToPath(cat.route)}
              onClick={(e) => go(e, cat.route)}
              className="group flex flex-col justify-between rounded-xl border border-[#E5E7EB] bg-[#F7F8FA] p-5 transition-[transform,border-color,background-color] duration-150 ease-out hover:-translate-y-0.5 hover:border-[#5146E5]/70 hover:bg-white active:translate-y-0 active:scale-[0.99] dark:border-[#272D42] dark:bg-[#181B27] dark:hover:border-[#6366F1]/75 dark:hover:bg-[#1F2435]"
            >
              <div>
                <div className="grid h-10 w-10 place-items-center rounded-lg border border-[#E5E7EB] bg-white text-[#5146E5] transition-transform duration-200 group-hover:scale-105 dark:border-[#6366F1]/25 dark:bg-[#6366F1]/12 dark:text-[#A5B4FC]">
                  {cat.icon}
                </div>
                <h3 className="font-heading mt-3.5 text-[16px] font-semibold text-[#172033] group-hover:text-[#5146E5] dark:text-white dark:group-hover:text-[#818CF8]">
                  {cat.title}
                </h3>
                <p className="mt-1.5 text-[13px] leading-relaxed text-[#667085] dark:text-[#A1AAC0]">
                  {cat.description}
                </p>
              </div>
              <div className="mt-4 inline-flex items-center gap-1.5 text-[12.5px] font-semibold text-[#5146E5] dark:text-[#818CF8]">
                <span>{cat.ctaLabel}</span>
                <ArrowRight
                  size={13}
                  className="transition-transform group-hover:translate-x-0.5"
                />
              </div>
            </a>
          ))}
        </div>
      </section>

      {/* 3. Our Purpose & 4. Privacy Side-by-Side */}
      <div className="grid gap-6 lg:grid-cols-12">
        {/* 3. Our Purpose */}
        <section className="rounded-xl border border-[#E5E7EB] bg-white p-6 sm:p-7 lg:col-span-5 dark:border-[#23283B] dark:bg-[#131620]">
          <div className="inline-flex items-center gap-1.5 text-[12px] font-semibold uppercase tracking-wider text-[#5146E5] dark:text-[#818CF8]">
            <Sparkles size={14} />
            Our Purpose
          </div>
          <h2 className="font-heading mt-2 text-[21px] font-bold text-[#172033] dark:text-white">
            Free Tools, Without Unnecessary Barriers
          </h2>
          <p className="mt-2 text-[13.5px] text-[#667085] dark:text-[#A1AAC0]">
            BitsFlow is designed to make everyday digital tasks accessible.
          </p>
          <ul className="mt-4 space-y-2.5 text-[13.5px] text-[#172033] dark:text-[#E5E7EB]">
            {[
              'Free access to the available tools.',
              'No account required for supported tools.',
              'Simple and straightforward interfaces.',
              'Useful utilities gathered in one platform.',
              'No unnecessary subscription barriers.',
            ].map((item) => (
              <li key={item} className="flex items-start gap-2.5">
                <CheckCircle2
                  size={16}
                  className="mt-0.5 shrink-0 text-[#15966A]"
                />
                <span>{item}</span>
              </li>
            ))}
          </ul>
        </section>

        {/* 4. Privacy */}
        <section className="rounded-xl border border-[#E5E7EB] bg-white p-6 sm:p-7 lg:col-span-7 dark:border-[#23283B] dark:bg-[#131620]">
          <div className="grid items-center gap-5 sm:grid-cols-12">
            <div className="sm:col-span-7">
              <div className="inline-flex items-center gap-1.5 text-[12px] font-semibold uppercase tracking-wider text-[#15966A]">
                <ShieldCheck size={14} />
                Privacy &amp; Processing
              </div>
              <h2 className="font-heading mt-2 text-[21px] font-bold text-[#172033] dark:text-white">
                Privacy-Conscious by Design
              </h2>
              <div className="mt-2.5 space-y-2.5 text-[13.5px] leading-relaxed text-[#667085] dark:text-[#A1AAC0]">
                <p>
                  Your files and personal information deserve careful handling.
                </p>
                <p>
                  Many BitsFlow utilities process files directly in your browser
                  using client-side technologies. For these tools, files do not
                  need to be uploaded to a BitsFlow processing server.
                </p>
                <p>
                  Processing methods may differ between tools. Check the
                  individual tool&apos;s privacy information to understand
                  exactly how your data is handled.
                </p>
                <p>
                  We aim to minimize unnecessary data collection and make
                  file-processing behaviour clear to users.
                </p>
              </div>
              <div className="mt-4 flex flex-wrap gap-3">
                <a
                  href="/privacy"
                  onClick={(e) => go(e, { kind: 'privacy' })}
                  className="text-[13px] font-semibold text-[#5146E5] hover:underline dark:text-[#818CF8]"
                >
                  Privacy Policy →
                </a>
                <a
                  href="/security"
                  onClick={(e) => go(e, { kind: 'security' })}
                  className="text-[13px] font-semibold text-[#5146E5] hover:underline dark:text-[#818CF8]"
                >
                  Security Details →
                </a>
              </div>
            </div>

            <div className="flex justify-center sm:col-span-5">
              <LocalPrivacyIllustration />
            </div>
          </div>
        </section>
      </div>

      {/* 5. Built by Grawity & 6. Created by Saifullah Siddiqui */}
      <div className="grid gap-6 md:grid-cols-2">
        <section className="flex flex-col justify-between rounded-xl border border-[#E5E7EB] bg-white p-6 sm:p-7 dark:border-[#23283B] dark:bg-[#131620]">
          <div>
            <div className="inline-flex items-center gap-1.5 text-[12px] font-semibold uppercase tracking-wider text-[#5146E5] dark:text-[#818CF8]">
              <Building2 size={14} />
              Product Ecosystem
            </div>
            <h2 className="font-heading mt-2 text-[21px] font-bold text-[#172033] dark:text-white">
              Built by Grawity
            </h2>
            <div className="mt-3 space-y-2.5 text-[13.5px] leading-relaxed text-[#667085] dark:text-[#A1AAC0]">
              <p>BitsFlow is part of the Grawity product ecosystem.</p>
              <p>
                Grawity is a software company that develops and manages its own
                portfolio of digital products across different domains. It also
                works with businesses and clients to build custom software,
                websites and web applications tailored to their requirements.
              </p>
              <p>BitsFlow is one of the products developed under Grawity.</p>
            </div>
          </div>
          <div className="mt-5 flex flex-wrap gap-2.5 border-t border-[#E5E7EB] pt-4 dark:border-[#23283B]">
            <a
              href="/about/grawity"
              onClick={(e) => go(e, { kind: 'about-grawity' })}
              className="rounded-lg border border-[#E5E7EB] bg-[#F7F8FA] px-3 py-1.5 text-[12.5px] font-medium text-[#172033] transition hover:border-[#5146E5] dark:border-[#23283B] dark:bg-[#090B10] dark:text-[#E5E7EB] dark:hover:border-[#818CF8] dark:hover:bg-[#1F2538]"
            >
              About Grawity
            </a>
            <a
              href={`${GRAWITY_ORIGIN}/`}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-1.5 rounded-lg border border-[#E5E7EB] bg-[#F7F8FA] px-3 py-1.5 text-[12.5px] font-medium text-[#172033] transition hover:border-[#5146E5] dark:border-[#23283B] dark:bg-[#090B10] dark:text-[#E5E7EB] dark:hover:border-[#818CF8] dark:hover:bg-[#1F2538]"
            >
              Visit grawity.in
              <ExternalLink size={12} />
            </a>
          </div>
        </section>

        <section className="flex flex-col justify-between rounded-xl border border-[#E5E7EB] bg-white p-6 sm:p-7 dark:border-[#23283B] dark:bg-[#131620]">
          <div>
            <div className="inline-flex items-center gap-1.5 text-[12px] font-semibold uppercase tracking-wider text-[#5146E5] dark:text-[#818CF8]">
              <User size={14} />
              Creator Attribution
            </div>
            <h2 className="font-heading mt-2 text-[21px] font-bold text-[#172033] dark:text-white">
              Created by Saifullah Siddiqui
            </h2>
            <div className="mt-3 space-y-2.5 text-[13.5px] leading-relaxed text-[#667085] dark:text-[#A1AAC0]">
              <p>
                BitsFlow was created by Saifullah Siddiqui as part of Grawity.
              </p>
              <p>
                The idea behind BitsFlow is straightforward: bring useful
                digital utilities together in one accessible platform, with an
                emphasis on simplicity, practical functionality and
                privacy-conscious file processing.
              </p>
            </div>
          </div>
          <div className="mt-5 flex flex-wrap gap-2.5 border-t border-[#E5E7EB] pt-4 dark:border-[#23283B]">
            <a
              href="/about/founder"
              onClick={(e) => go(e, { kind: 'founder' })}
              className="rounded-lg border border-[#E5E7EB] bg-[#F7F8FA] px-3 py-1.5 text-[12.5px] font-medium text-[#172033] transition hover:border-[#5146E5] dark:border-[#23283B] dark:bg-[#090B10] dark:text-[#E5E7EB] dark:hover:border-[#818CF8] dark:hover:bg-[#1F2538]"
            >
              Founder Profile
            </a>
            <a
              href={`${FOUNDER_ORIGIN}/`}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-1.5 rounded-lg border border-[#E5E7EB] bg-[#F7F8FA] px-3 py-1.5 text-[12.5px] font-medium text-[#172033] transition hover:border-[#5146E5] dark:border-[#23283B] dark:bg-[#090B10] dark:text-[#E5E7EB] dark:hover:border-[#818CF8] dark:hover:bg-[#1F2538]"
            >
              saifullahsiddiqui.com
              <ExternalLink size={12} />
            </a>
            <a
              href={REPO_URL}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-1.5 rounded-lg border border-[#E5E7EB] bg-[#F7F8FA] px-3 py-1.5 text-[12.5px] font-medium text-[#172033] transition hover:border-[#5146E5] dark:border-[#23283B] dark:bg-[#090B10] dark:text-[#E5E7EB] dark:hover:border-[#818CF8] dark:hover:bg-[#1F2538]"
            >
              GitHub Repository
              <ExternalLink size={12} />
            </a>
          </div>
        </section>
      </div>

      {/* 7. Our Vision + CTA */}
      <section className="rounded-xl border border-[#5146E5]/30 bg-gradient-to-br from-[#EEF2FF] via-white to-[#ECFDF5] p-6 sm:p-8 dark:border-[#4338CA]/50 dark:from-[#1E1B4B]/40 dark:via-[#111827] dark:to-[#064E3B]/25">
        <div className="flex flex-col gap-5 sm:flex-row sm:items-center sm:justify-between">
          <div className="max-w-2xl">
            <h2 className="font-heading text-[21px] font-bold text-[#172033] dark:text-white">
              Our Vision
            </h2>
            <p className="mt-2 text-[14px] leading-relaxed text-[#667085] dark:text-[#A1AAC0]">
              We aim to continuously improve BitsFlow by expanding its
              collection of useful tools, refining existing workflows and
              making everyday digital tasks simpler for individuals, students,
              developers and businesses.
            </p>
            <p className="font-heading mt-3 text-[14.5px] font-bold text-[#172033] dark:text-white">
              BitsFlow — Useful tools. One simple workspace.
            </p>
          </div>

          <div className="flex shrink-0 flex-wrap gap-3">
            <a
              href="/tools"
              onClick={(e) => go(e, { kind: 'directory', filter: 'all' })}
              className="inline-flex items-center gap-2 rounded-lg bg-[#5146E5] px-5 py-3 text-[13.5px] font-semibold text-white shadow-sm transition-all duration-150 hover:-translate-y-0.5 hover:bg-[#4338CA] hover:shadow-md active:translate-y-0 active:scale-[0.98]"
            >
              Explore All Tools
              <ArrowRight size={15} />
            </a>
          </div>
        </div>
      </section>
    </div>
  );
};
