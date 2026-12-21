import React from 'react';
import {
  ArrowLeft,
  ArrowRight,
  BookOpen,
  Building2,
  ExternalLink,
  FileText,
  Lock,
  Mail,
  ShieldCheck,
  User,
} from 'lucide-react';
import { AppRoute, onSpaAnchorClick, routeToPath } from '../seo/routes';
import {
  FOUNDER_ORIGIN,
  GRAWITY_ORIGIN,
  REPO_URL,
} from '../seo/schema';
import { TOOL_CATALOG } from '../types/tools';

interface EntityPageProps {
  onNavigate: (route: AppRoute) => void;
}

const BackToHomeLink: React.FC<EntityPageProps> = ({ onNavigate }) => (
  <a
    href="/"
    onClick={(e) => onSpaAnchorClick(e, { kind: 'home' }, onNavigate)}
    className="mb-5 inline-flex items-center gap-1.5 rounded-lg border border-[#E5E7EB] bg-white px-3 py-1.5 text-[13px] font-medium text-[#172033] transition hover:bg-[#F7F8FA] dark:border-[#23283B] dark:bg-[#131620] dark:text-[#E5E7EB] dark:hover:bg-[#1B2030]"
  >
    <ArrowLeft size={15} />
    Back to BitsFlow workspace
  </a>
);

export const GrawityPage: React.FC<EntityPageProps> = ({ onNavigate }) => (
  <div className="mx-auto max-w-4xl">
    <BackToHomeLink onNavigate={onNavigate} />

    <article className="rounded-xl border border-[#E5E7EB] bg-white p-6 sm:p-8 dark:border-[#23283B] dark:bg-[#131620]">
      <div className="flex items-center gap-2 text-[12px] font-semibold uppercase tracking-wider text-[#5146E5] dark:text-[#818CF8]">
        <Building2 size={15} />
        Parent Brand &amp; Publisher
      </div>
      <h1 className="font-heading mt-2 text-[28px] font-bold tracking-tight text-[#172033] sm:text-[32px] dark:text-white">
        Built by Grawity
      </h1>
      <p className="mt-2 text-[14.5px] leading-relaxed text-[#667085] dark:text-[#A1AAC0]">
        Grawity is a software and education technology brand founded by{' '}
        <a
          href="/about/founder"
          onClick={(e) => onSpaAnchorClick(e, { kind: 'founder' }, onNavigate)}
          className="font-semibold text-[#5146E5] underline-offset-4 hover:underline dark:text-[#818CF8]"
        >
          Saifullah Siddiqui
        </a>
        . Alongside building platforms and digital products for educational
        institutes, teachers, and students, Grawity also builds custom software
        for customers based on their requirements—and publishes{' '}
        <strong className="text-[#172033] dark:text-white">BitsFlow</strong> as a
        free, browser-based utility workspace for everyday document, image,
        developer, and productivity needs.
      </p>

      <div className="mt-6 grid gap-4 sm:grid-cols-2">
        <div className="rounded-xl border border-[#E5E7EB] bg-[#F7F8FA] p-5 dark:border-[#23283B] dark:bg-[#090B10]">
          <h2 className="font-heading text-[16px] font-semibold text-[#172033] dark:text-white">
            Products &amp; Custom Software
          </h2>
          <p className="mt-2 text-[13.5px] leading-relaxed text-[#667085] dark:text-[#A1AAC0]">
            Grawity develops education technology products covering institute
            operations, classrooms, and student tools, and builds custom
            software solutions on client demand tailored to real business and
            workflow needs.
          </p>
          <a
            href={`${GRAWITY_ORIGIN}/`}
            target="_blank"
            rel="noopener noreferrer"
            className="mt-3 inline-flex items-center gap-1.5 text-[13px] font-semibold text-[#5146E5] hover:underline dark:text-[#818CF8]"
          >
            Visit grawity.in
            <ExternalLink size={13} />
          </a>
        </div>

        <div className="rounded-xl border border-[#E5E7EB] bg-[#F7F8FA] p-5 dark:border-[#23283B] dark:bg-[#090B10]">
          <h2 className="font-heading text-[16px] font-semibold text-[#172033] dark:text-white">
            BitsFlow by Grawity
          </h2>
          <p className="mt-2 text-[13.5px] leading-relaxed text-[#667085] dark:text-[#A1AAC0]">
            BitsFlow packages {TOOL_CATALOG.length} essential browser tools—from
            Exact KB photo compression for Indian forms to PDF organization, JSON
            formatting, and GST/CGPA calculators—into one clean workspace.
          </p>
          <a
            href="/tools"
            onClick={(e) =>
              onSpaAnchorClick(
                e,
                { kind: 'directory', filter: 'all' },
                onNavigate,
              )
            }
            className="mt-3 inline-flex items-center gap-1.5 text-[13px] font-semibold text-[#5146E5] hover:underline dark:text-[#818CF8]"
          >
            Browse all {TOOL_CATALOG.length} tools
            <ArrowRight size={13} />
          </a>
        </div>
      </div>

      <div className="mt-6 flex flex-wrap gap-3 border-t border-[#E5E7EB] pt-5 dark:border-[#23283B]">
        <a
          href="/about"
          onClick={(e) => onSpaAnchorClick(e, { kind: 'about' }, onNavigate)}
          className="rounded-lg border border-[#E5E7EB] bg-[#F7F8FA] px-3.5 py-2 text-[13px] font-medium text-[#172033] transition hover:border-[#5146E5] dark:border-[#23283B] dark:bg-[#090B10] dark:text-[#E5E7EB] dark:hover:border-[#818CF8] dark:hover:bg-[#1F2538]"
        >
          About BitsFlow
        </a>
        <a
          href="/about/founder"
          onClick={(e) => onSpaAnchorClick(e, { kind: 'founder' }, onNavigate)}
          className="rounded-lg border border-[#E5E7EB] bg-[#F7F8FA] px-3.5 py-2 text-[13px] font-medium text-[#172033] transition hover:border-[#5146E5] dark:border-[#23283B] dark:bg-[#090B10] dark:text-[#E5E7EB] dark:hover:border-[#818CF8] dark:hover:bg-[#1F2538]"
        >
          About the Founder
        </a>
      </div>
    </article>
  </div>
);

