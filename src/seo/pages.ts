export type SeoPageKey =
  | 'home'
  | 'directory'
  | 'category-pdf'
  | 'category-images'
  | 'category-developer'
  | 'category-text'
  | 'category-files'
  | 'category-security'
  | 'category-calculators'
  | 'category-productivity'
  | 'about'
  | 'about-grawity'
  | 'founder'
  | 'privacy'
  | 'security'
  | 'terms'
  | 'contact'
  | 'guides'
  | 'merge-pdf'
  | 'split-pdf'
  | 'compress-pdf'
  | 'rotate-reorder-pdf'
  | 'pdf-to-images'
  | 'images-to-pdf'
  | 'sign-pdf'
  | 'watermark-pdf'
  | 'metadata-flatten-pdf'
  | 'document-scanner'
  | 'image-compressor'
  | 'image-studio'
  | 'image-cropper'
  | 'exif-metadata-remover'
  | 'image-base64-color-picker'
  | 'image-blur-redact-watermark'
  | 'json-formatter'
  | 'jwt-decoder'
  | 'base64-url-codec'
  | 'regex-tester'
  | 'code-text-diff'
  | 'uuid-hash-generator'
  | 'timestamp-converter'
  | 'sql-css-formatter'
  | 'word-reading-counter'
  | 'case-slug-converter'
  | 'text-cleaner-deduper'
  | 'markdown-editor-preview'
  | 'zip-creator-extractor'
  | 'csv-viewer-converter'
  | 'file-inspector-batch-renamer'
  | 'password-entropy-checker'
  | 'privacy-text-redactor'
  | 'aes-256-gcm-file-vault'
  | 'qr-code-generator-scanner'
  | 'gst-emi-sip-calculator'
  | 'attendance-cgpa-date-units'
  | 'pdf-invoice-generator'
  | 'pomodoro-tasks-notes'
  | 'group-expense-splitter';

export interface SeoPageMeta {
  key: SeoPageKey;
  path: string;
  title: string;
  description: string;
  h1: string;
  type:
    | 'WebPage'
    | 'CollectionPage'
    | 'AboutPage'
    | 'ProfilePage'
    | 'ContactPage';
}

