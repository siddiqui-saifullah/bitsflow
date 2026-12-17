<p align="center">
  <img src="public/logo.png" alt="BitsFlow logo" width="84" height="84" />
</p>

<h1 align="center">BitsFlow by Grawity</h1>

<p align="center">
  <strong>Your files. Your device. Your privacy.</strong><br />
  Free, fast, browser-based utility platform — 38 tools across 8 categories processed locally in your browser.
</p>

<p align="center">
  <a href="https://bitsflow.in">Website</a> ·
  <a href="https://www.grawity.in/">Grawity</a> ·
  <a href="https://saifullahsiddiqui.com/">Founder (Saifullah Siddiqui)</a> ·
  <a href="CONTRIBUTING.md">Contributing</a> ·
  <a href="LICENSE">License</a>
</p>

---

## About BitsFlow

**BitsFlow** is a privacy-conscious browser utility workspace developed by **[Grawity](https://www.grawity.in/)** and created by **[Saifullah Siddiqui](https://saifullahsiddiqui.com/)**. Supported PDF, image, developer, text, archive, security, calculator, and productivity workflows execute directly inside your browser without uploading files to external servers or requiring an account.

- **Parent Brand**: [Grawity](https://www.grawity.in/) — builds education technology products and custom client software solutions.
- **Creator & Founder**: [Saifullah Siddiqui](https://saifullahsiddiqui.com/) — Founder of Grawity and creator of BitsFlow.

## Tool Categories (38 Local Utilities)

| Category | Route | Highlights |
| --- | --- | --- |
| **PDF Tools (9)** | `/tools/pdf` | Merge PDF, Split PDF, Compress PDF (Smart Vector & DPI presets), Rotate & Reorder, PDF ↔ Images, Visual Signature, Watermark & Page Numbers, Metadata & Flatten |
| **Image Tools (6)** | `/tools/images` | Exact KB Compressor (`20 KB`, `50 KB`, `100 KB`), Image Studio batch resize/convert, Preset & Passport Cropper, EXIF/GPS Remover, Base64 & Color Picker, Blur/Redact/Watermark |
| **Developer Tools (8)** | `/tools/developer` | JSON Formatter & TypeScript generator, JWT Decoder (claims view), Base64 & URL Codec, Regex Tester, Code & Text Diff, UUID v4 & SHA-256/512 Hasher, Timestamp Converter, SQL & CSS Formatter |
| **Text Tools (4)** | `/tools/text` | Word & Reading Counter, Case & Slug Converter, Text Cleaner & Dedupe, Sanitized Markdown Editor & Preview |
| **File & Data (3)** | `/tools/files` | ZIP Creator & Zip-Slip Safe Extractor, CSV Viewer & CSV ↔ JSON, File Inspector & Batch Renamer |
| **Security (3)** | `/tools/security` | Web Crypto Password & Entropy Checker, Privacy Text Redactor, PBKDF2 + AES-256-GCM File Vault (`.bfenc`) |
| **Calculators (2)** | `/tools/calculators` | Indian GST (CGST/SGST/IGST), EMI, SIP & Percentage Calculator; Attendance, CGPA, Date & Unit Converter |
| **Productivity (3)** | `/tools/productivity` | GST A4 PDF Invoice Generator, Pomodoro Timer & Local Notes (`.md`/`.json` export), Group Expense Splitter |

## Tech Stack

- **Frontend**: React 19, TypeScript, Vite 6, Tailwind CSS v4
- **Client-Side Engines**: `pdf-lib`, `pdfjs-dist`, `jszip`, HTML5 Canvas API, Web Crypto API
- **Mobile PWA**: Installable standalone phone experience (`public/site.webmanifest`, `public/sw.js`)
- **SEO & Prerendering**: Route-level metadata & Schema.org `@graph` JSON-LD (`src/seo/`), Puppeteer static route prerendering (`scripts/prerender.mjs`)

## Local Development

```bash
# 1. Install dependencies
npm install

# 2. Start local dev server
npm run dev

# 3. Run unit tests (Vitest)
npm test

# 4. Build production bundle (Vite SPA)
npm run build

# 5. Build + prerender all 56 routes (requires local Chrome/Edge or PUPPETEER_EXECUTABLE_PATH)
npm run build:production
```

## Contributing & Privacy Rules

Contributions from the community (bug fixes, accessibility improvements, performance upgrades, and new offline browser tools) are welcome via Pull Requests! Before contributing, please read:

- **[CONTRIBUTING.md](CONTRIBUTING.md)** — Setup, coding standards, PR requirements, and privacy/security rules.
- **[CODE_OF_CONDUCT.md](CODE_OF_CONDUCT.md)** — Expected community behavior.
- **[SECURITY.md](SECURITY.md)** — Responsible vulnerability reporting and browser processing boundaries.

> **Important Privacy Rule**: Never commit `.env` files, API keys, DNS/hosting credentials, tracking tokens, or private infrastructure configs. Client-side tools must never transmit user files or inputs over the network.

## License & Usage Restrictions

This repository uses a **Source-Available License** ([LICENSE](LICENSE)), **not** an OSI MIT/Apache open-source distribution license:

- **Allowed**: Inspect the code, run it locally for learning or testing, and submit Pull Requests to this official repository.
- **Not Allowed**: Copying, cloning, rebranding, re-hosting, distributing, or publishing your own website, app, or commercial/public fork of BitsFlow.
- **Brand & Trademarks**: The **BitsFlow** and **Grawity** names, logos (`public/logo.png`, `public/og/*`), favicons, and visual branding are proprietary trademarks and may not be reused without written permission.