export const FounderPage: React.FC<EntityPageProps> = ({ onNavigate }) => (
  <div className="mx-auto max-w-4xl">
    <BackToHomeLink onNavigate={onNavigate} />

    <article className="rounded-xl border border-[#E5E7EB] bg-white p-6 sm:p-8 dark:border-[#23283B] dark:bg-[#131620]">
      <div className="flex items-center gap-2 text-[12px] font-semibold uppercase tracking-wider text-[#5146E5] dark:text-[#818CF8]">
        <User size={15} />
        Founder &amp; Creator
      </div>
      <h1 className="font-heading mt-2 text-[28px] font-bold tracking-tight text-[#172033] sm:text-[32px] dark:text-white">
        Saifullah Siddiqui
      </h1>
      <p className="mt-2 text-[14.5px] leading-relaxed text-[#667085] dark:text-[#A1AAC0]">
        Saifullah Siddiqui is a software developer, the founder of{' '}
        <a
          href="/about/grawity"
          onClick={(e) =>
            onSpaAnchorClick(e, { kind: 'about-grawity' }, onNavigate)
          }
          className="font-semibold text-[#5146E5] underline-offset-4 hover:underline dark:text-[#818CF8]"
        >
          Grawity
        </a>
        , and the creator of{' '}
        <a
          href="/about"
          onClick={(e) => onSpaAnchorClick(e, { kind: 'about' }, onNavigate)}
          className="font-semibold text-[#5146E5] underline-offset-4 hover:underline dark:text-[#818CF8]"
        >
          BitsFlow
        </a>
        . Through Grawity, he develops education technology products, custom
        on-demand client software, and browser-based utilities.
      </p>

      <div className="mt-6 grid gap-4 sm:grid-cols-3">
        <div className="rounded-xl border border-[#E5E7EB] bg-[#F7F8FA] p-4 dark:border-[#23283B] dark:bg-[#090B10]">
          <div className="text-[12px] font-semibold uppercase tracking-wider text-[#5146E5] dark:text-[#818CF8]">
            Personal Website
          </div>
          <h2 className="mt-1 text-[15px] font-semibold text-[#172033] dark:text-white">
            Portfolio &amp; Projects
          </h2>
          <p className="mt-1 text-[13px] text-[#667085] dark:text-[#A1AAC0]">
            Read engineering work, background, and case studies on Saifullah
            Siddiqui&apos;s personal site.
          </p>
          <a
            href={`${FOUNDER_ORIGIN}/`}
            target="_blank"
            rel="noopener noreferrer"
            className="mt-3 inline-flex items-center gap-1.5 text-[13px] font-semibold text-[#5146E5] hover:underline dark:text-[#818CF8]"
          >
            saifullahsiddiqui.com
            <ExternalLink size={13} />
          </a>
        </div>

        <div className="rounded-xl border border-[#E5E7EB] bg-[#F7F8FA] p-4 dark:border-[#23283B] dark:bg-[#090B10]">
          <div className="text-[12px] font-semibold uppercase tracking-wider text-[#5146E5] dark:text-[#818CF8]">
            Parent Brand
          </div>
          <h2 className="mt-1 text-[15px] font-semibold text-[#172033] dark:text-white">
            Grawity
          </h2>
          <p className="mt-1 text-[13px] text-[#667085] dark:text-[#A1AAC0]">
            Builds education technology products alongside custom software
            solutions for customers on demand.
          </p>
          <a
            href={`${GRAWITY_ORIGIN}/`}
            target="_blank"
            rel="noopener noreferrer"
            className="mt-3 inline-flex items-center gap-1.5 text-[13px] font-semibold text-[#5146E5] hover:underline dark:text-[#818CF8]"
          >
            grawity.in
            <ExternalLink size={13} />
          </a>
        </div>

        <div className="rounded-xl border border-[#E5E7EB] bg-[#F7F8FA] p-4 dark:border-[#23283B] dark:bg-[#090B10]">
          <div className="text-[12px] font-semibold uppercase tracking-wider text-[#5146E5] dark:text-[#818CF8]">
            Source Repository
          </div>
          <h2 className="mt-1 text-[15px] font-semibold text-[#172033] dark:text-white">
            BitsFlow on GitHub
          </h2>
          <p className="mt-1 text-[13px] text-[#667085] dark:text-[#A1AAC0]">
            Public codebase and issue tracker for the BitsFlow React +
            TypeScript + Vite platform.
          </p>
          <a
            href={REPO_URL}
            target="_blank"
            rel="noopener noreferrer"
            className="mt-3 inline-flex items-center gap-1.5 text-[13px] font-semibold text-[#5146E5] hover:underline dark:text-[#818CF8]"
          >
            github.com/siddiqui-saifullah/bitsflow
            <ExternalLink size={13} />
          </a>
        </div>
      </div>
    </article>
  </div>
);

