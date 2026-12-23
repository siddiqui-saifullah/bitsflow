import { spawn } from 'node:child_process';
import { existsSync } from 'node:fs';
import { mkdir, readFile, writeFile } from 'node:fs/promises';
import path from 'node:path';
import { setTimeout as delay } from 'node:timers/promises';
import puppeteer from 'puppeteer-core';

const ROOT = process.cwd();
const DIST = path.join(ROOT, 'dist');
const ORIGIN = 'http://127.0.0.1:4179';

const ROUTES = [
  '/',
  '/tools',
  '/tools/pdf',
  '/tools/images',
  '/tools/developer',
  '/tools/text',
  '/tools/files',
  '/tools/security',
  '/tools/calculators',
  '/tools/productivity',
  '/about',
  '/about/grawity',
  '/about/founder',
  '/privacy',
  '/security',
  '/terms',
  '/contact',
  '/guides',
  '/tools/merge-pdf',
  '/tools/split-pdf',
  '/tools/compress-pdf',
  '/tools/rotate-reorder-pdf',
  '/tools/pdf-to-images',
  '/tools/images-to-pdf',
  '/tools/sign-pdf',
  '/tools/watermark-pdf',
  '/tools/metadata-flatten-pdf',
  '/tools/document-scanner',
  '/tools/create-pdf',
  '/tools/pdf-editor',
  '/tools/pdf-to-excel',
  '/tools/excel-to-pdf',
  '/tools/pdf-to-word',
  '/tools/word-to-pdf',
  '/tools/image-compressor',
  '/tools/image-studio',
  '/tools/image-cropper',
  '/tools/exif-metadata-remover',
  '/tools/image-base64-color-picker',
  '/tools/image-blur-redact-watermark',
  '/tools/background-remover',
  '/tools/watermark-remover',
  '/tools/image-to-text-ocr',
  '/tools/json-formatter',
  '/tools/jwt-decoder',
  '/tools/base64-url-codec',
  '/tools/regex-tester',
  '/tools/code-text-diff',
  '/tools/uuid-hash-generator',
  '/tools/timestamp-converter',
  '/tools/sql-css-formatter',
  '/tools/word-reading-counter',
  '/tools/case-slug-converter',
  '/tools/text-cleaner-deduper',
  '/tools/markdown-editor-preview',
  '/tools/zip-creator-extractor',
  '/tools/csv-viewer-converter',
  '/tools/file-inspector-batch-renamer',
  '/tools/password-entropy-checker',
  '/tools/privacy-text-redactor',
  '/tools/aes-256-gcm-file-vault',
  '/tools/qr-code-generator-scanner',
  '/tools/gst-emi-sip-calculator',
  '/tools/attendance-cgpa-date-units',
  '/tools/pdf-invoice-generator',
  '/tools/pomodoro-tasks-notes',
  '/tools/group-expense-splitter',
];

const sitemapXml = await readFile(path.join(ROOT, 'public', 'sitemap.xml'), 'utf8');
const sitemapUrls = new Set(
  Array.from(sitemapXml.matchAll(/<loc>([^<]+)<\/loc>/g)).map((m) => m[1]),
);
for (const route of ROUTES) {
  const expectedUrl = `https://bitsflow.in${route}`;
  if (!sitemapUrls.has(expectedUrl)) {
    throw new Error(`Sitemap missing canonical URL: ${expectedUrl}`);
  }
}

function resolveBrowserExecutable() {
  const candidates = [
    process.env.PUPPETEER_EXECUTABLE_PATH,
    process.env.CHROME_PATH,
    'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe',
    'C:\\Program Files (x86)\\Google\\Chrome\\Application\\chrome.exe',
    'C:\\Program Files\\Microsoft\\Edge\\Application\\msedge.exe',
    'C:\\Program Files (x86)\\Microsoft\\Edge\\Application\\msedge.exe',
    '/usr/bin/google-chrome',
    '/usr/bin/chromium',
    '/usr/bin/chromium-browser',
    '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',
  ].filter(Boolean);

  for (const candidate of candidates) {
    if (existsSync(candidate)) return candidate;
  }
  throw new Error(
    'No Chrome/Chromium/Edge binary found for prerendering. Set PUPPETEER_EXECUTABLE_PATH.',
  );
}

const server = spawn(
  process.platform === 'win32' ? 'npx.cmd' : 'npx',
  ['vite', 'preview', '--host', '127.0.0.1', '--port', '4179', '--strictPort'],
  { cwd: ROOT, stdio: 'inherit', shell: process.platform === 'win32' },
);

let browser;
try {
  let ready = false;
  for (let i = 0; i < 60; i++) {
    try {
      const r = await fetch(ORIGIN);
      if (r.ok) {
        ready = true;
        break;
      }
    } catch {
      // Retry until Vite preview starts listening
    }
    await delay(500);
  }
  if (!ready) {
    throw new Error('Vite preview server did not become ready.');
  }

  browser = await puppeteer.launch({
    executablePath: resolveBrowserExecutable(),
    headless: true,
    args: ['--no-sandbox', '--disable-setuid-sandbox'],
  });

  const page = await browser.newPage();
  page.setDefaultNavigationTimeout(60000);

  for (const route of ROUTES) {
    const response = await page.goto(`${ORIGIN}${route}`, {
      waitUntil: 'networkidle0',
    });
    if (!response?.ok()) {
      throw new Error(`Route failed during prerender: ${route}`);
    }

    await page.waitForFunction(
      () =>
        window.__BITSFLOW_SEO_READY__ === true &&
        Boolean(document.querySelector('meta[name="description"]')) &&
        Boolean(document.querySelector('link[rel="canonical"]')) &&
        Boolean(document.querySelector('script#bitsflow-structured-data')) &&
        Boolean(document.querySelector('h1')),
      { timeout: 20000 },
    );

    const html = await page.content();
    const outDir = route === '/' ? DIST : path.join(DIST, route.slice(1));
    await mkdir(outDir, { recursive: true });
    await writeFile(path.join(outDir, 'index.html'), html, 'utf8');
    console.log(`Prerendered ${route}`);
  }

  console.log(`Prerender complete: ${ROUTES.length} routes.`);
} catch (err) {
  console.error(err);
  process.exitCode = 1;
} finally {
  if (browser) await browser.close();
  server.kill('SIGTERM');
}
