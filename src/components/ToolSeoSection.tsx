import React from 'react';
import { ArrowRight, CheckCircle2, Info, ShieldCheck } from 'lucide-react';
import {
  AppRoute,
  onSpaAnchorClick,
  routeToPath,
} from '../seo/routes';
import { TOOL_CATALOG, ToolDefinition, ToolId } from '../types/tools';
import { WORKSPACE_LIMITS } from '../utils/limits';

interface ToolSeoGuide {
  steps: string[];
  formatsAndLimits: string;
  privacyNote: string;
  faqs: { q: string; a: string }[];
}

const TOOL_GUIDE_OVERRIDES: Partial<Record<ToolId, ToolSeoGuide>> = {
  merge: {
    steps: [
      'Drop two or more PDF documents into Merge PDF (or click Browse PDFs).',
      'Drag document cards into order and set optional page ranges (e.g. 1-4, 7) per file.',
      'Choose Original, A4, or US Letter sizing and inspect the merged preview modal.',
      'Download your combined PDF immediately with zero watermarks.',
    ],
    formatsAndLimits: `Combines up to ${WORKSPACE_LIMITS.MAX_BATCH_FILES} PDFs per batch (${Math.round(WORKSPACE_LIMITS.MAX_PDF_BYTES / (1024 * 1024))} MB max per file, ${WORKSPACE_LIMITS.MAX_PDF_PAGES} pages max per file). Encrypted PDFs require unlocking first.`,
    privacyNote:
      'PDF merging runs completely inside your browser memory using PDF-lib and PDF.js—documents are never uploaded to external servers.',
    faqs: [
      {
        q: 'Can I merge selected pages from multiple PDFs instead of whole files?',
        a: 'Yes. Each uploaded PDF lets you filter specific page ranges before combining into one ordered document.',
      },
      {
        q: 'Does BitsFlow add watermarks or limit daily PDF merges?',
        a: 'No. Merge PDF is 100% free with no sign-up, no file upload, and no output watermarks.',
      },
    ],
  },
  compress: {
    steps: [
      'Upload or drop your PDF to analyze page count and embedded images.',
      'Pick Hybrid Smart Vector optimization to preserve crisp text, or calibrated DPI / JPEG quality presets for heavy scans.',
      'Review projected size savings and inspect the live side-by-side preview.',
      'Download your compressed PDF directly to your device.',
    ],
    formatsAndLimits: `Supports PDFs up to ${Math.round(WORKSPACE_LIMITS.MAX_PDF_BYTES / (1024 * 1024))} MB (${WORKSPACE_LIMITS.MAX_PDF_PAGES} pages max). Vector-only PDFs shrink best in Smart Vector mode, while camera scans shrink drastically with DPI presets.`,
    privacyNote:
      'PDF compression executes strictly in your browser tab without uploading confidential contracts, bank statements, or forms.',
    faqs: [
      {
        q: 'How do I reduce PDF file size without losing text sharpness?',
        a: 'Use Smart Vector mode so text vectors stay sharp while redundant streams and large embedded images are optimized.',
      },
      {
        q: 'Can I preview compressed pages before downloading?',
        a: 'Yes. BitsFlow renders a live comparison preview and exact KB/MB savings before you save.',
      },
    ],
  },
  'document-scanner': {
    steps: [
      'Capture a document with your device camera or upload receipt, note, or ID photos.',
      'Let AI-assisted quad detection snap to page edges, then fine-tune any of the 4 corner handles.',
      'Select Magic Color, Crisp B&W, Grayscale, or Original to strip shadows and boost readability.',
      'Add additional pages if needed, reorder, and export a clean multi-page PDF.',
    ],
    formatsAndLimits: `Handles camera frames and PNG/JPG/WebP photos up to ${WORKSPACE_LIMITS.MAX_IMAGE_DIMENSION}px edge locally via perspective transform and canvas filters.`,
    privacyNote:
      'Captured pages and receipts remain exclusively in your browser memory—nothing is sent to cloud OCR or storage servers.',
    faqs: [
      {
        q: 'Does Document Scanner automatically fix skewed camera angles?',
        a: 'Yes. Automatic edge detection and manual 4-point corner handles apply full perspective warp to straighten angled pages.',
      },
      {
        q: 'Are there any watermarks on scanned multi-page PDFs?',
        a: 'Never. Clean multi-page PDFs export free with zero watermarks or sign-up gates.',
      },
    ],
  },
  'create-pdf': {
    steps: [
      'Add headings, paragraphs, bullet lists, tables, callouts, page breaks, or images—or paste Markdown blocks.',
      'Pick A4 or US Letter sizing, font pairing, margins, and optional page numbers.',
      'Review paginated output in the live browser preview as you edit.',
      'Download your generated PDF immediately to your device.',
    ],
    formatsAndLimits:
      'Supports rich structured blocks, multi-column tables, inline images, and multi-page automatic pagination directly inside the browser.',
    privacyNote:
      'Drafts and generated PDFs stay locally on your device without syncing text to remote servers.',
    faqs: [
      {
        q: 'Can I create a PDF from Markdown or structured tables free?',
        a: 'Yes. Create PDF formats headings, lists, tables, callouts, and embedded photos into multi-page PDFs without accounts or watermarks.',
      },
    ],
  },
  'pdf-editor': {
    steps: [
      'Drop any PDF up to 200 pages to render pages and index clickable text runs locally.',
      'Click existing text directly on the canvas to mask and replace it, or choose Add Text, Whiteout, Highlight, Draw, Shapes, or Insert Image.',
      'Switch between pages, zoom in for fine placement, and undo edits anytime.',
      'Export and download your updated PDF cleanly with pdf-lib.',
    ],
    formatsAndLimits:
      'Supports overlay editing (cover existing text + replace inline), freehand vector ink, shapes, and PNG/JPG insertions in browser memory. Does not reflow arbitrary embedded proprietary fonts across pages.',
    privacyNote:
      'Every page canvas, text box, redaction box, and signature graphic is composed in your browser without server uploads.',
    faqs: [
      {
        q: 'How does editing existing PDF text work in BitsFlow?',
        a: 'BitsFlow indexes selectable text bounding boxes per page so clicking text lets you cleanly mask the original print and stamp matching edited typography in place.',
      },
    ],
  },
  'pdf-to-excel': {
    steps: [
      'Upload a digital PDF with selectable text tables (bank statements, invoices, reports, or rosters).',
      'Select page range, Y-row clustering tolerance, and X-column gap sensitivity.',
      'Inspect detected table rows and column boundaries in the interactive spreadsheet preview.',
      'Download a styled multi-sheet Excel (.xlsx) workbook or CSV file.',
    ],
    formatsAndLimits:
      'Supports digital PDFs up to 150 MB (500 pages max) with cancellation and custom page ranges. Image-only scanned PDFs without embedded text require OCR and are detected transparently.',
    privacyNote:
      'Coordinate parsing and Excel workbook assembly run strictly in browser memory using PDF.js and ExcelJS.',
    faqs: [
      {
        q: 'Why does PDF to Excel require selectable text in the PDF?',
        a: 'Browser coordinate clustering reads exact X/Y glyph positions stored in digital PDFs. If a PDF is a camera scan with no text layer, extract selectable pages or digitize text first.',
      },
    ],
  },
  'excel-to-pdf': {
    steps: [
      'Drop an Excel (.xlsx) workbook or CSV file into the converter.',
      'Pick which worksheets to export, page orientation (Landscape/Portrait), paper size (A4/Letter), and column fitting.',
      'Inspect page count and preview every rendered table page in the browser.',
      'Download a sharp vector PDF ready for sharing or printing.',
    ],
    formatsAndLimits:
      'Supports multi-sheet .xlsx files (with merged cells, header fills, and numeric alignment) and .csv/.tsv files cleanly inside browser memory.',
    privacyNote:
      'Spreadsheets, financial sheets, and client exports never leave your device.',
    faqs: [
      {
        q: 'Do wide Excel sheets shrink to fit PDF page widths without clipping?',
        a: 'Yes. Column weights scale proportionally to the selected page width while repeating header rows at the top of continuation pages.',
      },
    ],
  },
  'pdf-to-word': {
    steps: [
      'Drop a digital PDF document to extract typography, paragraphs, lists, tables, and embedded visuals.',
      'Choose whether to include visual page snapshots or pure reconstructed editable DOCX blocks.',
      'Review the extracted document outline preview (headings, tables, paragraphs).',
      'Export and download your editable .docx file.',
    ],
    formatsAndLimits:
      'Best suited for digital PDFs with selectable text (contracts, reports, resumes, articles). Complex multi-column desktop layouts are approximated sequentially cleanly into Word blocks.',
    privacyNote:
      'Document structure analysis and .docx ZIP generation run purely inside your browser tab.',
    faqs: [
      {
        q: 'Can I edit the generated Word file in Microsoft Word, Google Docs, or LibreOffice?',
        a: 'Yes. The exported .docx uses standard OpenXML paragraphs, headings, lists, and tables compatible with Word, Google Docs, and LibreOffice.',
      },
    ],
  },
  'word-to-pdf': {
    steps: [
      'Drop any Microsoft Word (.docx) file to parse headings, rich formatting, lists, tables, and embedded images.',
      'Choose A4 or US Letter paper, margins, and optional page footer numbering.',
      'Inspect rendered PDF pages immediately using the built-in preview modal.',
      'Download the paginated vector PDF locally.',
    ],
    formatsAndLimits:
      'Supports standard .docx documents (legacy binary .doc files should be saved as .docx first). Complex floating text boxes simplify to clean flow order.',
    privacyNote:
      'Word documents convert locally in browser memory via Mammoth and PDF-lib without uploading drafts.',
    faqs: [
      {
        q: 'Does Word to PDF keep tables, bold/italic styles, and inline images?',
        a: 'Yes. Headings, bold/italic emphasis, ordered/bulleted lists, tables, and PNG/JPG figures are rendered into clean paginated PDF pages.',
      },
    ],
  },
  'bg-remover': {
    steps: [
      'Drop 1 to 15 JPG, PNG, or WebP photos, product shots, or passport images.',
      'Use Cloud AI for quick zero-download cutouts or switch to On-Device Browser AI anytime.',
      'Refine hair or corners manually with the Erase/Restore Brush, toggle Auto-Crop or Studio Drop Shadow, and pick transparent or studio backdrops.',
      'Inspect Before/After comparison and export PNG, JPG, or a batch ZIP.',
    ],
    formatsAndLimits:
      'Supports PNG, JPG, and WebP cleanly up to 15 photos at a time.',
    privacyNote:
      'On-Device mode never leaves your browser tab. When Cloud AI is used, photos are processed strictly in temporary memory with zero disk storage and discarded immediately.',
    faqs: [
      {
        q: 'Does AI Background Remover keep my photos?',
        a: 'No. In On-Device mode, photos never leave your device. In Cloud AI mode, images are discarded immediately right after returning your transparent PNG cutout.',
      },
    ],
  },
  'watermark-remover': {
    steps: [
      'Upload a PNG, JPG, or WebP photo containing a stamp, date overlay, logo, or unwanted object.',
      'Paint cleanly over the area with the adjustable Brush Mask or drag a quick Box Region.',
      'Click Remove Watermark to clean painted areas cleanly via Cloud AI or local browser fallback.',
      'Inspect the Before/After split slider, optionally Retouch Again, and export PNG or JPG.',
    ],
    formatsAndLimits:
      'Supports PNG, JPG, and WebP cleanly with automatic fallback to local browser processing.',
    privacyNote:
      'When Cloud AI is active, your image is processed temporarily in memory with zero storage and discarded immediately. On-Device fallback stays inside your browser.',
    faqs: [
      {
        q: 'Can I remove a stubborn semi-transparent watermark in multiple passes?',
        a: 'Yes. After inspecting the result, click Retouch Again to paint another pass cleanly over faint leftover edges.',
      },
    ],
  },
  'image-ocr': {
    steps: [
      'Upload or drop a JPG, PNG, or WebP photo of printed text, notes, invoices, or screenshots.',
      'Rotate sideways or upside-down photos upright and select the document language (English, Hindi, or mixed).',
      'Click Extract Text to detect and extract editable text automatically.',
      'Review confidence, edit text if needed, copy to clipboard, or download as .txt or .md.',
    ],
    formatsAndLimits:
      'Supports PNG, JPG, and WebP photos across English, Hindi, and mixed layouts.',
    privacyNote:
      'Uploaded photos are processed temporarily in memory and discarded immediately after returning the extracted text.',
    faqs: [
      {
        q: 'Which languages does Image to Text (OCR) support?',
        a: 'BitsFlow OCR supports English, Hindi (Devanagari), combined English + Hindi, Spanish, French, and German documents.',
      },
    ],
  },
  'exact-kb-image': {
    steps: [
      'Upload JPG, PNG, or WebP photos or scanned signatures.',
      'Select a form preset (20 KB, 50 KB, 100 KB, or 200 KB) or enter a custom KB ceiling.',
      'Optionally cap pixel width/height for portal rules (such as UPSC, SSC, or passport portals).',
      'Inspect crispness and final byte size in the live preview and download.',
    ],
    formatsAndLimits: `Processes photos up to ${Math.round(WORKSPACE_LIMITS.MAX_IMAGE_BYTES / (1024 * 1024))} MB using binary quality search and calibrated scaling.`,
    privacyNote:
      'ID photos, passport portraits, and signatures stay strictly on your device and are never uploaded.',
    faqs: [
      {
        q: 'Can I compress a signature under 20 KB or photo under 50 KB?',
        a: 'Yes. Binary JPEG/WebP quality search converges right below your chosen KB limit while keeping maximum legibility.',
      },
      {
        q: 'Why does PNG switch to JPG/WebP for exact KB limits?',
        a: 'Lossy JPG and WebP allow fine-grained byte-target compression, whereas lossless PNG cannot always hit tiny KB ceilings without heavy resizing.',
      },
    ],
  },
  'qr-toolkit': {
    steps: [
      'Choose Generate QR (URL, Text, Wi-Fi, UPI, or vCard) or Scan QR.',
      'Enter payload details and adjust foreground/background contrast or error correction level.',
      'To scan, upload a PNG/JPG screenshot or allow local camera decoding.',
      'Download generated QR codes as crisp PNG or scalable SVG files.',
    ],
    formatsAndLimits:
      'Generates high-contrast QR codes offline and decodes uploaded images or camera frames purely in browser memory.',
    privacyNote:
      'Wi-Fi passwords, UPI IDs, and scanned QR payloads remain strictly inside your browser tab.',
    faqs: [
      {
        q: 'Can I create UPI payment QR codes free without expiry?',
        a: 'Yes. BitsFlow generates static standard UPI QR payloads directly with no redirect shorteners or expiration timers.',
      },
    ],
  },
  'finance-calc': {
    steps: [
      'Switch between GST (Add/Remove), Loan EMI, SIP Projection, and Percentage/Discount tabs.',
      'Enter principal, GST slab (5%, 12%, 18%, 28%, or custom), interest rate, or tenure.',
      'View instant CGST/SGST (50/50) vs IGST splits, amortization totals, or wealth gains.',
    ],
    formatsAndLimits:
      'Performs exact client-side arithmetic using standard compound and reducing-balance formulas for informational planning.',
    privacyNote:
      'Financial figures and tax scenarios stay strictly in browser state without tracking or analytics logging.',
    faqs: [
      {
        q: 'How does the GST calculator handle intra-state vs inter-state taxes?',
        a: 'It automatically splits intra-state GST equally into CGST + SGST while showing the combined IGST equivalent for inter-state billing.',
      },
    ],
  },
  'utility-calc': {
    steps: [
      'Select 75% Attendance Planner, CGPA to Percentage, Age/Date Difference, or Unit Converter.',
      'Enter lectures attended/held, CGPA multiplier (e.g. 9.5 or 10), dates, or unit values.',
      'Read exact classes required or safe bunks, percentage scores, and converted measurements immediately.',
    ],
    formatsAndLimits:
      'Supports custom target attendance percentages (75%, 80%, 85%), 10-point CGPA scales, exact calendar day spans, and SI/imperial unit conversions.',
    privacyNote:
      'Academic and personal date inputs never leave your browser tab.',
    faqs: [
      {
        q: 'How does the 75% attendance calculator work?',
        a: 'It computes how many consecutive upcoming classes you need to reach your target—or how many classes you can miss while staying above the threshold.',
      },
    ],
  },
};