export const SecurityPage: React.FC<EntityPageProps> = ({ onNavigate }) => (
  <div className="mx-auto max-w-4xl">
    <BackToHomeLink onNavigate={onNavigate} />

    <article className="rounded-xl border border-[#E5E7EB] bg-white p-6 sm:p-8 dark:border-[#23283B] dark:bg-[#131620]">
      <div className="flex items-center gap-2 text-[12px] font-semibold uppercase tracking-wider text-[#15966A]">
        <ShieldCheck size={15} />
        Architecture &amp; Responsible Processing
      </div>
      <h1 className="font-heading mt-2 text-[28px] font-bold tracking-tight text-[#172033] sm:text-[32px] dark:text-white">
        Security at BitsFlow
      </h1>
      <p className="mt-2 text-[14px] leading-relaxed text-[#667085] dark:text-[#A1AAC0]">
        BitsFlow executes supported PDF, image, developer, text, archive, and
        encryption workflows strictly on your device inside your browser. Local
        execution protects your privacy in transit, though honest security
        requires knowing what each tool does and does not verify.
      </p>

      <div className="mt-6 grid gap-4 sm:grid-cols-2">
        <div className="rounded-xl border border-[#E5E7EB] bg-[#F7F8FA] p-5 dark:border-[#23283B] dark:bg-[#090B10]">
          <h2 className="flex items-center gap-2 text-[15px] font-semibold text-[#172033] dark:text-white">
            <Lock size={16} className="text-[#15966A]" />
            Browser Security Controls
          </h2>
          <ul className="mt-2.5 space-y-2 text-[13px] text-[#667085] dark:text-[#A1AAC0]">
            <li>
              Strict Content-Security-Policy restricting script, worker, and
              network connections to self-origin.
            </li>
            <li>
              ZIP extractor validates entry names to prevent path traversal (Zip
              Slip) and checks expansion limits.
            </li>
            <li>
              Memory cleanup of object URLs and canvas buffers after processing.
            </li>
          </ul>
        </div>

        <div className="rounded-xl border border-[#E5E7EB] bg-[#F7F8FA] p-5 dark:border-[#23283B] dark:bg-[#090B10]">
          <h2 className="text-[15px] font-semibold text-[#172033] dark:text-white">
            Important Tool Limitations
          </h2>
          <ul className="mt-2.5 space-y-2 text-[13px] text-[#667085] dark:text-[#A1AAC0]">
            <li>
              <strong>JWT Decoder:</strong> Decodes header and payload locally
              only—it does not verify cryptographic signatures.
            </li>
            <li>
              <strong>AES-256-GCM Vault:</strong> Keys are derived locally with
              no escrow; forgotten passphrases cannot be recovered.
            </li>
            <li>
              <strong>Password Checker &amp; Redactor:</strong> Never paste real
              live passwords, and always manually verify redacted documents.
            </li>
          </ul>
        </div>
      </div>

      <div className="mt-6 flex flex-wrap gap-3">
        <a
          href="/privacy"
          onClick={(e) => onSpaAnchorClick(e, { kind: 'privacy' }, onNavigate)}
          className="rounded-lg bg-[#5146E5] px-4 py-2 text-[13px] font-semibold text-white transition hover:bg-[#4338CA]"
        >
          Read Privacy Policy
        </a>
        <a
          href="/contact"
          onClick={(e) => onSpaAnchorClick(e, { kind: 'contact' }, onNavigate)}
          className="rounded-lg border border-[#E5E7EB] px-4 py-2 text-[13px] font-medium text-[#172033] transition hover:bg-[#F7F8FA] dark:border-[#23283B] dark:text-[#E5E7EB] dark:hover:bg-[#1B2030]"
        >
          Report a Security Issue
        </a>
      </div>
    </article>
  </div>
);

