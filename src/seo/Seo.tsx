import React, { useLayoutEffect } from 'react';
import { SEO_PAGES, SeoPageKey } from './pages';
import { SITE_ORIGIN, buildStructuredData } from './schema';

declare global {
  interface Window {
    __BITSFLOW_SEO_READY__?: boolean;
  }
}

interface SeoProps {
  pageKey: SeoPageKey;
  noindex?: boolean;
}

function upsertMeta(attr: 'name' | 'property', key: string, content: string): void {
  let el = document.head.querySelector<HTMLMetaElement>(`meta[${attr}="${key}"]`);
  if (!el) {
    el = document.createElement('meta');
    el.setAttribute(attr, key);
    document.head.appendChild(el);
  }
  el.setAttribute('content', content);
}

function upsertCanonical(href: string): void {
  let el = document.head.querySelector<HTMLLinkElement>('link[rel="canonical"]');
  if (!el) {
    el = document.createElement('link');
    el.setAttribute('rel', 'canonical');
    document.head.appendChild(el);
  }
  el.setAttribute('href', href);
}

function upsertJsonLd(payload: Record<string, unknown>): void {
  const id = 'bitsflow-structured-data';
  let script = document.head.querySelector<HTMLScriptElement>(`script#${id}`);
  if (!script) {
    script = document.createElement('script');
    script.id = id;
    script.type = 'application/ld+json';
    document.head.appendChild(script);
  }
  script.textContent = JSON.stringify(payload);
}

/**
 * Synchronizes page title, canonical URL, meta tags, Open Graph tags, and Schema.org JSON-LD.
 */
export const Seo: React.FC<SeoProps> = ({ pageKey, noindex = false }) => {
  const page = SEO_PAGES[pageKey];

  useLayoutEffect(() => {
    if (!page) {
      window.__BITSFLOW_SEO_READY__ = false;
      return;
    }

    const canonical = `${SITE_ORIGIN}${page.path}`;
    const robots = noindex
      ? 'noindex, nofollow'
      : 'index, follow, max-image-preview:large';
    const ogImage = `${SITE_ORIGIN}/og/bitsflow-default.png`;

    document.title = page.title;
    upsertMeta('name', 'description', page.description);
    if (page.keywords && page.keywords.length > 0) {
      upsertMeta('name', 'keywords', page.keywords.join(', '));
    } else {
      document.head.querySelector('meta[name="keywords"]')?.remove();
    }
    upsertMeta('name', 'robots', robots);
    upsertCanonical(canonical);

    upsertMeta('property', 'og:type', 'website');
    upsertMeta('property', 'og:site_name', 'BitsFlow');
    upsertMeta('property', 'og:title', page.title);
    upsertMeta('property', 'og:description', page.description);
    upsertMeta('property', 'og:url', canonical);
    upsertMeta('property', 'og:image', ogImage);
    upsertMeta(
      'property',
      'og:image:alt',
      'BitsFlow – free browser-based utility tools by Grawity',
    );

    upsertMeta('name', 'twitter:card', 'summary_large_image');
    upsertMeta('name', 'twitter:title', page.title);
    upsertMeta('name', 'twitter:description', page.description);
    upsertMeta('name', 'twitter:image', ogImage);

    upsertJsonLd(buildStructuredData(page));
    window.__BITSFLOW_SEO_READY__ = true;
  }, [page, noindex]);

  return null;
};
