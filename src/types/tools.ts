export type ToolCategory =
  | 'all'
  | 'pdf'
  | 'image'
  | 'developer'
  | 'text'
  | 'files'
  | 'security'
  | 'calculators'
  | 'productivity';

export type ToolId =
  | 'merge'
  | 'split'
  | 'compress'
  | 'organize'
  | 'pdf-to-img'
  | 'img-to-pdf'
  | 'sign'
  | 'watermark'
  | 'metadata'
  | 'document-scanner'
  | 'create-pdf'
  | 'image-studio'
  | 'exact-kb-image'
  | 'image-cropper'
  | 'image-exif-cleaner'
  | 'image-to-base64'
  | 'image-watermark-blur'
  | 'json-toolkit'
  | 'jwt-decoder'
  | 'base64-url'
  | 'regex-tester'
  | 'text-diff'
  | 'hash-uuid'
  | 'timestamp-converter'
  | 'code-formatter'
  | 'word-counter'
  | 'case-slug'
  | 'text-cleaner'
  | 'markdown-preview'
  | 'zip-toolkit'
  | 'csv-json'
  | 'file-inspector-rename'
  | 'password-toolkit'
  | 'text-redactor'
  | 'aes-file-vault'
  | 'qr-toolkit'
  | 'finance-calc'
  | 'utility-calc'
  | 'invoice-generator'
  | 'pomodoro-notes'
  | 'expense-splitter';

export interface ToolDefinition {
  id: ToolId;
  slug: string;
  name: string;
  breadcrumbLabel: string;
  categoryLabel: string;
  metaTag: string;
  shortDesc: string;
  category: Exclude<ToolCategory, 'all'>;
  keywords: string[];
  popular?: boolean;
}

export const CATEGORY_SECTIONS: {
  id: Exclude<ToolCategory, 'all'>;
  slug: string;
  label: string;
  title: string;
  shortSummary: string;
  subtitle: string;
}[] = [
  {
    id: 'pdf',
    slug: 'pdf',
    label: 'PDF Tools',
    title: 'PDF Tools',
    shortSummary: 'Merge, split, compress',
    subtitle:
      'Everything you need to merge, split, compress, rotate, sign, watermark, and optimize PDF documents.',
  },
  {
    id: 'image',
    slug: 'images',
    label: 'Image Tools',
    title: 'Image Studio',
    shortSummary: 'Resize, convert, edit',
    subtitle:
      'Compress to exact KB limits, crop presets, blur/redact, strip EXIF/GPS metadata, and extract colors.',
  },
  {
    id: 'developer',
    slug: 'developer',
    label: 'Developer Tools',
    title: 'Developer Tools',
    shortSummary: 'Format, encode, debug',
    subtitle:
      'Format JSON & generate TypeScript, inspect JWTs, test regex, diff code, hash files, and convert encodings.',
  },
  {
    id: 'text',
    slug: 'text',
    label: 'Text Tools',
    title: 'Text & Writing Tools',
    shortSummary: 'Clean, compare, convert',
    subtitle:
      'Count words and reading time, convert casing & URL slugs, clean duplicate lines, and preview Markdown.',
  },
  {
    id: 'files',
    slug: 'files',
    label: 'File & Data',
    title: 'File & Data Tools',
    shortSummary: 'ZIP, CSV, inspect',
    subtitle:
      'Create and safely extract ZIP archives (Zip-Slip protected), inspect hashes, rename files, and convert CSV ↔ JSON.',
  },
  {
    id: 'security',
    slug: 'security',
    label: 'Security',
    title: 'Security & Privacy Tools',
    shortSummary: 'Encrypt, hash, protect',
    subtitle:
      'Encrypt files locally with AES-256-GCM, generate secure passwords, and redact sensitive text.',
  },
  {
    id: 'calculators',
    slug: 'calculators',
    label: 'Calculators',
    title: 'Calculators & Utilities',
    shortSummary: 'GST, EMI, percentage',
    subtitle:
      'GST (CGST/SGST/IGST), loan EMI, SIP projections, percentage discounts, attendance, CGPA, dates, and units.',
  },
  {
    id: 'productivity',
    slug: 'productivity',
    label: 'Productivity',
    title: 'Productivity & Business',
    shortSummary: 'Notes, invoices, tasks',
    subtitle:
      'Generate PDF invoices with live preview, track focus sessions & local notes, and split group expenses.',
  },
];