export const TermsPage: React.FC<EntityPageProps> = ({ onNavigate }) => (
  <div className="mx-auto max-w-4xl">
    <BackToHomeLink onNavigate={onNavigate} />

    <article className="rounded-xl border border-[#E5E7EB] bg-white p-6 sm:p-8 dark:border-[#23283B] dark:bg-[#131620]">
      <div className="flex items-center gap-2 text-[12px] font-semibold uppercase tracking-wider text-[#5146E5] dark:text-[#818CF8]">
        <FileText size={15} />
        BitsFlow by Grawity
      </div>
      <h1 className="font-heading mt-2 text-[28px] font-bold tracking-tight text-[#172033] sm:text-[32px] dark:text-white">
        Terms of Use
      </h1>
      <div className="mt-4 space-y-4 text-[14px] leading-relaxed text-[#667085] dark:text-[#A1AAC0]">
        <p>
          BitsFlow is provided free of charge by Grawity for lawful everyday
          document, image, developer, text, calculation, and productivity tasks.
        </p>
        <p>
          <strong className="text-[#172033] dark:text-white">
            Verify generated outputs:
          </strong>{' '}
          Always review merged PDFs, compressed images, redacted documents, tax
          or financial calculator estimates, and encrypted `.bfenc` archives
          before deleting originals or submitting official filings.
        </p>
        <p>
          <strong className="text-[#172033] dark:text-white">
            Browser storage &amp; availability:
          </strong>{' '}
          Tools such as local notes or favorites store preferences inside your
          browser&apos;s `localStorage`, which can be cleared by your browser
          settings at any time. BitsFlow does not guarantee permanent cloud
          retention.
        </p>
      </div>
    </article>
  </div>
);