export const SEO_PAGES: Record<SeoPageKey, SeoPageMeta> = {
  home: {
    key: 'home',
    path: '/',
    title: 'BitsFlow – Free Online PDF, Image & Developer Tools',
    description:
      'BitsFlow by Grawity offers free online PDF, image, developer, text, security, calculator, and productivity tools processed locally in your browser with no sign-up required.',
    h1: 'What do you want to do today?',
    type: 'WebPage',
  },
  directory: {
    key: 'directory',
    path: '/tools',
    title: 'All 38 Free Browser Tools Directory | BitsFlow',
    description:
      'Browse all 38 free client-side tools on BitsFlow by Grawity across PDF, Image, Developer, Text, File, Security, Calculator, and Productivity categories.',
    h1: 'All Tools (38)',
    type: 'CollectionPage',
  },
  'category-pdf': {
    key: 'category-pdf',
    path: '/tools/pdf',
    title: 'Free PDF Tools Online – Merge, Split & Compress PDFs | BitsFlow',
    description:
      'Explore BitsFlow PDF tools to merge, split, compress, rotate, sign, watermark, and inspect PDF files locally in your browser.',
    h1: 'PDF Tools',
    type: 'CollectionPage',
  },
  'category-images': {
    key: 'category-images',
    path: '/tools/images',
    title: 'Free Online Image Tools – Compress, Resize & Convert | BitsFlow',
    description:
      'Compress images to exact KB limits, batch resize, crop presets, blur/redact, and strip EXIF metadata locally in your browser with BitsFlow.',
    h1: 'Image Studio',
    type: 'CollectionPage',
  },
  'category-developer': {
    key: 'category-developer',
    path: '/tools/developer',
    title: 'Free Developer Tools Online – JSON, JWT, Base64 & More | BitsFlow',
    description:
      'Format JSON and generate TypeScript interfaces, decode JWTs, encode Base64, test regex, diff code, and compute hashes locally with BitsFlow.',
    h1: 'Developer Tools',
    type: 'CollectionPage',
  },
  'category-text': {
    key: 'category-text',
    path: '/tools/text',
    title: 'Free Online Text Tools – Word Counter & Text Utilities | BitsFlow',
    description:
      'Count words and reading time, convert casing and slugs, clean duplicate lines, and preview Markdown locally with BitsFlow.',
    h1: 'Text & Writing Tools',
    type: 'CollectionPage',
  },
  'category-files': {
    key: 'category-files',
    path: '/tools/files',
    title: 'Free File & Data Tools Online – ZIP, CSV & File Utilities | BitsFlow',
    description:
      'Create and safely extract ZIP archives with Zip-Slip guards, inspect SHA-256 checksums, batch rename files, and convert CSV ↔ JSON locally.',
    h1: 'File & Data Tools',
    type: 'CollectionPage',
  },
  'category-security': {
    key: 'category-security',
    path: '/tools/security',
    title: 'Privacy & Security Tools Online | BitsFlow',
    description:
      'Encrypt files with AES-256-GCM, check password entropy offline, and redact emails, phones, or secrets from text logs locally in your browser.',
    h1: 'Security & Privacy Tools',
    type: 'CollectionPage',
  },
  'category-calculators': {
    key: 'category-calculators',
    path: '/tools/calculators',
    title: 'Free Online Calculators – GST, EMI, Date & More | BitsFlow',
    description:
      'Calculate CGST/SGST/IGST splits, loan EMIs, SIP projections, attendance targets, CGPA percentages, date spans, and units with BitsFlow.',
    h1: 'Calculators & Utilities',
    type: 'CollectionPage',
  },
  'category-productivity': {
    key: 'category-productivity',
    path: '/tools/productivity',
    title: 'Free Productivity & Business Tools Online | BitsFlow',
    description:
      'Generate A4 GST PDF invoices, run Pomodoro focus sessions with local autosaving notes, and split group expenses locally with BitsFlow.',
    h1: 'Productivity & Business',
    type: 'CollectionPage',
  },
  about: {
    key: 'about',
    path: '/about',
    title: 'About BitsFlow – Free Online PDF, Image & Developer Tools',
    description:
      'Discover BitsFlow, a free online utility platform by Grawity offering PDF, image, developer, text, file and productivity tools in one place.',
    h1: 'About BitsFlow',
    type: 'AboutPage',
  },
  'about-grawity': {
    key: 'about-grawity',
    path: '/about/grawity',
    title: 'Grawity – The Brand Behind BitsFlow',
    description:
      'Discover Grawity, founded by Saifullah Siddiqui—building education technology products, custom software on client demand, and the BitsFlow platform.',
    h1: 'Built by Grawity',
    type: 'AboutPage',
  },
  founder: {
    key: 'founder',
    path: '/about/founder',
    title: 'Saifullah Siddiqui – Founder of Grawity & Creator of BitsFlow',
    description:
      'Meet Saifullah Siddiqui, founder of Grawity and creator of BitsFlow, delivering custom client software, education technology, and web utilities.',
    h1: 'Saifullah Siddiqui',
    type: 'ProfilePage',
  },
  privacy: {
    key: 'privacy',
    path: '/privacy',
    title: 'Privacy Policy | BitsFlow',
    description:
      'Read the BitsFlow privacy policy to see how supported PDF, image, developer, and utility operations run locally in your browser without file uploads.',
    h1: 'Your files. Your device. Your privacy.',
    type: 'WebPage',
  },
  security: {
    key: 'security',
    path: '/security',
    title: 'Security & Local File Processing | BitsFlow',
    description:
      'Review BitsFlow security architecture, browser-only execution, Zip-Slip protections, AES-256-GCM limitations, and responsible usage notes.',
    h1: 'Security at BitsFlow',
    type: 'WebPage',
  },
  terms: {
    key: 'terms',
    path: '/terms',
    title: 'Terms of Use | BitsFlow',
    description:
      'Read the terms governing your use of BitsFlow online tools, offline browser processing, and output verification.',
    h1: 'Terms of Use',
    type: 'WebPage',
  },
  contact: {
    key: 'contact',
    path: '/contact',
    title: 'Contact BitsFlow | Grawity',
    description:
      'Reach the BitsFlow team through Grawity and Saifullah Siddiqui for bug reports, feature requests, and security feedback.',
    h1: 'Contact BitsFlow',
    type: 'ContactPage',
  },
  guides: {
    key: 'guides',
    path: '/guides',
    title: 'Guides & Tutorials – PDF, Image and Developer Tools | BitsFlow',
    description:
      'Step-by-step guides for merging PDFs, compressing photos under exact KB limits, inspecting JSON/JWTs, and working safely in the browser.',
    h1: 'Guides & Tutorials',
    type: 'CollectionPage',
  },
  'merge-pdf': {
    key: 'merge-pdf',
    path: '/tools/merge-pdf',
    title: 'Merge PDF Online Free – Combine PDF Files | BitsFlow',
    description:
      'Combine multiple PDF files in order, filter page ranges, preview pages, and download your merged PDF locally without uploading to servers.',
    h1: 'Merge PDF',
    type: 'WebPage',
  },
  'split-pdf': {
    key: 'split-pdf',
    path: '/tools/split-pdf',
    title: 'Split PDF Online Free – Extract Pages & Ranges | BitsFlow',
    description:
      'Split PDF files by page range, extract specific pages, remove unwanted pages, or download split documents as a ZIP locally in your browser.',
    h1: 'Split PDF',
    type: 'WebPage',
  },
  'compress-pdf': {
    key: 'compress-pdf',
    path: '/tools/compress-pdf',
    title: 'Compress PDF Online – Reduce PDF File Size | BitsFlow',
    description:
      'Shrink large PDF files locally in your browser with Smart Vector optimization or calibrated DPI/quality presets and preview output before saving.',
    h1: 'Compress PDF',
    type: 'WebPage',
  },
  'rotate-reorder-pdf': {
    key: 'rotate-reorder-pdf',
    path: '/tools/rotate-reorder-pdf',
    title: 'Rotate & Reorder PDF Pages Online | BitsFlow',
    description:
      'Rotate PDF pages 90°, 180°, or 270°, drag to reorder, duplicate, or remove pages locally in your browser with live page thumbnails.',
    h1: 'Rotate & Reorder PDF',
    type: 'WebPage',
  },
  'pdf-to-images': {
    key: 'pdf-to-images',
    path: '/tools/pdf-to-images',
    title: 'Convert PDF to Images Online – PNG, JPG & WebP | BitsFlow',
    description:
      'Render PDF pages as PNG, JPG, or WebP images locally in your browser at selectable resolution and export individual images or a ZIP.',
    h1: 'PDF to Images',
    type: 'WebPage',
  },
  'images-to-pdf': {
    key: 'images-to-pdf',
    path: '/tools/images-to-pdf',
    title: 'Convert Images to PDF Online | BitsFlow',
    description:
      'Convert PNG, JPG, WebP, or SVG images into an A4, Letter, or auto-fit PDF document locally without uploading files.',
    h1: 'Images to PDF',
    type: 'WebPage',
  },
  'sign-pdf': {
    key: 'sign-pdf',
    path: '/tools/sign-pdf',
    title: 'Sign PDF Online – Add a Visual Signature | BitsFlow',
    description:
      'Draw or type a visual signature image and place it on any PDF page locally in your browser. Not a cryptographic PKI digital signature.',
    h1: 'Sign PDF (Visual)',
    type: 'WebPage',
  },
  'watermark-pdf': {
    key: 'watermark-pdf',
    path: '/tools/watermark-pdf',
    title: 'Add Watermark & Page Numbers to PDF | BitsFlow',
    description:
      'Stamp diagonal, centered, or tiled text watermarks and automatic page numbers onto selected PDF pages locally in your browser.',
    h1: 'Watermark & Numbers',
    type: 'WebPage',
  },
  'metadata-flatten-pdf': {
    key: 'metadata-flatten-pdf',
    path: '/tools/metadata-flatten-pdf',
    title: 'Inspect & Flatten PDF Metadata | BitsFlow',
    description:
      'View and edit PDF document metadata properties, strip author/creator fields, and flatten form fields locally in your browser.',
    h1: 'Metadata & Flatten',
    type: 'WebPage',
  },
  'document-scanner': {
    key: 'document-scanner',
    path: '/tools/document-scanner',
    title: 'Free Online Document Scanner – Auto Crop & Clean PDF | BitsFlow',
    description:
      'Scan documents, receipts, and notes locally in your browser with automatic corner detection, 4-point perspective correction, shadow removal, and PDF export.',
    h1: 'Document Scanner',
    type: 'WebPage',
  },
  'image-compressor': {
    key: 'image-compressor',
    path: '/tools/image-compressor',
    title: 'Exact KB Image Compressor Online – 20KB, 50KB, 100KB | BitsFlow',
    description:
      'Compress JPG, PNG, and WebP photos or signatures under exact KB file-size limits (20 KB, 50 KB, 100 KB, or custom) locally in your browser.',
    h1: 'Exact KB Compressor',
    type: 'WebPage',
  },
  'image-studio': {
    key: 'image-studio',
    path: '/tools/image-studio',
    title: 'Image Studio – Batch Resize & Convert Images | BitsFlow',
    description:
      'Batch resize, compress, and convert PNG, JPG, WebP, and SVG images locally with live quality and size comparison.',
    h1: 'Image Studio',
    type: 'WebPage',
  },
  'image-cropper': {
    key: 'image-cropper',
    path: '/tools/image-cropper',
    title: 'Crop Images Online – Preset & Passport Cropper | BitsFlow',
    description:
      'Crop images with interactive handles or preset aspect ratios (1:1, 16:9, 35×45mm passport, signature) locally in your browser.',
    h1: 'Image Cropper',
    type: 'WebPage',
  },
  'exif-metadata-remover': {
    key: 'exif-metadata-remover',
    path: '/tools/exif-metadata-remover',
    title: 'Remove EXIF & GPS Metadata from Images | BitsFlow',
    description:
      'Inspect and strip hidden EXIF camera details and GPS coordinates from photos locally in your browser before sharing.',
    h1: 'EXIF Metadata Remover',
    type: 'WebPage',
  },
  'image-base64-color-picker': {
    key: 'image-base64-color-picker',
    path: '/tools/image-base64-color-picker',
    title: 'Image Base64 Converter & Color Picker | BitsFlow',
    description:
      'Convert images to Base64 Data URIs / CSS snippets and sample HEX, RGB, and HSL colors directly from pixels in your browser.',
    h1: 'Image Base64 & Color Picker',
    type: 'WebPage',
  },
  'image-blur-redact-watermark': {
    key: 'image-blur-redact-watermark',
    path: '/tools/image-blur-redact-watermark',
    title: 'Blur, Redact & Watermark Images Online | BitsFlow',
    description:
      'Pixelate, blur, or blackout sensitive regions on screenshots and documents and apply text watermarks locally in your browser.',
    h1: 'Image Blur, Redact & Watermark',
    type: 'WebPage',
  },
  'json-formatter': {
    key: 'json-formatter',
    path: '/tools/json-formatter',
    title: 'JSON Formatter, Validator & JSON to TypeScript | BitsFlow',
    description:
      'Beautify or minify JSON, inspect syntax errors with line numbers, and generate TypeScript interfaces locally in your browser.',
    h1: 'JSON Formatter & TS',
    type: 'WebPage',
  },
  'jwt-decoder': {
    key: 'jwt-decoder',
    path: '/tools/jwt-decoder',
    title: 'JWT Decoder Online – Inspect JSON Web Tokens | BitsFlow',
    description:
      'Inspect JWT header and payload claims locally with readable timestamps and expiry status. Decoding does not verify cryptographic signatures.',
    h1: 'JWT Decoder',
    type: 'WebPage',
  },
  'base64-url-codec': {
    key: 'base64-url-codec',
    path: '/tools/base64-url-codec',
    title: 'Base64 & URL Encoder / Decoder Online | BitsFlow',
    description:
      'Encode and decode UTF-8 Base64, URL-safe Base64, and URL query strings locally in your browser.',
    h1: 'Base64 & URL Codec',
    type: 'WebPage',
  },
  'regex-tester': {
    key: 'regex-tester',
    path: '/tools/regex-tester',
    title: 'Regex Tester Online – Test Regular Expressions | BitsFlow',
    description:
      'Test JavaScript regular expressions with flags, live match highlighting, and capture group breakdown locally in your browser.',
    h1: 'Regex Tester',
    type: 'WebPage',
  },
  'code-text-diff': {
    key: 'code-text-diff',
    path: '/tools/code-text-diff',
    title: 'Code & Text Diff Checker Online | BitsFlow',
    description:
      'Compare two code blocks or text snippets line-by-line with additions, removals, and unchanged context locally in your browser.',
    h1: 'Code & Text Diff',
    type: 'WebPage',
  },
  'uuid-hash-generator': {
    key: 'uuid-hash-generator',
    path: '/tools/uuid-hash-generator',
    title: 'UUID v4 & SHA-256 / SHA-512 Hash Generator | BitsFlow',
    description:
      'Generate cryptographically random UUID v4 batches and compute SHA-256 and SHA-512 checksums for text or files via Web Crypto API.',
    h1: 'UUID & Hash Generator',
    type: 'WebPage',
  },
  'timestamp-converter': {
    key: 'timestamp-converter',
    path: '/tools/timestamp-converter',
    title: 'Unix Timestamp Converter Online | BitsFlow',
    description:
      'Convert Unix seconds or milliseconds to ISO-8601, UTC, local date/time, and relative time locally in your browser.',
    h1: 'Timestamp Converter',
    type: 'WebPage',
  },
  'sql-css-formatter': {
    key: 'sql-css-formatter',
    path: '/tools/sql-css-formatter',
    title: 'SQL & CSS Formatter and Minifier Online | BitsFlow',
    description:
      'Format or minify SQL queries and CSS stylesheets cleanly in your browser without sending source code to external servers.',
    h1: 'SQL & CSS Formatter',
    type: 'WebPage',
  },
  'word-reading-counter': {
    key: 'word-reading-counter',
    path: '/tools/word-reading-counter',
    title: 'Word Counter & Reading Time Calculator | BitsFlow',
    description:
      'Count words, characters, sentences, paragraphs, estimated reading time, and repeated keywords locally in your browser.',
    h1: 'Word & Reading Counter',
    type: 'WebPage',
  },
  'case-slug-converter': {
    key: 'case-slug-converter',
    path: '/tools/case-slug-converter',
    title: 'Case Converter & URL Slug Generator | BitsFlow',
    description:
      'Convert text between Title Case, UPPERCASE, lowercase, camelCase, snake_case, kebab-case, and SEO URL slugs locally.',
    h1: 'Case & Slug Converter',
    type: 'WebPage',
  },
  'text-cleaner-deduper': {
    key: 'text-cleaner-deduper',
    path: '/tools/text-cleaner-deduper',
    title: 'Text Cleaner & Duplicate Line Remover | BitsFlow',
    description:
      'Remove extra spaces and blank lines, deduplicate lines, sort lists, and run bulk Find & Replace locally in your browser.',
    h1: 'Text Cleaner & Dedupe',
    type: 'WebPage',
  },
  'markdown-editor-preview': {
    key: 'markdown-editor-preview',
    path: '/tools/markdown-editor-preview',
    title: 'Markdown Editor & Live Preview Online | BitsFlow',
    description:
      'Write Markdown with sanitized live HTML preview and export your document as .md or .html locally in your browser.',
    h1: 'Markdown Editor & Preview',
    type: 'WebPage',
  },
  'zip-creator-extractor': {
    key: 'zip-creator-extractor',
    path: '/tools/zip-creator-extractor',
    title: 'ZIP Creator & Safe Extractor Online | BitsFlow',
    description:
      'Bundle files into ZIP archives or inspect and safely extract ZIP contents locally with Zip-Slip path traversal protections.',
    h1: 'ZIP Creator & Safe Extractor',
    type: 'WebPage',
  },
  'csv-viewer-converter': {
    key: 'csv-viewer-converter',
    path: '/tools/csv-viewer-converter',
    title: 'CSV Viewer & CSV to JSON Converter | BitsFlow',
    description:
      'Inspect CSV files as a filterable table and convert cleanly between CSV and JSON formats locally in your browser.',
    h1: 'CSV Viewer & CSV ↔ JSON',
    type: 'WebPage',
  },
  'file-inspector-batch-renamer': {
    key: 'file-inspector-batch-renamer',
    path: '/tools/file-inspector-batch-renamer',
    title: 'File Inspector & Batch Renamer | BitsFlow',
    description:
      'Inspect file MIME types and SHA-256 hashes, detect exact duplicate files, and batch rename files into a downloadable ZIP locally.',
    h1: 'File Inspector & Batch Renamer',
    type: 'WebPage',
  },
  'password-entropy-checker': {
    key: 'password-entropy-checker',
    path: '/tools/password-entropy-checker',
    title: 'Password Generator & Entropy Checker | BitsFlow',
    description:
      'Generate cryptographically random passwords via Web Crypto API and inspect entropy offline. Avoid entering passwords you actively use.',
    h1: 'Password & Entropy Checker',
    type: 'WebPage',
  },
  'privacy-text-redactor': {
    key: 'privacy-text-redactor',
    path: '/tools/privacy-text-redactor',
    title: 'Privacy Text Redactor Online | BitsFlow',
    description:
      'Mask emails, phone numbers, IPv4 addresses, and custom patterns locally. Always inspect final output as pattern redaction can miss items.',
    h1: 'Privacy Text Redactor',
    type: 'WebPage',
  },
  'aes-256-gcm-file-vault': {
    key: 'aes-256-gcm-file-vault',
    path: '/tools/aes-256-gcm-file-vault',
    title: 'AES-256-GCM File Vault – Browser Encryption | BitsFlow',
    description:
      'Encrypt and decrypt compatible files locally using PBKDF2 + AES-256-GCM via Web Crypto API. Lost passphrases cannot be recovered.',
    h1: 'AES-256-GCM File Vault',
    type: 'WebPage',
  },
  'qr-code-generator-scanner': {
    key: 'qr-code-generator-scanner',
    path: '/tools/qr-code-generator-scanner',
    title: 'QR Code Generator & Scanner Online – Wi-Fi, UPI, vCard | BitsFlow',
    description:
      'Generate crisp PNG/SVG QR codes for URLs, Wi-Fi networks, UPI payments, and vCards, or scan QR codes from images and camera locally.',
    h1: 'QR Code Generator & Scanner',
    type: 'WebPage',
  },
  'gst-emi-sip-calculator': {
    key: 'gst-emi-sip-calculator',
    path: '/tools/gst-emi-sip-calculator',
    title: 'GST, EMI, SIP & Percentage Calculator | BitsFlow',
    description:
      'Calculate Indian CGST/SGST/IGST splits, loan EMI schedules, SIP projections, and percentage discounts locally in your browser.',
    h1: 'GST, EMI, SIP & % Calculator',
    type: 'WebPage',
  },
  'attendance-cgpa-date-units': {
    key: 'attendance-cgpa-date-units',
    path: '/tools/attendance-cgpa-date-units',
    title: 'Attendance, CGPA, Date & Unit Calculator | BitsFlow',
    description:
      'Plan required lecture attendance, convert CGPA to percentage, measure age/date spans, and convert units locally in your browser.',
    h1: 'Attendance, CGPA, Date & Units',
    type: 'WebPage',
  },
  'pdf-invoice-generator': {
    key: 'pdf-invoice-generator',
    path: '/tools/pdf-invoice-generator',
    title: 'Free PDF Invoice Generator Online | BitsFlow',
    description:
      'Create GST-ready A4 PDF invoices with live preview, automatic tax totals, and instant local download with no account needed.',
    h1: 'PDF Invoice Generator',
    type: 'WebPage',
  },
  'pomodoro-tasks-notes': {
    key: 'pomodoro-tasks-notes',
    path: '/tools/pomodoro-tasks-notes',
    title: 'Pomodoro Timer, Tasks & Local Notes | BitsFlow',
    description:
      'Focus with a 25/5/15 Pomodoro timer, track daily tasks, and keep autosaving local notes exportable as Markdown or JSON.',
    h1: 'Pomodoro, Tasks & Notes',
    type: 'WebPage',
  },
  'group-expense-splitter': {
    key: 'group-expense-splitter',
    path: '/tools/group-expense-splitter',
    title: 'Group Expense Splitter – Split Bills Online | BitsFlow',
    description:
      'Split trip or shared group expenses locally in your browser and compute simplified minimum settlement transfers.',
    h1: 'Group Expense Splitter',
    type: 'WebPage',
  },
};