function getToolGuide(tool: ToolDefinition): ToolSeoGuide {
  const override = TOOL_GUIDE_OVERRIDES[tool.id];
  if (override) {
    return override;
  }

  switch (tool.category) {
    case 'pdf': {
      const specificCaveat =
        tool.id === 'sign'
          ? 'Sign PDF places a visual signature image onto your PDF pages; it does not attach a cryptographic PKI digital certificate.'
          : tool.id === 'compress'
            ? 'Smart Vector compression preserves crisp text where possible; heavily scanned image PDFs can also use calibrated DPI rendering presets.'
            : 'Documents are read and written inside your browser memory using PDF.js and PDF-lib without uploading files to BitsFlow servers.';

      return {
        steps: [
          `Select or drag your PDF document(s) into the ${tool.name} workspace.`,
          'Configure page selection, ordering, or processing options and preview affected pages.',
          'Run the operation and inspect the generated result preview.',
          'Download your output file directly to your device.',
        ],
        formatsAndLimits: `Supports standard PDF documents up to ${WORKSPACE_LIMITS.MAX_BATCH_FILES} files per batch and ${Math.round(WORKSPACE_LIMITS.MAX_PDF_BYTES / (1024 * 1024))} MB per file (up to ${WORKSPACE_LIMITS.MAX_PDF_PAGES} pages per document). Password-protected PDFs must be unlocked before processing.`,
        privacyNote: specificCaveat,
        faqs: [
          {
            q: `Is BitsFlow ${tool.name} free to use?`,
            a: 'Yes. BitsFlow provides this utility free of charge with no sign-up or daily watermark lock.',
          },
          {
            q: `Are my PDF files uploaded during ${tool.name}?`,
            a: 'No. PDF parsing, rendering, and export happen directly in your browser using client-side APIs.',
          },
        ],
      };
    }

    case 'image':
      return {
        steps: [
          `Drop PNG, JPG, WebP, GIF, BMP, or SVG files into ${tool.name}.`,
          tool.id === 'exact-kb-image'
            ? 'Choose a target file size preset (such as 20 KB, 50 KB, or 100 KB) or enter a custom KB ceiling.'
            : 'Adjust target format, crop ratio, blur/redact boxes, or metadata options.',
          'Compare dimensions, output file size, and visual quality in the live preview.',
          'Download the processed image individually or as a ZIP archive.',
        ],
        formatsAndLimits: `Accepts common browser image formats up to ${WORKSPACE_LIMITS.MAX_BATCH_FILES} files (${Math.round(WORKSPACE_LIMITS.MAX_IMAGE_BYTES / (1024 * 1024))} MB max per image, max ${WORKSPACE_LIMITS.MAX_IMAGE_DIMENSION}px edge). Processing uses the browser Canvas API and codecs locally.`,
        privacyNote:
          'Images stay on your device throughout resizing, compression, cropping, redaction, and EXIF cleanup.',
        faqs: [
          {
            q: `Will ${tool.name} reduce visual quality unnecessarily?`,
            a: 'BitsFlow previews live dimensions and byte savings before download so you can balance clarity against target file size.',
          },
          {
            q: 'Are photos or signatures stored on BitsFlow servers?',
            a: 'No. Image decoding and re-encoding happen strictly inside your browser tab.',
          },
        ],
      };

    case 'developer':
      return {
        steps: [
          `Paste or load your sample input into ${tool.name}.`,
          'Select formatting, encoding, pattern flags, or comparison mode.',
          'Inspect syntax diagnostics, claims, diffs, or generated TypeScript/output immediately.',
          'Copy the result directly to your clipboard.',
        ],
        formatsAndLimits:
          'Processes text payloads, JSON objects, regex patterns, timestamps, and snippets instantaneously inside browser memory. Large multi-megabyte diffs may depend on device RAM.',
        privacyNote:
          tool.id === 'jwt-decoder'
            ? 'JWT decoding parses Base64URL header and payload sections locally in your browser; decoding does NOT verify cryptographic signatures or issuer authenticity.'
            : 'Code snippets, JSON payloads, and hashes stay on your device without server round-trips.',
        faqs: [
          {
            q:
              tool.id === 'jwt-decoder'
                ? 'Does decoding a JWT verify its signature?'
                : `Does ${tool.name} send source code to a backend?`,
            a:
              tool.id === 'jwt-decoder'
                ? 'No. Always verify JWT signatures and claims on your trusted backend server before authorizing access.'
                : 'No. Parsing, formatting, regex matching, and Web Crypto hashing run strictly locally in JavaScript.',
          },
          {
            q: 'Can I use this tool offline once loaded?',
            a: 'Yes. Once loaded (or installed on mobile as a PWA), local developer tools work without an active network call.',
          },
        ],
      };

    case 'text':
      return {
        steps: [
          `Paste, type, or upload text content into ${tool.name}.`,
          'Toggle cleanup, casing, deduplication, or live Markdown preview settings.',
          'Review word metrics, cleaned output, or sanitized rendered HTML.',
          'Copy the result or export it directly to your device.',
        ],
        formatsAndLimits:
          'Operates in-memory on plain text and Markdown strings. Very large files above several megabytes can slow browser textareas depending on hardware.',
        privacyNote:
          'Text analysis and transformations run strictly locally without storing drafts on external servers.',
        faqs: [
          {
            q: `Is ${tool.name} free without word limits?`,
            a: 'Yes. You can process articles, lists, and Markdown notes free without account limits, subject only to your browser memory.',
          },
          {
            q: 'Is Markdown preview HTML sanitized?',
            a: 'Yes. Rendered Markdown output is sanitized before previewing or exporting as HTML.',
          },
        ],
      };

    case 'files':
      return {
        steps: [
          `Drop files, ZIP archives, or CSV data into ${tool.name}.`,
          'Review archive paths, SHA-256 checksums, rename patterns, or tabular CSV data.',
          'Adjust export filenames or CSV/JSON mappings as needed.',
          'Download extracted files, renamed ZIP bundles, or converted JSON/CSV files.',
        ],
        formatsAndLimits:
          'ZIP extraction includes Zip-Slip path traversal guards and archive expansion caps so crafted paths cannot write outside safe filenames.',
        privacyNote:
          'Archive inspection, hashing, batch renaming, and CSV ↔ JSON parsing execute inside your browser.',
        faqs: [
          {
            q: 'Does ZIP extraction protect against Zip-Slip paths?',
            a: 'Yes. Archive entry paths are sanitized to strip parent directory traversal segments before preview or download.',
          },
          {
            q: 'Does BitsFlow scan extracted files for malware?',
            a: 'No. Browser utilities cannot act as antivirus scanners; always exercise caution with untrusted archives.',
          },
        ],
      };

    case 'security':
      return {
        steps: [
          `Open ${tool.name} and enter sample text or load a file from your device.`,
          'Configure passphrase, character rules, or redaction patterns carefully.',
          'Inspect the encrypted bundle, entropy score, or redacted output before saving.',
          'Download your processed output and store passphrases separately.',
        ],
        formatsAndLimits:
          tool.id === 'aes-file-vault'
            ? 'Uses PBKDF2 key derivation and authenticated AES-256-GCM encryption in the browser Web Crypto API (.bfenc format).'
            : tool.id === 'password-toolkit'
              ? 'Uses window.crypto.getRandomValues for password generation and heuristic entropy estimation locally.'
              : 'Uses pattern matching to detect emails, phone numbers, IPv4 addresses, and custom terms.',
        privacyNote:
          tool.id === 'password-toolkit'
            ? 'Avoid pasting passwords you actively use on real accounts into any website; test with generated or sample strings.'
            : tool.id === 'text-redactor'
              ? 'Automated pattern matching can miss context-dependent secrets. Always manually verify redacted output before sharing.'
              : 'Encryption happens locally with no escrow or recovery server. Lost passphrases cannot be recovered.',
        faqs: [
          {
            q:
              tool.id === 'aes-file-vault'
                ? 'Can BitsFlow recover a forgotten AES-256-GCM passphrase?'
                : `Does ${tool.name} transmit sensitive text or secrets?`,
            a:
              tool.id === 'aes-file-vault'
                ? 'No. Keys are derived locally from your passphrase inside the browser and never leave your device, so lost passphrases cannot be reset.'
                : 'No. All encryption, entropy checks, and redaction runs stay strictly in your browser memory.',
          },
          {
            q: 'Are automated redaction or strength tools a guarantee?',
            a: 'No. Always review redacted documents manually and never rely solely on heuristic scores for security compliance.',
          },
        ],
      };

    case 'calculators':
      return {
        steps: [
          `Select the mode in ${tool.name} (GST, EMI, SIP, % or Attendance, CGPA, Date, Units).`,
          'Enter your principal, tax slab, lecture count, scale, or dates.',
          'Review the instant breakdown tables and summary figures.',
          'Reset or copy numbers directly for quotes, budgets, or planning.',
        ],
        formatsAndLimits:
          'Calculations run synchronously in JavaScript using your entered rates and standard formulas. SIP and EMI projections use constant compounding assumptions.',
        privacyNote:
          'Financial, tax, and academic figures stay in your browser session and are not saved to BitsFlow servers.',
        faqs: [
          {
            q: 'Are GST, EMI, and CGPA results official filings?',
            a: 'No. Results depend on your inputs and standard formulas; always verify tax filings, loan schedules, or university scales against official rules.',
          },
          {
            q: 'Which GST slabs and splits are supported?',
            a: 'Standard Indian GST slabs (such as 5%, 12%, 18%, 28% and custom rates) with intra-state CGST + SGST vs inter-state IGST breakdown.',
          },
        ],
      };

    case 'productivity':
      return {
        steps: [
          `Configure your invoice line items, focus session timers, notes, or group participants in ${tool.name}.`,
          'Review live calculations, PDF invoice previews, or minimum settlement transfers.',
          'Export your finished PDF invoice or download Markdown/JSON backups.',
          'Keep local backups of important notes if clearing browser data.',
        ],
        formatsAndLimits:
          tool.id === 'pomodoro-notes'
            ? 'Notes and tasks autosave locally in your browser localStorage, which is cleared if you clear browser site data.'
            : 'Generates structured invoices and expense settlements locally inside browser memory.',
        privacyNote:
          'Invoices, focus logs, notes, and expense lists stay in your browser—local storage is device-specific, not permanent cloud sync.',
        faqs: [
          {
            q: 'Are my notes or invoices synced to a BitsFlow cloud account?',
            a: 'No. Browser storage keeps local convenience data on your own device only; export .md, .json, or .pdf files for permanent copies.',
          },
          {
            q: 'Is sign-up required to create a PDF invoice?',
            a: 'No. You can fill details, preview A4 PDF pages, and download immediately for free.',
          },
        ],
      };
  }
}