export const ContactPage: React.FC<EntityPageProps> = ({ onNavigate }) => (
  <div className="mx-auto max-w-4xl">
    <BackToHomeLink onNavigate={onNavigate} />

    <article className="rounded-xl border border-[#E5E7EB] bg-white p-6 sm:p-8 dark:border-[#23283B] dark:bg-[#131620]">
      <div className="flex items-center gap-2 text-[12px] font-semibold uppercase tracking-wider text-[#5146E5] dark:text-[#818CF8]">
        <Mail size={15} />
        Support &amp; Feedback
      </div>
      <h1 className="font-heading mt-2 text-[28px] font-bold tracking-tight text-[#172033] sm:text-[32px] dark:text-white">
        Contact BitsFlow
      </h1>
      <p className="mt-2 text-[14px] leading-relaxed text-[#667085] dark:text-[#A1AAC0]">
        BitsFlow is maintained by Grawity and created by Saifullah Siddiqui. You
        can reach the team, report bugs, or suggest new client-side utilities
        through our official channels below.
      </p>

      <div className="mt-6 grid gap-4 sm:grid-cols-3">
        <a
          href={`${REPO_URL}/issues`}
          target="_blank"
          rel="noopener noreferrer"
          className="rounded-xl border border-[#E5E7EB] bg-[#F7F8FA] p-4 transition hover:border-[#5146E5] dark:border-[#23283B] dark:bg-[#090B10] dark:hover:border-[#818CF8] dark:hover:bg-[#1F2538]"
        >
          <div className="text-[14px] font-semibold text-[#172033] dark:text-white">
            GitHub Issues
          </div>
          <p className="mt-1 text-[12.5px] text-[#667085] dark:text-[#A1AAC0]">
            Report bugs, file format issues, or request features publicly.
          </p>
        </a>

        <a
          href={`${GRAWITY_ORIGIN}/`}
          target="_blank"
          rel="noopener noreferrer"
          className="rounded-xl border border-[#E5E7EB] bg-[#F7F8FA] p-4 transition hover:border-[#5146E5] dark:border-[#23283B] dark:bg-[#090B10] dark:hover:border-[#818CF8] dark:hover:bg-[#1F2538]"
        >
          <div className="text-[14px] font-semibold text-[#172033] dark:text-white">
            Grawity Official Site
          </div>
          <p className="mt-1 text-[12.5px] text-[#667085] dark:text-[#A1AAC0]">
            Learn more about Grawity products and institutional support.
          </p>
        </a>

        <a
          href={`${FOUNDER_ORIGIN}/`}
          target="_blank"
          rel="noopener noreferrer"
          className="rounded-xl border border-[#E5E7EB] bg-[#F7F8FA] p-4 transition hover:border-[#5146E5] dark:border-[#23283B] dark:bg-[#090B10] dark:hover:border-[#818CF8] dark:hover:bg-[#1F2538]"
        >
          <div className="text-[14px] font-semibold text-[#172033] dark:text-white">
            Saifullah Siddiqui
          </div>
          <p className="mt-1 text-[12.5px] text-[#667085] dark:text-[#A1AAC0]">
            Connect directly with the creator of BitsFlow and founder of
            Grawity.
          </p>
        </a>
      </div>
    </article>
  </div>
);