export const TOOL_CATALOG: ToolDefinition[] = [
  // PDF Tools (9)
  {
    id: 'merge',
    slug: 'merge-pdf',
    name: 'Merge PDF',
    breadcrumbLabel: 'Merge',
    categoryLabel: 'PDF Tools',
    metaTag: 'PDF · Multi-file combine',
    shortDesc:
      'Combine multiple PDF files in order, filter page ranges per document, and standardize page sizes.',
    category: 'pdf',
    keywords: ['combine', 'join', 'append', 'merge', 'no signup', 'no watermark'],
    popular: true,
  },
  {
    id: 'split',
    slug: 'split-pdf',
    name: 'Split PDF',
    breadcrumbLabel: 'Split',
    categoryLabel: 'PDF Tools',
    metaTag: 'PDF · Page extraction',
    shortDesc:
      'Extract specific pages, split into custom ranges or fixed intervals, or remove unwanted pages.',
    category: 'pdf',
    keywords: ['extract', 'cut', 'remove', 'separate', 'pages', 'zip', 'range'],
  },
  {
    id: 'compress',
    slug: 'compress-pdf',
    name: 'Compress PDF',
    breadcrumbLabel: 'Compress',
    categoryLabel: 'PDF Tools',
    metaTag: 'PDF · Size optimization',
    shortDesc:
      'Reduce heavy scanned or image-rich PDF files using calibrated DPI and JPEG quality presets.',
    category: 'pdf',
    keywords: ['shrink', 'reduce', 'optimize', 'size', 'dpi', '100kb', '1mb', 'quality'],
  },
  {
    id: 'organize',
    slug: 'rotate-reorder-pdf',
    name: 'Rotate & Reorder',
    breadcrumbLabel: 'Rotate & Reorder',
    categoryLabel: 'PDF Tools',
    metaTag: 'PDF · Page layout',
    shortDesc:
      'Rotate pages 90°/180°/270°, reorder via drag-and-drop, duplicate, or delete individual pages.',
    category: 'pdf',
    keywords: ['rotate', 'turn', 'reorder', 'sort', 'delete'],
  },
  {
    id: 'pdf-to-img',
    slug: 'pdf-to-images',
    name: 'PDF to Images',
    breadcrumbLabel: 'PDF to Images',
    categoryLabel: 'PDF Tools',
    metaTag: 'PDF → PNG / JPG / WebP',
    shortDesc:
      'Render PDF pages as PNG, JPG, or WebP images at selectable resolution and export as a ZIP.',
    category: 'pdf',
    keywords: ['export', 'png', 'jpg', 'webp', 'render'],
  },
  {
    id: 'img-to-pdf',
    slug: 'images-to-pdf',
    name: 'Images to PDF',
    breadcrumbLabel: 'Images to PDF',
    categoryLabel: 'PDF Tools',
    metaTag: 'Images → PDF',
    shortDesc:
      'Convert PNG, JPG, WebP, or SVG images into a single A4, Letter, or auto-fit PDF document.',
    category: 'pdf',
    keywords: ['jpg', 'png', 'webp', 'convert', 'a4'],
  },
  {
    id: 'sign',
    slug: 'sign-pdf',
    name: 'Sign PDF (Visual)',
    breadcrumbLabel: 'Sign PDF',
    categoryLabel: 'PDF Tools',
    metaTag: 'PDF · Visual signature',
    shortDesc:
      'Draw or type a visual signature image and place it onto any PDF page. (Not a PKI certificate.)',
    category: 'pdf',
    keywords: ['signature', 'draw', 'initials', 'stamp'],
  },
  {
    id: 'watermark',
    slug: 'watermark-pdf',
    name: 'Watermark & Numbers',
    breadcrumbLabel: 'Watermark',
    categoryLabel: 'PDF Tools',
    metaTag: 'PDF · Stamps & numbering',
    shortDesc:
      'Apply diagonal, centered, or tiled text watermarks and automatic page numbers to selected pages.',
    category: 'pdf',
    keywords: ['stamp', 'text', 'bates', 'page numbers'],
  },
  {
    id: 'metadata',
    slug: 'metadata-flatten-pdf',
    name: 'Metadata & Flatten',
    breadcrumbLabel: 'Metadata',
    categoryLabel: 'PDF Tools',
    metaTag: 'PDF · Inspection & cleanup',
    shortDesc:
      'Inspect or edit PDF metadata fields, strip hidden document properties, and flatten form inputs.',
    category: 'pdf',
    keywords: ['strip', 'author', 'title', 'flatten', 'forms', 'privacy'],
  },
  {
    id: 'document-scanner',
    slug: 'document-scanner',
    name: 'Document Scanner',
    breadcrumbLabel: 'Document Scanner',
    categoryLabel: 'PDF Tools',
    metaTag: 'Scan · Auto-edge, Perspective, PDF',
    shortDesc:
      'Auto-detect page corners, fix skewed camera angles, remove shadows with Magic Color / B&W, and save multi-page PDFs.',
    category: 'pdf',
    keywords: ['scan', 'scanner', 'camscanner', 'camera', 'perspective', 'receipt', 'notes', 'pdf', 'ocr', 'crop'],
    popular: true,
  },
  {
    id: 'create-pdf',
    slug: 'create-pdf',
    name: 'Create PDF',
    breadcrumbLabel: 'Create PDF',
    categoryLabel: 'PDF Tools',
    metaTag: 'PDF · Docs, Markdown, Tables',
    shortDesc:
      'Write formatted headings, paragraphs, bullet lists, tables, callouts, and images into a multi-page PDF locally.',
    category: 'pdf',
    keywords: ['create', 'write', 'maker', 'editor', 'markdown', 'notes', 'document', 'pdf', 'no watermark'],
    popular: true,
  },

  // Image Tools (5)
  {
    id: 'exact-kb-image',
    slug: 'image-compressor',
    name: 'Exact KB Compressor',
    breadcrumbLabel: 'Exact KB Compressor',
    categoryLabel: 'Image Tools',
    metaTag: 'Image · Target file size',
    shortDesc:
      'Compress photos and signatures under exact KB limits (20 KB, 50 KB, 100 KB, or custom) for forms.',
    category: 'image',
    keywords: ['kb', 'compress', '20kb', '50kb', '100kb', 'upsc', 'ssc', 'passport', 'signature', 'exam', 'form', 'size'],
    popular: true,
  },
  {
    id: 'image-studio',
    slug: 'image-studio',
    name: 'Image Studio',
    breadcrumbLabel: 'Image Studio',
    categoryLabel: 'Image Tools',
    metaTag: 'Image · Batch resize & convert',
    shortDesc:
      'Batch resize, compress, and convert PNG, JPG, WebP, and SVG images with live size comparison.',
    category: 'image',
    keywords: ['compress', 'resize', 'webp', 'jpeg', 'png', 'batch', 'dimensions', 'convert'],
  },
  {
    id: 'image-cropper',
    slug: 'image-cropper',
    name: 'Image Cropper',
    breadcrumbLabel: 'Image Cropper',
    categoryLabel: 'Image Tools',
    metaTag: 'Image · Presets & passport',
    shortDesc:
      'Crop images with interactive handles or preset ratios (1:1, 16:9, 35×45mm passport, signature).',
    category: 'image',
    keywords: ['crop', 'trim', 'aspect', 'passport', '35x45mm', 'signature', 'ratio'],
  },
  {
    id: 'image-exif-cleaner',
    slug: 'exif-metadata-remover',
    name: 'EXIF Metadata Remover',
    breadcrumbLabel: 'EXIF Remover',
    categoryLabel: 'Image Tools',
    metaTag: 'Image · Privacy cleanup',
    shortDesc:
      'Detect and strip hidden EXIF, camera, and GPS location metadata from photos before sharing.',
    category: 'image',
    keywords: ['exif', 'gps', 'metadata', 'strip', 'privacy', 'photo'],
  },
  {
    id: 'image-to-base64',
    slug: 'image-base64-color-picker',
    name: 'Image Base64 & Color Picker',
    breadcrumbLabel: 'Base64 & Colors',
    categoryLabel: 'Image Tools',
    metaTag: 'Image · Data URI & palette',
    shortDesc:
      'Generate Base64 Data URIs / CSS snippets and pick exact HEX, RGB, and HSL colors from any image.',
    category: 'image',
    keywords: ['base64', 'data uri', 'color', 'picker', 'hex', 'rgb', 'hsl'],
  },
  {
    id: 'image-watermark-blur',
    slug: 'image-blur-redact-watermark',
    name: 'Image Blur, Redact & Watermark',
    breadcrumbLabel: 'Blur & Watermark',
    categoryLabel: 'Image Tools',
    metaTag: 'Image · Pixelate & stamp',
    shortDesc:
      'Pixelate, blur, or blackout sensitive areas on screenshots and IDs, and stamp optional text watermarks.',
    category: 'image',
    keywords: ['blur', 'pixelate', 'redact', 'watermark', 'hide', 'screenshot'],
  },

  // Developer Tools (8)
  {
    id: 'json-toolkit',
    slug: 'json-formatter',
    name: 'JSON Formatter & TS',
    breadcrumbLabel: 'JSON Toolkit',
    categoryLabel: 'Developer Tools',
    metaTag: 'Dev · Format, validate, TS',
    shortDesc:
      'Beautify or minify JSON, pinpoint syntax errors with line/column info, and generate TypeScript interfaces.',
    category: 'developer',
    keywords: ['json', 'format', 'beautifier', 'validator', 'validate', 'fix', 'minify', 'typescript', 'interface'],
    popular: true,
  },
  {
    id: 'jwt-decoder',
    slug: 'jwt-decoder',
    name: 'JWT Decoder',
    breadcrumbLabel: 'JWT Decoder',
    categoryLabel: 'Developer Tools',
    metaTag: 'Dev · Token claims inspector',
    shortDesc:
      'Inspect JWT header and payload claims locally with readable timestamps and expiry status.',
    category: 'developer',
    keywords: ['jwt', 'token', 'claims', 'auth', 'bearer', 'decode', 'expiration', 'exp'],
  },
  {
    id: 'base64-url',
    slug: 'base64-url-codec',
    name: 'Base64 & URL Codec',
    breadcrumbLabel: 'Base64 & URL',
    categoryLabel: 'Developer Tools',
    metaTag: 'Dev · UTF-8 encoding',
    shortDesc:
      'Encode and decode UTF-8 Base64 (standard or URL-safe) and URL query strings locally.',
    category: 'developer',
    keywords: ['base64', 'url', 'encode', 'decode', 'percent', 'utf8'],
  },
  {
    id: 'regex-tester',
    slug: 'regex-tester',
    name: 'Regex Tester',
    breadcrumbLabel: 'Regex Tester',
    categoryLabel: 'Developer Tools',
    metaTag: 'Dev · Live pattern match',
    shortDesc:
      'Test regular expressions with flags, live match highlighting, and capture group inspection.',
    category: 'developer',
    keywords: ['regex', 'regexp', 'pattern', 'match', 'groups'],
  },
  {
    id: 'text-diff',
    slug: 'code-text-diff',
    name: 'Code & Text Diff',
    breadcrumbLabel: 'Diff Checker',
    categoryLabel: 'Developer Tools',
    metaTag: 'Dev · Side-by-side compare',
    shortDesc:
      'Compare two code blocks or text snippets line-by-line with added, removed, and unchanged highlights.',
    category: 'developer',
    keywords: ['diff', 'compare', 'patch', 'code', 'changes', 'side-by-side', 'text'],
    popular: true,
  },
  {
    id: 'hash-uuid',
    slug: 'uuid-hash-generator',
    name: 'UUID & Hash Generator',
    breadcrumbLabel: 'UUID & Hash',
    categoryLabel: 'Developer Tools',
    metaTag: 'Dev · Web Crypto SHA & UUID',
    shortDesc:
      'Generate cryptographically random UUID v4 batches and compute SHA-256 / SHA-512 hashes for text or files.',
    category: 'developer',
    keywords: ['uuid', 'guid', 'sha256', 'sha512', 'hash', 'checksum'],
  },
  {
    id: 'timestamp-converter',
    slug: 'timestamp-converter',
    name: 'Timestamp Converter',
    breadcrumbLabel: 'Timestamps',
    categoryLabel: 'Developer Tools',
    metaTag: 'Dev · Unix ↔ ISO / Local',
    shortDesc:
      'Convert Unix seconds or milliseconds to ISO-8601, UTC, local time, and relative offsets.',
    category: 'developer',
    keywords: ['unix', 'epoch', 'timestamp', 'date', 'iso', 'utc'],
  },
  {
    id: 'code-formatter',
    slug: 'sql-css-formatter',
    name: 'SQL & CSS Formatter',
    breadcrumbLabel: 'SQL & CSS',
    categoryLabel: 'Developer Tools',
    metaTag: 'Dev · Beautify & minify',
    shortDesc:
      'Format or minify SQL queries and CSS stylesheets cleanly in the browser without external calls.',
    category: 'developer',
    keywords: ['sql', 'css', 'format', 'beautify', 'minify'],
  },

  // Text & Writing Tools (4)
  {
    id: 'word-counter',
    slug: 'word-reading-counter',
    name: 'Word & Reading Counter',
    breadcrumbLabel: 'Word Counter',
    categoryLabel: 'Text Tools',
    metaTag: 'Text · Counts & frequency',
    shortDesc:
      'Analyze words, characters, sentences, paragraphs, reading time, and top repeated words.',
    category: 'text',
    keywords: ['word', 'character', 'count', 'reading time', 'frequency'],
  },
  {
    id: 'case-slug',
    slug: 'case-slug-converter',
    name: 'Case & Slug Converter',
    breadcrumbLabel: 'Case & Slug',
    categoryLabel: 'Text Tools',
    metaTag: 'Text · Casing & URLs',
    shortDesc:
      'Transform text between Title, UPPER, lower, camelCase, snake_case, kebab-case, and SEO slugs.',
    category: 'text',
    keywords: ['case', 'uppercase', 'lowercase', 'slug', 'camel', 'snake'],
  },
  {
    id: 'text-cleaner',
    slug: 'text-cleaner-deduper',
    name: 'Text Cleaner & Dedupe',
    breadcrumbLabel: 'Text Cleaner',
    categoryLabel: 'Text Tools',
    metaTag: 'Text · Clean & replace',
    shortDesc:
      'Strip extra spaces and blank lines, remove duplicate lines, sort lines, and run bulk Find & Replace.',
    category: 'text',
    keywords: ['clean', 'dedupe', 'duplicate', 'trim', 'sort', 'replace'],
  },
  {
    id: 'markdown-preview',
    slug: 'markdown-editor-preview',
    name: 'Markdown Editor & Preview',
    breadcrumbLabel: 'Markdown',
    categoryLabel: 'Text Tools',
    metaTag: 'Text · Live split preview',
    shortDesc:
      'Write Markdown with a safe live HTML preview and export your document as `.md` or `.html`.',
    category: 'text',
    keywords: ['markdown', 'preview', 'editor', 'readme', 'export'],
  },

  // Files & Data Tools (2)
  {
    id: 'zip-toolkit',
    slug: 'zip-creator-extractor',
    name: 'ZIP Creator & Safe Extractor',
    breadcrumbLabel: 'ZIP Toolkit',
    categoryLabel: 'File Tools',
    metaTag: 'Files · Archive & inspect',
    shortDesc:
      'Bundle files into ZIP archives or inspect and safely extract ZIPs locally with Zip-Slip path guards.',
    category: 'files',
    keywords: ['zip', 'archive', 'extract', 'compress', 'unzip'],
  },
  {
    id: 'csv-json',
    slug: 'csv-viewer-converter',
    name: 'CSV Viewer & CSV ↔ JSON',
    breadcrumbLabel: 'CSV & JSON',
    categoryLabel: 'File Tools',
    metaTag: 'Data · Table & convert',
    shortDesc:
      'Preview CSV spreadsheets as a filterable table and convert cleanly between CSV and JSON.',
    category: 'files',
    keywords: ['csv', 'json', 'table', 'spreadsheet', 'data'],
  },
  {
    id: 'file-inspector-rename',
    slug: 'file-inspector-batch-renamer',
    name: 'File Inspector & Batch Renamer',
    breadcrumbLabel: 'Inspect & Rename',
    categoryLabel: 'File Tools',
    metaTag: 'Files · SHA-256 & batch rename',
    shortDesc:
      'Inspect file types and SHA-256 checksums, remove exact duplicates, and batch rename files into a ZIP.',
    category: 'files',
    keywords: ['rename', 'batch', 'duplicate', 'hash', 'inspect', 'zip'],
  },

  // Security & Privacy Tools (2)
  {
    id: 'password-toolkit',
    slug: 'password-entropy-checker',
    name: 'Password & Entropy Checker',
    breadcrumbLabel: 'Password & Strength',
    categoryLabel: 'Security Tools',
    metaTag: 'Security · Web Crypto CSPRNG',
    shortDesc:
      'Generate cryptographically random passwords and inspect entropy bits completely offline.',
    category: 'security',
    keywords: ['password', 'generator', 'entropy', 'strength', 'security'],
  },
  {
    id: 'text-redactor',
    slug: 'privacy-text-redactor',
    name: 'Privacy Text Redactor',
    breadcrumbLabel: 'Text Redactor',
    categoryLabel: 'Security Tools',
    metaTag: 'Privacy · Mask PII & secrets',
    shortDesc:
      'Automatically redact emails, phone numbers, IPv4 addresses, card/ID digits, and custom terms.',
    category: 'security',
    keywords: ['redact', 'mask', 'pii', 'email', 'privacy', 'logs'],
  },
  {
    id: 'aes-file-vault',
    slug: 'aes-256-gcm-file-vault',
    name: 'AES-256-GCM File Vault',
    breadcrumbLabel: 'AES-256 File Vault',
    categoryLabel: 'Security Tools',
    metaTag: 'Security · Authenticated encryption',
    shortDesc:
      'Encrypt any file locally with PBKDF2 + AES-256-GCM (.bfenc) and decrypt with your passphrase.',
    category: 'security',
    keywords: ['encrypt', 'decrypt', 'aes', 'gcm', 'vault', 'password', 'lock'],
  },
  {
    id: 'qr-toolkit',
    slug: 'qr-code-generator-scanner',
    name: 'QR Code Generator & Scanner',
    breadcrumbLabel: 'QR Generator & Scanner',
    categoryLabel: 'Security Tools',
    metaTag: 'QR · URL, Wi-Fi, UPI, Scan',
    shortDesc:
      'Generate customizable PNG/SVG QR codes (URL, Wi-Fi, UPI, vCard) and decode QR images or camera frames offline.',
    category: 'security',
    keywords: ['qr', 'qrcode', 'scanner', 'wifi', 'upi', 'vcard', 'barcode', 'scan image'],
  },

  // Calculators & Everyday Utilities (2)
  {
    id: 'finance-calc',
    slug: 'gst-emi-sip-calculator',
    name: 'GST, EMI, SIP & % Calculator',
    breadcrumbLabel: 'GST, EMI & SIP',
    categoryLabel: 'Calculators',
    metaTag: 'Calc · Tax, loans & wealth',
    shortDesc:
      'Compute CGST/SGST/IGST splits, loan EMI repayments, SIP projections, and percentage discounts.',
    category: 'calculators',
    keywords: ['gst', 'cgst', 'sgst', 'igst', 'emi', 'loan', 'sip', 'percentage', 'discount', 'finance', 'tax'],
    popular: true,
  },
  {
    id: 'utility-calc',
    slug: 'attendance-cgpa-date-units',
    name: 'Attendance, CGPA, Date & Units',
    breadcrumbLabel: 'Date, Units & Student',
    categoryLabel: 'Calculators',
    metaTag: 'Calc · Student & everyday',
    shortDesc:
      'Plan required class attendance, convert CGPA to %, measure age/date spans, and convert units.',
    category: 'calculators',
    keywords: ['attendance', '75%', 'bunk', 'cgpa', 'percentage', 'age', 'date', 'unit', 'converter'],
  },

  // Productivity & Business Tools (3)
  {
    id: 'invoice-generator',
    slug: 'pdf-invoice-generator',
    name: 'PDF Invoice Generator',
    breadcrumbLabel: 'Invoice PDF',
    categoryLabel: 'Productivity',
    metaTag: 'Business · A4 PDF & preview',
    shortDesc:
      'Create GST-ready invoices with live PDF preview and instant local download without sign-ups.',
    category: 'productivity',
    keywords: ['invoice', 'tax invoice', 'bill', 'pdf', 'gst', 'freelance', 'business', 'a4'],
  },
  {
    id: 'pomodoro-notes',
    slug: 'pomodoro-tasks-notes',
    name: 'Pomodoro, Tasks & Notes',
    breadcrumbLabel: 'Pomodoro & Notes',
    categoryLabel: 'Productivity',
    metaTag: 'Focus · Timer & local notes',
    shortDesc:
      '25/5/15 Pomodoro focus timer, task checklist, and local autosaving notes with .md/.json export.',
    category: 'productivity',
    keywords: ['pomodoro', 'timer', 'todo', 'checklist', 'notes', 'focus'],
  },
  {
    id: 'expense-splitter',
    slug: 'group-expense-splitter',
    name: 'Group Expense Splitter',
    breadcrumbLabel: 'Expense Splitter',
    categoryLabel: 'Productivity',
    metaTag: 'Bills · Settlement planner',
    shortDesc:
      'Split trip or group expenses locally and calculate minimum settlement transfers.',
    category: 'productivity',
    keywords: ['expense', 'split', 'bills', 'trip', 'settle', 'friends'],
  },
];
