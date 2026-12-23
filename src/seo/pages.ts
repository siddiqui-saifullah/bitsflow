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
  | 'create-pdf'
  | 'pdf-editor'
  | 'pdf-to-excel'
  | 'excel-to-pdf'
  | 'pdf-to-word'
  | 'word-to-pdf'
  | 'image-compressor'
  | 'image-studio'
  | 'image-cropper'
  | 'exif-metadata-remover'
  | 'image-base64-color-picker'
  | 'image-blur-redact-watermark'
  | 'background-remover'
  | 'watermark-remover'
  | 'image-to-text-ocr'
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

export interface SeoFaqItem {
  q: string;
  a: string;
}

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
  keywords: string[];
  faqs?: SeoFaqItem[];
}

export const SEO_PAGES: Record<SeoPageKey, SeoPageMeta> = {
  home: {
    key: 'home',
    path: '/',
    title: 'BitsFlow – Free Online PDF, Image, Dev & Utility Tools',
    description:
      'Merge & compress PDFs without losing quality, shrink photos to exact KB limits, scan documents, format JSON, and calculate GST/EMI locally in your browser with no sign-up.',
    h1: 'What do you want to do today?',
    type: 'WebPage',
    keywords: [
      'BitsFlow',
      'BitsFlow by Grawity',
      'free online PDF tools',
      'merge PDF online free no sign up',
      'compress PDF without losing quality',
      'image compressor in KB',
      'online document scanner PDF',
      'JSON formatter online',
      'free browser utilities',
    ],
    faqs: [
      {
        q: 'Is BitsFlow completely free with no sign-up?',
        a: 'Yes. All 49 utilities on BitsFlow work immediately without creating an account, paywalls, or watermarks.',
      },
      {
        q: 'Do BitsFlow tools upload my files to a server?',
        a: 'No. Supported PDF, image, developer, security, and archive tools run locally inside your browser tab so files stay on your device.',
      },
    ],
  },
  directory: {
    key: 'directory',
    path: '/tools',
    title: 'All 49 Free Online Tools Directory | BitsFlow',
    description:
      'Browse all 49 free utility tools on BitsFlow by Grawity across PDF, Image, Developer, Text, File, Security, Calculator, and Productivity categories.',
    h1: 'All Tools (49)',
    type: 'CollectionPage',
    keywords: [
      'free online utility tools',
      'BitsFlow tools directory',
      'client-side web tools',
      'no upload PDF and image tools',
      'developer and student calculators',
    ],
  },
  'category-pdf': {
    key: 'category-pdf',
    path: '/tools/pdf',
    title: 'Free PDF Tools Online – Merge, Split, Scan & Compress | BitsFlow',
    description:
      'Merge multiple PDFs, reduce PDF size without losing quality, split pages, scan documents to PDF, create PDFs, add visual signatures, and strip metadata locally.',
    h1: 'PDF Tools',
    type: 'CollectionPage',
    keywords: [
      'free PDF tools online',
      'merge PDF online free',
      'compress PDF without losing quality',
      'split PDF pages online',
      'scan to PDF browser',
      'create PDF online free',
      'PDF tools no upload',
    ],
  },
  'category-images': {
    key: 'category-images',
    path: '/tools/images',
    title: 'Free Image Tools Online – Compress to KB, Resize & Crop | BitsFlow',
    description:
      'Compress JPG, PNG, and WebP photos to exact KB limits (20KB, 50KB, 100KB), crop 35×45mm passport photos, blur sensitive areas, and strip EXIF/GPS locally.',
    h1: 'Image Studio',
    type: 'CollectionPage',
    keywords: [
      'image compressor in KB',
      'reduce photo size 20kb 50kb 100kb',
      'passport photo cropper online',
      'UPSC SSC photo signature resizer',
      'remove EXIF GPS metadata',
      'blur and redact image online',
    ],
  },
  'category-developer': {
    key: 'category-developer',
    path: '/tools/developer',
    title: 'Free Developer Tools Online – JSON, JWT, Regex & Diff | BitsFlow',
    description:
      'Beautify and validate JSON, generate TypeScript interfaces, decode JWTs locally, encode Base64/URLs, test regex, diff code side-by-side, and compute SHA-256 hashes.',
    h1: 'Developer Tools',
    type: 'CollectionPage',
    keywords: [
      'free online developer tools',
      'JSON formatter and validator',
      'JWT decoder online',
      'online regex tester',
      'side by side diff checker',
      'Base64 URL encoder decoder',
      'SHA-256 UUID generator',
    ],
  },
  'category-text': {
    key: 'category-text',
    path: '/tools/text',
    title: 'Free Text Tools Online – Word Counter, Case & Markdown | BitsFlow',
    description:
      'Count words and reading time, convert text casing and SEO URL slugs, remove duplicate lines, and preview sanitized Markdown HTML locally in your browser.',
    h1: 'Text & Writing Tools',
    type: 'CollectionPage',
    keywords: [
      'free online text tools',
      'word counter and reading time',
      'case converter uppercase lowercase',
      'URL slug generator',
      'remove duplicate lines online',
      'markdown editor live preview',
    ],
  },
  'category-files': {
    key: 'category-files',
    path: '/tools/files',
    title: 'Free File Tools Online – ZIP Extractor, CSV & Renamer | BitsFlow',
    description:
      'Create ZIP files, safely extract archives with Zip-Slip path guards, view CSV spreadsheets, convert CSV to JSON, check SHA-256 hashes, and batch rename files locally.',
    h1: 'File & Data Tools',
    type: 'CollectionPage',
    keywords: [
      'ZIP creator and extractor online',
      'unzip files in browser safely',
      'CSV viewer online',
      'CSV to JSON converter',
      'batch file renamer ZIP',
      'SHA-256 checksum verifier',
    ],
  },
  'category-security': {
    key: 'category-security',
    path: '/tools/security',
    title: 'Free Privacy & Security Tools – AES Vault, QR & Redact | BitsFlow',
    description:
      'Encrypt files with AES-256-GCM, check password entropy offline, redact PII from logs, and generate or scan UPI, Wi-Fi, and URL QR codes privately in your browser.',
    h1: 'Security & Privacy Tools',
    type: 'CollectionPage',
    keywords: [
      'AES-256-GCM file encryption browser',
      'offline password generator entropy',
      'privacy text redactor PII',
      'free QR code generator UPI WiFi',
      'online QR scanner from image',
    ],
  },
  'category-calculators': {
    key: 'category-calculators',
    path: '/tools/calculators',
    title: 'Free Calculators – GST, EMI, SIP, CGPA & 75% Attendance | BitsFlow',
    description:
      'Calculate Indian CGST/SGST/IGST splits, loan EMIs, SIP mutual fund projections, 75% lecture attendance targets, CGPA to percentage, age/date spans, and unit conversions.',
    h1: 'Calculators & Utilities',
    type: 'CollectionPage',
    keywords: [
      'online GST calculator India',
      'CGST SGST IGST split calculator',
      'loan EMI calculator',
      'SIP mutual fund calculator',
      '75% attendance calculator',
      'CGPA to percentage converter',
    ],
  },
  'category-productivity': {
    key: 'category-productivity',
    path: '/tools/productivity',
    title: 'Free Productivity Tools – PDF Invoice, Pomodoro & Split | BitsFlow',
    description:
      'Generate GST-ready A4 tax invoice PDFs, track deep work with a 25/5/15 Pomodoro timer & local notes, and split trip/group bills cleanly in your browser.',
    h1: 'Productivity & Business',
    type: 'CollectionPage',
    keywords: [
      'free tax invoice maker PDF',
      'GST invoice generator online',
      'Pomodoro timer and tasks offline',
      'group expense splitter trip bills',
    ],
  },
  about: {
    key: 'about',
    path: '/about',
    title: 'About BitsFlow – Free Online PDF, Image & Developer Tools',
    description:
      'Discover BitsFlow, a free online utility platform by Grawity offering PDF, image, developer, text, file, security, and productivity tools in one private browser workspace.',
    h1: 'About BitsFlow',
    type: 'AboutPage',
    keywords: [
      'About BitsFlow',
      'BitsFlow by Grawity',
      'free online utility platform',
      'browser-based privacy tools',
    ],
  },
  'about-grawity': {
    key: 'about-grawity',
    path: '/about/grawity',
    title: 'Grawity – Software Products & Custom Development Behind BitsFlow',
    description:
      'Discover Grawity, founded by Saifullah Siddiqui—building BitsFlow, education technology products, and custom websites and web applications on client demand.',
    h1: 'Built by Grawity',
    type: 'AboutPage',
    keywords: [
      'Grawity',
      'Grawity software products',
      'BitsFlow by Grawity',
      'grawity.in',
      'custom software development',
    ],
  },
  founder: {
    key: 'founder',
    path: '/about/founder',
    title: 'Saifullah Siddiqui – Founder of Grawity & Creator of BitsFlow',
    description:
      'Meet Saifullah Siddiqui, founder of Grawity and creator of BitsFlow, building custom client software, education technology products, and client-side web utilities.',
    h1: 'Saifullah Siddiqui',
    type: 'ProfilePage',
    keywords: [
      'Saifullah Siddiqui',
      'Founder of Grawity',
      'Creator of BitsFlow',
      'saifullahsiddiqui.com',
    ],
  },
  privacy: {
    key: 'privacy',
    path: '/privacy',
    title: 'Privacy Policy – Local Browser File Processing | BitsFlow',
    description:
      'Read the BitsFlow privacy policy to see how supported PDF, image, developer, and utility operations run locally inside your browser without uploading files to servers.',
    h1: 'Your files. Your device. Your privacy.',
    type: 'WebPage',
    keywords: [
      'BitsFlow privacy policy',
      'client-side file processing privacy',
      'no upload PDF tools',
    ],
  },
  security: {
    key: 'security',
    path: '/security',
    title: 'Security Architecture & Local Processing | BitsFlow',
    description:
      'Review BitsFlow security architecture, browser-only execution, Zip-Slip archive protections, PBKDF2 + AES-256-GCM limitations, and responsible usage disclosures.',
    h1: 'Security at BitsFlow',
    type: 'WebPage',
    keywords: [
      'BitsFlow security',
      'Zip-Slip protection browser',
      'AES-256-GCM Web Crypto vault',
    ],
  },
  terms: {
    key: 'terms',
    path: '/terms',
    title: 'Terms of Use | BitsFlow',
    description:
      'Read the terms governing your use of BitsFlow free browser tools, local offline processing, and output verification.',
    h1: 'Terms of Use',
    type: 'WebPage',
    keywords: ['BitsFlow terms of use', 'free online tools terms'],
  },
  contact: {
    key: 'contact',
    path: '/contact',
    title: 'Contact BitsFlow & Grawity | Feedback & Custom Software',
    description:
      'Reach the BitsFlow team through Grawity and Saifullah Siddiqui for bug reports, feature requests, security disclosures, or custom software inquiries.',
    h1: 'Contact BitsFlow',
    type: 'ContactPage',
    keywords: ['contact BitsFlow', 'contact Grawity', 'Saifullah Siddiqui contact'],
  },
  guides: {
    key: 'guides',
    path: '/guides',
    title: 'How-To Guides – Merge PDF, Scan Docs & Compress to Exact KB | BitsFlow',
    description:
      'Practical tutorials for merging and compressing PDFs without losing quality, scanning receipts to clean PDFs, resizing exam photos to 20KB/50KB/100KB, and GST invoicing.',
    h1: 'Guides & Tutorials',
    type: 'CollectionPage',
    keywords: [
      'how to merge PDF files free',
      'how to compress image to 50kb 100kb',
      'how to scan documents to PDF',
      'Indian GST invoice guide',
    ],
  },
  'merge-pdf': {
    key: 'merge-pdf',
    path: '/tools/merge-pdf',
    title: 'Merge PDF Online Free – Combine PDF Files, No Sign-Up | BitsFlow',
    description:
      'Combine multiple PDF files in exact order, join PDF pages, filter custom page ranges, standardize A4/Letter sizes, and download merged PDFs locally with zero uploads.',
    h1: 'Merge PDF',
    type: 'WebPage',
    keywords: [
      'merge pdf online free',
      'combine pdf files',
      'join pdf pages without watermark',
      'merge pdf no sign up',
      'combine multiple pdf into one offline',
    ],
    faqs: [
      {
        q: 'How do I merge multiple PDF files without uploading them?',
        a: 'Drop your PDFs into BitsFlow Merge PDF, drag cards to set the order or filter page ranges, click Merge PDF, and download the combined file generated strictly in browser memory.',
      },
      {
        q: 'Does Merge PDF limit file count or add watermarks?',
        a: 'No watermarks and no sign-up required. You can combine up to 25 PDFs per batch directly on your device.',
      },
    ],
  },
  'split-pdf': {
    key: 'split-pdf',
    path: '/tools/split-pdf',
    title: 'Split PDF Online Free – Extract & Separate PDF Pages | BitsFlow',
    description:
      'Extract specific pages from a PDF, separate PDF pages into individual files, remove unwanted pages, or download split ranges as a clean ZIP locally.',
    h1: 'Split PDF',
    type: 'WebPage',
    keywords: [
      'split pdf online free',
      'extract pages from pdf',
      'separate pdf pages online',
      'remove pages from pdf',
      'pdf page extractor no upload',
    ],
    faqs: [
      {
        q: 'Can I extract non-contiguous page ranges like 1-3, 7, 10-12?',
        a: 'Yes. Enter custom page ranges or fixed page intervals, preview thumbnails before exporting, and save either one PDF or a ZIP of separated PDFs.',
      },
    ],
  },
  'compress-pdf': {
    key: 'compress-pdf',
    path: '/tools/compress-pdf',
    title: 'Compress PDF Online – Reduce Size Without Losing Quality | BitsFlow',
    description:
      'Reduce PDF file size locally without ruining clarity using Hybrid Smart Vector optimization or calibrated DPI/JPEG presets—ideal for 100KB, 500KB, and 1MB portal limits.',
    h1: 'Compress PDF',
    type: 'WebPage',
    keywords: [
      'compress pdf online free',
      'reduce pdf size without losing quality',
      'compress pdf to 100kb',
      'compress pdf under 1mb',
      'shrink pdf file size locally',
    ],
    faqs: [
      {
        q: 'How does BitsFlow keep text sharp when compressing PDFs?',
        a: 'Smart Vector mode trims redundant streams and recompresses embedded raster images while keeping native vector text intact; calibrated DPI presets handle scanned PDFs.',
      },
      {
        q: 'Can I compare original and compressed size before downloading?',
        a: 'Yes. BitsFlow calculates exact byte reduction and shows a live side-by-side preview of the compressed pages before you save.',
      },
    ],
  },
  'rotate-reorder-pdf': {
    key: 'rotate-reorder-pdf',
    path: '/tools/rotate-reorder-pdf',
    title: 'Rotate & Reorder PDF Pages Online – Organize PDF Free | BitsFlow',
    description:
      'Rotate upside-down PDF pages 90°, 180°, or 270°, drag and drop to rearrange page order, duplicate, or delete unwanted pages locally with live thumbnails.',
    h1: 'Rotate & Reorder PDF',
    type: 'WebPage',
    keywords: [
      'rotate pdf pages online',
      'reorder pdf pages free',
      'rearrange pdf pages drag and drop',
      'delete pages from pdf',
    ],
  },
  'pdf-to-images': {
    key: 'pdf-to-images',
    path: '/tools/pdf-to-images',
    title: 'PDF to JPG / PNG Converter Online – High-Res Export | BitsFlow',
    description:
      'Convert PDF pages to crisp PNG, JPG, or WebP images locally in your browser with selectable DPI resolution and instant ZIP or single-image download.',
    h1: 'PDF to Images',
    type: 'WebPage',
    keywords: [
      'pdf to jpg online free',
      'pdf to png converter high quality',
      'convert pdf pages to images',
      'pdf to webp locally',
    ],
  },
  'images-to-pdf': {
    key: 'images-to-pdf',
    path: '/tools/images-to-pdf',
    title: 'JPG & Images to PDF Converter Online – A4 & Auto-Fit | BitsFlow',
    description:
      'Convert JPG, PNG, WebP, or SVG photos into one clean A4, US Letter, or auto-fit PDF document locally in your browser without file uploads.',
    h1: 'Images to PDF',
    type: 'WebPage',
    keywords: [
      'jpg to pdf converter online free',
      'images to pdf A4',
      'png to pdf combiner',
      'convert photos to pdf without upload',
    ],
  },
  'sign-pdf': {
    key: 'sign-pdf',
    path: '/tools/sign-pdf',
    title: 'Sign PDF Online Free – Draw & Place Signature on PDF | BitsFlow',
    description:
      'Draw, type, or upload a signature image and place it onto any PDF page locally in your browser. Places a visual signature stamp (not a PKI digital certificate).',
    h1: 'Sign PDF (Visual)',
    type: 'WebPage',
    keywords: [
      'sign pdf online free',
      'add signature to pdf no sign up',
      'draw signature on pdf locally',
    ],
  },
  'watermark-pdf': {
    key: 'watermark-pdf',
    path: '/tools/watermark-pdf',
    title: 'Add Watermark & Page Numbers to PDF Online Free | BitsFlow',
    description:
      'Add diagonal, centered, or tiled text watermarks and automatic page numbers to selected PDF pages locally with live position preview.',
    h1: 'Watermark & Numbers',
    type: 'WebPage',
    keywords: [
      'add watermark to pdf online free',
      'add page numbers to pdf',
      'pdf bates stamp locally',
    ],
  },
  'metadata-flatten-pdf': {
    key: 'metadata-flatten-pdf',
    path: '/tools/metadata-flatten-pdf',
    title: 'PDF Metadata Editor & Flatten PDF Forms Online | BitsFlow',
    description:
      'View, edit, or strip hidden PDF author/creator metadata and flatten fillable PDF form fields locally in your browser for safer sharing.',
    h1: 'Metadata & Flatten',
    type: 'WebPage',
    keywords: [
      'remove pdf metadata online',
      'flatten pdf forms locally',
      'edit pdf author title properties',
    ],
  },
  'document-scanner': {
    key: 'document-scanner',
    path: '/tools/document-scanner',
    title: 'Online Document Scanner – Scan to Clean PDF, No Watermark | BitsFlow',
    description:
      'Scan paper notes, receipts, and IDs using your camera or photos with smart quad corner detection, perspective warp, Magic Color / B&W cleanup, and multi-page PDF export.',
    h1: 'Document Scanner',
    type: 'WebPage',
    keywords: [
      'online document scanner',
      'scan to pdf free no watermark',
      'browser camscanner alternative',
      'perspective crop receipt scanner',
      'scan notes to pdf black and white',
    ],
    faqs: [
      {
        q: 'How does BitsFlow Document Scanner clean camera photos?',
        a: 'It detects document boundaries automatically, applies perspective de-skewing with adjustable 4-corner handles, and removes uneven lighting using Magic Color or Crisp B&W enhancement before exporting to PDF.',
      },
      {
        q: 'Does it add a scanner watermark on exported PDFs?',
        a: 'No. Multi-page PDF exports are completely clean and processed strictly on your device.',
      },
    ],
  },
  'create-pdf': {
    key: 'create-pdf',
    path: '/tools/create-pdf',
    title: 'Create PDF Online Free – Write & Format PDF Documents | BitsFlow',
    description:
      'Create multi-page PDF documents locally from headings, paragraphs, bullet lists, tables, callouts, images, and Markdown syntax with instant A4/Letter preview.',
    h1: 'Create PDF',
    type: 'WebPage',
    keywords: [
      'create pdf online free',
      'pdf maker from text and tables',
      'write pdf document in browser',
      'markdown to pdf free no watermark',
    ],
    faqs: [
      {
        q: 'Can I mix formatted text, tables, and images when creating a PDF?',
        a: 'Yes. Combine headings, paragraphs, bullet lists, structured tables, callouts, images, or quick Markdown paste and preview real A4/Letter pages before saving.',
      },
    ],
  },
  'pdf-editor': {
    key: 'pdf-editor',
    path: '/tools/pdf-editor',
    title: 'Free Online PDF Editor – Edit Text, Annotate, Whiteout & Sign | BitsFlow',
    description:
      'Edit existing PDF text inline, add new text boxes, whiteout/redact areas, highlight, draw freehand shapes, and insert PNG/JPG images directly in your browser.',
    h1: 'PDF Editor',
    type: 'WebPage',
    keywords: [
      'free online pdf editor',
      'edit pdf text online free',
      'sejda alternative browser pdf editor',
      'whiteout pdf text online',
      'add image and text to pdf locally',
    ],
    faqs: [
      {
        q: 'Can I edit existing text inside a PDF file?',
        a: 'Yes. Click any detected text line on the page to mask the original text run cleanly and place your edited text inline with matched size, font, and color.',
      },
      {
        q: 'Are edited PDFs uploaded to external servers?',
        a: 'No. Page rendering, text-run extraction, annotations, and final PDF-lib assembly happen 100% inside your browser tab.',
      },
    ],
  },
  'pdf-to-excel': {
    key: 'pdf-to-excel',
    path: '/tools/pdf-to-excel',
    title: 'PDF to Excel Converter Online – Extract Tables to XLSX/CSV | BitsFlow',
    description:
      'Convert digital PDF tables and multi-column statements into styled Excel (.xlsx) workbooks or CSV files using X/Y coordinate column clustering locally.',
    h1: 'PDF to Excel',
    type: 'WebPage',
    keywords: [
      'pdf to excel converter free',
      'extract pdf tables to xlsx',
      'convert pdf statement to excel online',
      'pdf to csv table extractor',
    ],
    faqs: [
      {
        q: 'How accurately does BitsFlow detect PDF columns?',
        a: 'It reads exact X/Y glyph coordinates from digital PDFs, clusters text into baseline rows, detects vertical column gaps, and previews every table before XLSX export.',
      },
      {
        q: 'What are the browser memory limits for large PDFs?',
        a: 'Digital PDFs up to 150 MB (500 pages max) work smoothly with adjustable page ranges and cancellation. Scanned image-only PDFs without selectable text cannot be parsed as tables without OCR.',
      },
    ],
  },
  'excel-to-pdf': {
    key: 'excel-to-pdf',
    path: '/tools/excel-to-pdf',
    title: 'Excel to PDF Converter Online – XLSX & CSV to Paginated PDF | BitsFlow',
    description:
      'Convert Excel (.xlsx) workbooks and CSV spreadsheets into cleanly styled, auto-fitted paginated landscape or portrait vector PDFs locally.',
    h1: 'Excel to PDF',
    type: 'WebPage',
    keywords: [
      'excel to pdf converter free',
      'xlsx to pdf online no upload',
      'csv to pdf table converter',
      'fit spreadsheet columns to pdf page',
    ],
    faqs: [
      {
        q: 'Does Excel to PDF preserve multiple sheets and wide tables?',
        a: 'Yes. Select all sheets or specific tabs, fit wide columns cleanly to Landscape A4/Letter pages, repeat headers across page breaks, and preview pages live.',
      },
    ],
  },
  'pdf-to-word': {
    key: 'pdf-to-word',
    path: '/tools/pdf-to-word',
    title: 'PDF to Word Converter Online – High-Precision PDF to DOCX | BitsFlow',
    description:
      'Convert digital PDFs to editable Microsoft Word (.docx) documents preserving headings, bold/italic styles, paragraphs, bullet lists, tables, and page visuals.',
    h1: 'PDF to Word',
    type: 'WebPage',
    keywords: [
      'pdf to word converter free',
      'convert pdf to docx online',
      'editable word document from pdf',
      'pdf to docx no sign up',
    ],
    faqs: [
      {
        q: 'Does PDF to Word reconstruct headings, lists, and tables?',
        a: 'Yes. It analyzes font sizes, font weights, bullet markers, and grid alignments to build native Word headings, styled runs, lists, and DOCX tables.',
      },
    ],
  },
  'word-to-pdf': {
    key: 'word-to-pdf',
    path: '/tools/word-to-pdf',
    title: 'Word to PDF Converter Online – DOCX to Paginated Vector PDF | BitsFlow',
    description:
      'Convert Microsoft Word (.docx) files into crisp, multi-page A4 or US Letter PDF documents preserving headings, tables, lists, and embedded images locally.',
    h1: 'Word to PDF',
    type: 'WebPage',
    keywords: [
      'word to pdf converter free',
      'docx to pdf online no upload',
      'convert word file to pdf locally',
      'docx to a4 pdf browser',
    ],
    faqs: [
      {
        q: 'Do Word tables, bold styling, and embedded images carry over to PDF?',
        a: 'Yes. Mammoth parses DOCX structure, headings, bold/italic runs, bullet/numbered lists, tables, and embedded images into a clean paginated vector PDF.',
      },
    ],
  },
  'image-compressor': {
    key: 'image-compressor',
    path: '/tools/image-compressor',
    title: 'Compress Image in KB – Reduce Photo Size to 20KB, 50KB, 100KB | BitsFlow',
    description:
      'Compress JPG, PNG, and WebP photos or scanned signatures to exact KB limits (20KB, 50KB, 100KB, or custom) for UPSC, SSC, passport, and visa forms locally.',
    h1: 'Exact KB Compressor',
    type: 'WebPage',
    keywords: [
      'image compressor in kb',
      'reduce image size to 20kb',
      'compress image to 50kb online',
      'reduce photo size to 100kb',
      'UPSC SSC photo and signature resizer',
      'passport photo compressor kb',
    ],
    faqs: [
      {
        q: 'How do I compress a passport photo or signature to 20 KB or 50 KB?',
        a: 'Upload your JPG/PNG, pick a preset (such as 20 KB for signatures or 50 KB/100 KB for photos) or type a custom target KB, and BitsFlow finds the highest visual quality under that exact byte ceiling.',
      },
      {
        q: 'Can I resize pixel dimensions and file KB size together?',
        a: 'Yes. Optional dimension caps work together with calibrated JPEG/WebP binary quality search so portal width/height and KB rules both pass.',
      },
    ],
  },
  'image-studio': {
    key: 'image-studio',
    path: '/tools/image-studio',
    title: 'Image Resizer & Converter Online – Batch JPG, PNG, WebP | BitsFlow',
    description:
      'Batch resize image dimensions cleanly, reduce file weight, and convert between JPG, PNG, and WebP locally in your browser with live size comparison.',
    h1: 'Image Studio',
    type: 'WebPage',
    keywords: [
      'image resizer online free',
      'jpg to webp converter batch',
      'png to jpg compressor',
      'batch resize images width height',
    ],
  },
  'image-cropper': {
    key: 'image-cropper',
    path: '/tools/image-cropper',
    title: 'Crop Image Online Free – 35×45mm Passport & Aspect Presets | BitsFlow',
    description:
      'Crop photos precisely with interactive handles or preset aspect ratios (1:1 square, 16:9, 35×45mm passport photo, signature strip) locally in your browser.',
    h1: 'Image Cropper',
    type: 'WebPage',
    keywords: [
      'crop image online free',
      'passport photo cropper 35x45mm',
      'signature crop tool online',
      'aspect ratio image cropper',
    ],
  },
  'exif-metadata-remover': {
    key: 'exif-metadata-remover',
    path: '/tools/exif-metadata-remover',
    title: 'Remove EXIF & GPS Metadata from Photos Online | BitsFlow',
    description:
      'Inspect hidden camera model, timestamps, and GPS location tags in photos and strip all EXIF metadata locally before posting online.',
    h1: 'EXIF Metadata Remover',
    type: 'WebPage',
    keywords: [
      'remove exif data online',
      'strip gps location from photo',
      'exif viewer and cleaner locally',
    ],
  },
  'image-base64-color-picker': {
    key: 'image-base64-color-picker',
    path: '/tools/image-base64-color-picker',
    title: 'Image to Base64 Data URI & Pixel Color Picker | BitsFlow',
    description:
      'Convert images to Base64 Data URIs / CSS background snippets and pick exact HEX, RGB, and HSL colors from pixels locally in your browser.',
    h1: 'Image Base64 & Color Picker',
    type: 'WebPage',
    keywords: [
      'image to base64 converter',
      'image color picker hex rgb hsl',
      'data uri generator locally',
    ],
  },
  'image-blur-redact-watermark': {
    key: 'image-blur-redact-watermark',
    path: '/tools/image-blur-redact-watermark',
    title: 'Blur, Pixelate, Redact & Watermark Images Online | BitsFlow',
    description:
      'Hide sensitive details on screenshots, bank slips, or IDs with pixelate, blur, or solid blackout boxes and add custom text watermarks locally.',
    h1: 'Image Blur, Redact & Watermark',
    type: 'WebPage',
    keywords: [
      'blur image online free',
      'pixelate sensitive area screenshot',
      'redact photo online locally',
      'add watermark to image free',
    ],
  },
  'background-remover': {
    key: 'background-remover',
    path: '/tools/background-remover',
    title: 'Free AI Background Remover Online – Transparent PNG Cutouts | BitsFlow',
    description:
      'Remove photo backgrounds automatically via Cloud AI or privately on your device, refine hair edges with brushes, and save transparent PNGs.',
    h1: 'AI Background Remover',
    type: 'WebPage',
    keywords: [
      'remove background from image free',
      'ai background remover online',
      'transparent png maker',
      'white background passport photo',
    ],
    faqs: [
      {
        q: 'Does AI Background Remover save my photos?',
        a: 'No. On-Device mode processes photos strictly inside your browser, and Cloud AI discards your image immediately after returning your cutout.',
      },
    ],
  },
  'watermark-remover': {
    key: 'watermark-remover',
    path: '/tools/watermark-remover',
    title: 'AI Watermark & Object Remover – Clean Photos Online Free | BitsFlow',
    description:
      'Brush over timestamps, logos, or stray objects on photos to reconstruct seamless backgrounds using Cloud AI with private browser fallback.',
    h1: 'AI Watermark & Object Remover',
    type: 'WebPage',
    keywords: [
      'remove watermark from photo online',
      'magic eraser object remover free',
      'clean camera timestamp image',
      'inpaint photo logo online',
    ],
    faqs: [
      {
        q: 'Does AI Watermark Remover store uploaded photos?',
        a: 'No. Images are cleaned temporarily in memory with zero disk storage and discarded immediately, or cleaned locally in On-Device fallback mode.',
      },
    ],
  },
  'image-to-text-ocr': {
    key: 'image-to-text-ocr',
    path: '/tools/image-to-text-ocr',
    title: 'Image to Text (OCR) Online Free – Extract Text from Photos | BitsFlow',
    description:
      'Extract editable English, Hindi, and multilingual text from screenshots, photos, and scanned receipts in seconds with zero photo storage.',
    h1: 'Image to Text (OCR)',
    type: 'WebPage',
    keywords: [
      'image to text ocr online',
      'extract text from image free',
      'hindi ocr photo to text',
      'screenshot text extractor',
    ],
    faqs: [
      {
        q: 'Does BitsFlow store photos sent to Image to Text (OCR)?',
        a: 'No. Photos are processed temporarily in memory without saving files to disk and discarded immediately after text extraction.',
      },
    ],
  },
  'json-formatter': {
    key: 'json-formatter',
    path: '/tools/json-formatter',
    title: 'JSON Formatter, Validator & JSON to TypeScript | BitsFlow',
    description:
      'Beautify and minify JSON, fix invalid JSON with line/column syntax errors, and generate clean TypeScript interfaces locally in your browser.',
    h1: 'JSON Formatter & TS',
    type: 'WebPage',
    keywords: [
      'json formatter online',
      'json beautifier and validator',
      'fix invalid json line number',
      'json to typescript interface',
      'json minifier offline',
    ],
    faqs: [
      {
        q: 'Does BitsFlow JSON Formatter upload sensitive API responses?',
        a: 'No. Validation, pretty-printing, minification, and TypeScript generation run purely inside JavaScript in your browser tab.',
      },
    ],
  },
  'jwt-decoder': {
    key: 'jwt-decoder',
    path: '/tools/jwt-decoder',
    title: 'JWT Decoder Online – Inspect Token Claims & Expiry Locally | BitsFlow',
    description:
      'Decode JSON Web Token header and payload claims locally with human-readable iat/exp timestamps. Decoding inspects claims and does not verify signatures.',
    h1: 'JWT Decoder',
    type: 'WebPage',
    keywords: [
      'jwt decoder online',
      'decode json web token locally',
      'check jwt expiration time',
      'inspect jwt payload claims',
    ],
    faqs: [
      {
        q: 'Does decoding a JWT in the browser verify its signature?',
        a: 'No. JWT Decoder parses Base64URL header and payload sections locally to show claims and expiry timestamps; cryptographic signature verification must always happen on your trusted backend.',
      },
    ],
  },
  'base64-url-codec': {
    key: 'base64-url-codec',
    path: '/tools/base64-url-codec',
    title: 'Base64 Encoder / Decoder & URL Encode Online | BitsFlow',
    description:
      'Encode and decode UTF-8 Base64, URL-safe Base64URL strings, and percent-encoded URLs cleanly in your browser.',
    h1: 'Base64 & URL Codec',
    type: 'WebPage',
    keywords: [
      'base64 encoder decoder online',
      'url encode decode tool',
      'utf8 base64url converter',
    ],
  },
  'regex-tester': {
    key: 'regex-tester',
    path: '/tools/regex-tester',
    title: 'Online Regex Tester – Live Match & Capture Groups | BitsFlow',
    description:
      'Test JavaScript regular expressions with g/i/m/s flags, real-time match highlighting, and capture group inspection locally.',
    h1: 'Regex Tester',
    type: 'WebPage',
    keywords: [
      'online regex tester',
      'javascript regular expression tester',
      'regex capture group inspector',
    ],
  },
  'code-text-diff': {
    key: 'code-text-diff',
    path: '/tools/code-text-diff',
    title: 'Online Diff Checker – Side-by-Side Code & Text Compare | BitsFlow',
    description:
      'Compare two code files, configs, or text drafts side-by-side with clear added, removed, and unchanged line highlights locally.',
    h1: 'Code & Text Diff',
    type: 'WebPage',
    keywords: [
      'online diff checker',
      'compare two text files side by side',
      'code diff tool browser',
    ],
  },
  'uuid-hash-generator': {
    key: 'uuid-hash-generator',
    path: '/tools/uuid-hash-generator',
    title: 'UUID v4 & SHA-256 / SHA-512 Hash Generator | BitsFlow',
    description:
      'Generate cryptographically random UUID v4 IDs and compute SHA-256 or SHA-512 checksums for text and files locally via Web Crypto API.',
    h1: 'UUID & Hash Generator',
    type: 'WebPage',
    keywords: [
      'uuid v4 generator online',
      'sha256 hash generator text file',
      'sha512 checksum calculator',
    ],
  },
  'timestamp-converter': {
    key: 'timestamp-converter',
    path: '/tools/timestamp-converter',
    title: 'Unix Timestamp Converter – Epoch to ISO & UTC Date | BitsFlow',
    description:
      'Convert Unix epoch seconds or milliseconds to ISO-8601, UTC, and local date/time strings locally in your browser.',
    h1: 'Timestamp Converter',
    type: 'WebPage',
    keywords: [
      'unix timestamp converter',
      'epoch to date utc',
      'milliseconds to iso8601',
    ],
  },
  'sql-css-formatter': {
    key: 'sql-css-formatter',
    path: '/tools/sql-css-formatter',
    title: 'SQL & CSS Formatter and Minifier Online | BitsFlow',
    description:
      'Format or minify SQL queries and CSS stylesheets cleanly in your browser without sending source code to external servers.',
    h1: 'SQL & CSS Formatter',
    type: 'WebPage',
    keywords: [
      'sql formatter online',
      'css beautifier and minifier',
      'format sql query locally',
    ],
  },
  'word-reading-counter': {
    key: 'word-reading-counter',
    path: '/tools/word-reading-counter',
    title: 'Word Counter & Reading Time Calculator Online | BitsFlow',
    description:
      'Count words, characters (with/without spaces), sentences, paragraphs, estimated reading time, and top keyword density locally.',
    h1: 'Word & Reading Counter',
    type: 'WebPage',
    keywords: [
      'word counter online free',
      'character count checker',
      'reading time calculator',
      'keyword density counter',
    ],
  },
  'case-slug-converter': {
    key: 'case-slug-converter',
    path: '/tools/case-slug-converter',
    title: 'Case Converter & SEO URL Slug Generator | BitsFlow',
    description:
      'Convert text between Title Case, UPPERCASE, lowercase, camelCase, snake_case, kebab-case, and clean SEO URL slugs locally.',
    h1: 'Case & Slug Converter',
    type: 'WebPage',
    keywords: [
      'text case converter online',
      'title case uppercase lowercase',
      'seo url slug generator',
      'camelcase snake_case converter',
    ],
  },
  'text-cleaner-deduper': {
    key: 'text-cleaner-deduper',
    path: '/tools/text-cleaner-deduper',
    title: 'Remove Duplicate Lines & Text Cleaner Online | BitsFlow',
    description:
      'Clean extra whitespace and blank lines, remove duplicate lines, sort alphabetically, and run bulk Find & Replace locally.',
    h1: 'Text Cleaner & Dedupe',
    type: 'WebPage',
    keywords: [
      'remove duplicate lines online',
      'text cleaner remove extra spaces',
      'sort text lines alphabetically',
      'bulk find and replace text',
    ],
  },
  'markdown-editor-preview': {
    key: 'markdown-editor-preview',
    path: '/tools/markdown-editor-preview',
    title: 'Online Markdown Editor & Live Sanitized HTML Preview | BitsFlow',
    description:
      'Write Markdown with a side-by-side sanitized live HTML preview and export clean .md or .html files locally in your browser.',
    h1: 'Markdown Editor & Preview',
    type: 'WebPage',
    keywords: [
      'markdown editor live preview online',
      'markdown to sanitized html',
      'readme preview editor browser',
    ],
  },
  'zip-creator-extractor': {
    key: 'zip-creator-extractor',
    path: '/tools/zip-creator-extractor',
    title: 'Online ZIP Extractor & Creator – Unzip Files Safely | BitsFlow',
    description:
      'Create ZIP archives from multiple files or inspect and unzip ZIP files locally in your browser with built-in Zip-Slip path traversal guards.',
    h1: 'ZIP Creator & Safe Extractor',
    type: 'WebPage',
    keywords: [
      'zip extractor online',
      'create zip file browser',
      'unzip files without software',
      'safe zip inspector zip slip',
    ],
  },
  'csv-viewer-converter': {
    key: 'csv-viewer-converter',
    path: '/tools/csv-viewer-converter',
    title: 'CSV Viewer Online & CSV to JSON Converter | BitsFlow',
    description:
      'Inspect CSV files as a filterable table and convert cleanly between CSV and JSON arrays locally without uploading datasets.',
    h1: 'CSV Viewer & CSV ↔ JSON',
    type: 'WebPage',
    keywords: [
      'csv viewer online',
      'csv to json converter',
      'json to csv download',
      'open large csv in browser',
    ],
  },
  'file-inspector-batch-renamer': {
    key: 'file-inspector-batch-renamer',
    path: '/tools/file-inspector-batch-renamer',
    title: 'File Hash Checker & Batch File Renamer ZIP | BitsFlow',
    description:
      'Inspect file MIME types and SHA-256 checksums, spot exact duplicate files by hash, and batch rename files into a clean ZIP locally.',
    h1: 'File Inspector & Batch Renamer',
    type: 'WebPage',
    keywords: [
      'sha256 file hash checker',
      'find duplicate files locally',
      'batch rename files online zip',
      'file type inspector',
    ],
  },
  'password-entropy-checker': {
    key: 'password-entropy-checker',
    path: '/tools/password-entropy-checker',
    title: 'Strong Password Generator & Offline Entropy Checker | BitsFlow',
    description:
      'Generate cryptographically random passwords via Web Crypto API and inspect entropy offline. Avoid entering passwords you actively use.',
    h1: 'Password & Entropy Checker',
    type: 'WebPage',
    keywords: [
      'strong password generator online',
      'offline password strength entropy checker',
      'web crypto random password',
    ],
  },
  'privacy-text-redactor': {
    key: 'privacy-text-redactor',
    path: '/tools/privacy-text-redactor',
    title: 'Privacy Text Redactor – Mask Emails, Phones & PII | BitsFlow',
    description:
      'Mask email addresses, phone numbers, IPv4 addresses, and custom sensitive terms locally before sharing logs. Always review final output.',
    h1: 'Privacy Text Redactor',
    type: 'WebPage',
    keywords: [
      'text redactor online',
      'mask emails and phone numbers in logs',
      'pii sanitizer browser',
    ],
  },
  'aes-256-gcm-file-vault': {
    key: 'aes-256-gcm-file-vault',
    path: '/tools/aes-256-gcm-file-vault',
    title: 'Encrypt Files Online – AES-256-GCM Browser File Vault | BitsFlow',
    description:
      'Encrypt and decrypt compatible files locally using PBKDF2 + AES-256-GCM via Web Crypto API. Keep your passphrase safe—lost passphrases cannot be recovered.',
    h1: 'AES-256-GCM File Vault',
    type: 'WebPage',
    keywords: [
      'encrypt file online password aes 256',
      'aes-256-gcm browser encryption',
      'decrypt bfenc file locally',
    ],
  },
  'qr-code-generator-scanner': {
    key: 'qr-code-generator-scanner',
    path: '/tools/qr-code-generator-scanner',
    title: 'Free QR Code Generator & Scanner – UPI, Wi-Fi & vCard | BitsFlow',
    description:
      'Create high-contrast PNG/SVG QR codes for URLs, UPI payments, Wi-Fi login, and vCard contacts, or scan QR codes from images and camera offline.',
    h1: 'QR Code Generator & Scanner',
    type: 'WebPage',
    keywords: [
      'free qr code generator',
      'upi qr code maker online',
      'wifi qr code generator',
      'online qr code scanner from image',
      'scan qr code camera browser',
    ],
    faqs: [
      {
        q: 'Can I generate UPI payment QR codes and download them as SVG or PNG?',
        a: 'Yes. Select the UPI tab, enter your UPI VPA and payee name (plus optional fixed amount), and export a crisp PNG or scalable SVG QR code locally.',
      },
      {
        q: 'Can BitsFlow scan QR codes from uploaded screenshots?',
        a: 'Yes. Switch to the Scan QR tab to decode uploaded PNG/JPG screenshots or live camera frames directly on your device.',
      },
    ],
  },
  'gst-emi-sip-calculator': {
    key: 'gst-emi-sip-calculator',
    path: '/tools/gst-emi-sip-calculator',
    title: 'GST, Loan EMI & SIP Calculator India – CGST/SGST Split | BitsFlow',
    description:
      'Calculate Indian inclusive/exclusive GST with CGST/SGST/IGST splits, monthly loan EMI schedules, SIP investment growth, and percentage discounts locally.',
    h1: 'GST, EMI, SIP & % Calculator',
    type: 'WebPage',
    keywords: [
      'online gst calculator india',
      'cgst sgst igst calculator',
      'loan emi calculator monthly',
      'sip mutual fund return calculator',
      'percentage and discount calculator',
    ],
    faqs: [
      {
        q: 'Does the GST calculator show inclusive and exclusive CGST/SGST splits?',
        a: 'Yes. Toggle Add GST or Remove GST across 5%, 12%, 18%, 28%, or custom slabs to inspect Net Price, CGST + SGST (50/50) or IGST, and Gross Total.',
      },
    ],
  },
  'attendance-cgpa-date-units': {
    key: 'attendance-cgpa-date-units',
    path: '/tools/attendance-cgpa-date-units',
    title: '75% Attendance Calculator, CGPA to Percentage & Age Tools | BitsFlow',
    description:
      'Find how many classes you must attend or can bunk for 75% attendance, convert 10-point CGPA to percentage, measure age/date spans, and convert units locally.',
    h1: 'Attendance, CGPA, Date & Units',
    type: 'WebPage',
    keywords: [
      '75% attendance calculator college',
      'bunk class attendance planner',
      'cgpa to percentage calculator 9.5',
      'age calculator date difference',
      'unit converter online',
    ],
    faqs: [
      {
        q: 'How does the 75% attendance planner work?',
        a: 'Enter attended lectures, total lectures held, and your target percentage (such as 75%). It instantly tells you how many consecutive classes you must attend—or how many you can miss safely.',
      },
    ],
  },
  'pdf-invoice-generator': {
    key: 'pdf-invoice-generator',
    path: '/tools/pdf-invoice-generator',
    title: 'Free Tax Invoice Maker – GST A4 PDF Invoice Generator | BitsFlow',
    description:
      'Create clean, GST-ready A4 tax invoice PDFs with itemized tax rates, live document preview, and instant local PDF download with no account or watermarks.',
    h1: 'PDF Invoice Generator',
    type: 'WebPage',
    keywords: [
      'free tax invoice maker online',
      'gst pdf invoice generator india',
      'create invoice pdf no sign up',
      'freelance bill maker a4',
    ],
    faqs: [
      {
        q: 'Can I customize tax percentages and preview the A4 invoice before exporting?',
        a: 'Yes. Add seller/client details, GSTIN notes, line items, and tax percentages while viewing the formatted A4 PDF preview in real time.',
      },
    ],
  },
  'pomodoro-tasks-notes': {
    key: 'pomodoro-tasks-notes',
    path: '/tools/pomodoro-tasks-notes',
    title: 'Pomodoro Timer 25/5, Daily Tasks & Offline Notes Pad | BitsFlow',
    description:
      'Stay focused with a 25/5/15 Pomodoro timer, manage a quick task checklist, and keep autosaving local browser notes exportable as .md or .json.',
    h1: 'Pomodoro, Tasks & Notes',
    type: 'WebPage',
    keywords: [
      'pomodoro timer online 25 5',
      'focus timer with tasks and notes',
      'local browser notepad export markdown',
    ],
  },
  'group-expense-splitter': {
    key: 'group-expense-splitter',
    path: '/tools/group-expense-splitter',
    title: 'Group Expense Splitter – Split Trip & Shared Bills | BitsFlow',
    description:
      'Split trip, flatmate, or group bills locally in your browser and compute minimal settlement transfers without creating accounts.',
    h1: 'Group Expense Splitter',
    type: 'WebPage',
    keywords: [
      'group expense splitter online',
      'split trip bills without app',
      'bill settlement calculator friends',
    ],
  },
};