const GUIDE_CARDS: {
  title: string;
  summary: string;
  toolId: (typeof TOOL_CATALOG)[number]['id'];
  highlights: string[];
}[] = [
  {
    title: 'How to Merge Multiple PDF Files Cleanly',
    summary:
      'Combine PDF reports, invoices, or application forms in exact order without uploading documents.',
    toolId: 'merge',
    highlights: [
      'Filter custom page ranges per uploaded file before merging.',
      'Drag to reorder files and inspect page previews in one modal.',
      'Optional page-size normalization to A4 or Letter.',
    ],
  },
  {
    title: 'How to Scan Paper Notes & Receipts to Clean PDF',
    summary:
      'Turn angled phone photos into sharp, shadow-free multi-page PDF scans without cloud uploads or watermarks.',
    toolId: 'document-scanner',
    highlights: [
      'Automatic document edge detection with manual 4-corner perspective adjustment.',
      'Switch between Magic Color and Crisp B&W filters to remove shadows.',
    ],
  },
  {
    title: 'How to Create Multi-Page PDFs From Text, Tables & Images',
    summary:
      'Draft formatted notes, reports, or handouts locally with live A4/Letter pagination and instant PDF export.',
    toolId: 'create-pdf',
    highlights: [
      'Mix headings, bullet lists, structured tables, callout boxes, and Markdown paste.',
      'Zero sign-up, zero watermarks, and instant live page preview.',
    ],
  },
  {
    title: 'How to Compress Photos Under 20 KB, 50 KB, or 100 KB',
    summary:
      'Prepare passport photos and scanned signatures to meet strict Indian exam and application portal byte ceilings.',
    toolId: 'exact-kb-image',
    highlights: [
      'Uses binary quality search and optional dimension stepping instead of blind distortion.',
      'Shows live output byte size and crisp preview before downloading.',
    ],
  },
  {
    title: 'How to Generate UPI / Wi-Fi QR Codes & Scan Offline',
    summary:
      'Create high-contrast PNG or SVG QR codes with zero redirect links, or decode screenshots safely locally.',
    toolId: 'qr-toolkit',
    highlights: [
      'Dedicated templates for URLs, UPI payments, Wi-Fi login, and vCard contacts.',
      'Decode QR codes from uploaded PNG/JPG files or your local camera.',
    ],
  },
  {
    title: 'How to Format JSON & Inspect JWT Claims Safely',
    summary:
      'Validate JSON schemas, generate TypeScript interfaces, and inspect JWT expirations completely offline.',
    toolId: 'json-toolkit',
    highlights: [
      'Pinpoint syntax errors with exact line and column diagnostics.',
      'Remember: JWT decoding reveals claims locally without verifying cryptographic signatures.',
    ],
  },
  {
    title: 'Indian GST, EMI & Invoice Workflows',
    summary:
      'Calculate CGST/SGST vs IGST splits and build GST-ready A4 PDF invoices without sign-ups.',
    toolId: 'finance-calc',
    highlights: [
      'Inclusive vs exclusive GST calculations across standard Indian slabs.',
      'Live A4 PDF preview in the Invoice Generator tool.',
    ],
  },
];

export const GuidesPage: React.FC<EntityPageProps> = ({ onNavigate }) => (
  <div className="mx-auto max-w-5xl">
    <BackToHomeLink onNavigate={onNavigate} />

    <section className="rounded-xl border border-[#E5E7EB] bg-white p-6 sm:p-8 dark:border-[#23283B] dark:bg-[#131620]">
      <div className="flex items-center gap-2 text-[12px] font-semibold uppercase tracking-wider text-[#5146E5] dark:text-[#818CF8]">
        <BookOpen size={15} />
        Workflows &amp; Tutorials
      </div>
      <h1 className="font-heading mt-2 text-[28px] font-bold tracking-tight text-[#172033] sm:text-[32px] dark:text-white">
        Guides &amp; Tutorials
      </h1>
      <p className="mt-2 max-w-2xl text-[14px] leading-relaxed text-[#667085] dark:text-[#A1AAC0]">
        Practical walkthroughs for using BitsFlow tools effectively on your
        device, with real tool workflows and format notes.
      </p>

      <div className="mt-6 grid gap-4 sm:grid-cols-2">
        {GUIDE_CARDS.map((card) => {
          const toolRoute: AppRoute = { kind: 'tool', toolId: card.toolId };
          return (
            <article
              key={card.title}
              className="flex flex-col justify-between rounded-xl border border-[#E5E7EB] bg-[#F7F8FA] p-5 dark:border-[#23283B] dark:bg-[#090B10]"
            >
              <div>
                <h2 className="font-heading text-[17px] font-bold text-[#172033] dark:text-white">
                  {card.title}
                </h2>
                <p className="mt-1.5 text-[13px] leading-relaxed text-[#667085] dark:text-[#A1AAC0]">
                  {card.summary}
                </p>
                <ul className="mt-3 space-y-1.5 text-[12.5px] text-[#667085] dark:text-[#A1AAC0]">
                  {card.highlights.map((item) => (
                    <li key={item}>• {item}</li>
                  ))}
                </ul>
              </div>
              <a
                href={routeToPath(toolRoute)}
                onClick={(e) => onSpaAnchorClick(e, toolRoute, onNavigate)}
                className="mt-4 inline-flex items-center gap-1.5 text-[13px] font-semibold text-[#5146E5] hover:underline dark:text-[#818CF8]"
              >
                Open tool
                <ArrowRight size={13} />
              </a>
            </article>
          );
        })}
      </div>
    </section>
  </div>
);