interface ToolSeoSectionProps {
  tool: ToolDefinition;
  onNavigate: (route: AppRoute) => void;
}

export const ToolSeoSection: React.FC<ToolSeoSectionProps> = ({
  tool,
  onNavigate,
}) => {
  const guide = getToolGuide(tool);
  const siblings = TOOL_CATALOG.filter(
    (t) => t.category === tool.category && t.id !== tool.id,
  ).slice(0, 4);

  return (
    <section
      aria-label={`About ${tool.name}`}
      className="mt-8 space-y-6 rounded-xl border border-[#E5E7EB] bg-white p-6 dark:border-[#23283B] dark:bg-[#131620]"
    >
      <div className="grid gap-6 md:grid-cols-2">
        <div>
          <h2 className="font-heading text-[17px] font-bold text-[#172033] dark:text-white">
            How to use {tool.name}
          </h2>
          <ol className="mt-3 space-y-2 text-[13.5px] text-[#667085] dark:text-[#A1AAC0]">
            {guide.steps.map((step, i) => (
              <li key={i} className="flex items-start gap-2.5">
                <span className="tabular-meta mt-0.5 grid h-5 w-5 shrink-0 place-items-center rounded-full bg-[#5146E5]/10 text-[11px] font-bold text-[#5146E5] dark:bg-[#6366F1]/20 dark:text-[#818CF8]">
                  {i + 1}
                </span>
                <span>{step}</span>
              </li>
            ))}
          </ol>
        </div>

        <div className="space-y-4">
          <div className="rounded-xl border border-[#E5E7EB] bg-[#F7F8FA] p-4 dark:border-[#23283B] dark:bg-[#090B10]">
            <div className="flex items-center gap-2 text-[13.5px] font-semibold text-[#172033] dark:text-white">
              <Info size={15} className="text-[#5146E5] dark:text-[#818CF8]" />
              Supported Formats &amp; Limits
            </div>
            <p className="mt-1.5 text-[13px] leading-relaxed text-[#667085] dark:text-[#A1AAC0]">
              {guide.formatsAndLimits}
            </p>
          </div>

          <div className="rounded-xl border border-[#E5E7EB] bg-[#F7F8FA] p-4 dark:border-[#23283B] dark:bg-[#090B10]">
            <div className="flex items-center gap-2 text-[13.5px] font-semibold text-[#172033] dark:text-white">
              <ShieldCheck size={15} className="text-[#15966A]" />
              Local Processing &amp; Accuracy Note
            </div>
            <p className="mt-1.5 text-[13px] leading-relaxed text-[#667085] dark:text-[#A1AAC0]">
              {guide.privacyNote}
            </p>
          </div>
        </div>
      </div>

      <div className="border-t border-[#E5E7EB] pt-5 dark:border-[#23283B]">
        <h2 className="font-heading text-[16px] font-bold text-[#172033] dark:text-white">
          Frequently Asked Questions
        </h2>
        <div className="mt-3 grid gap-3 sm:grid-cols-2">
          {guide.faqs.map((faq) => (
            <div
              key={faq.q}
              className="rounded-xl border border-[#E5E7EB] bg-[#F7F8FA] p-4 dark:border-[#23283B] dark:bg-[#090B10]"
            >
              <h3 className="flex items-start gap-2 text-[13.5px] font-semibold text-[#172033] dark:text-white">
                <CheckCircle2
                  size={15}
                  className="mt-0.5 shrink-0 text-[#5146E5] dark:text-[#818CF8]"
                />
                <span>{faq.q}</span>
              </h3>
              <p className="mt-1.5 text-[13px] leading-relaxed text-[#667085] dark:text-[#A1AAC0]">
                {faq.a}
              </p>
            </div>
          ))}
        </div>
      </div>

      {siblings.length > 0 && (
        <div className="border-t border-[#E5E7EB] pt-5 dark:border-[#23283B]">
          <div className="flex items-center justify-between gap-2">
            <h2 className="font-heading text-[15px] font-bold text-[#172033] dark:text-white">
              Related {tool.categoryLabel}
            </h2>
            <a
              href={routeToPath({
                kind: 'directory',
                filter: tool.category,
              })}
              onClick={(e) =>
                onSpaAnchorClick(
                  e,
                  { kind: 'directory', filter: tool.category },
                  onNavigate,
                )
              }
              className="inline-flex items-center gap-1 text-[12.5px] font-semibold text-[#5146E5] transition hover:underline dark:text-[#818CF8]"
            >
              All {tool.categoryLabel}
              <ArrowRight size={13} />
            </a>
          </div>
          <div className="mt-3 grid gap-2.5 sm:grid-cols-2 lg:grid-cols-4">
            {siblings.map((rel) => {
              const relRoute: AppRoute = { kind: 'tool', toolId: rel.id };
              return (
                <a
                  key={rel.id}
                  href={routeToPath(relRoute)}
                  onClick={(e) => onSpaAnchorClick(e, relRoute, onNavigate)}
                  className="rounded-lg border border-[#E5E7EB] bg-[#F7F8FA] p-3 text-left transition hover:border-[#5146E5] hover:bg-white dark:border-[#23283B] dark:bg-[#090B10] dark:hover:border-[#818CF8] dark:hover:bg-[#1F2538]"
                >
                  <div className="text-[13.5px] font-semibold text-[#172033] dark:text-white">
                    {rel.name}
                  </div>
                  <div className="mt-0.5 line-clamp-2 text-[12px] text-[#667085] dark:text-[#A1AAC0]">
                    {rel.shortDesc}
                  </div>
                </a>
              );
            })}
          </div>
        </div>
      )}
    </section>
  );
};
