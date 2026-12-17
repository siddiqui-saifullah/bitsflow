import { describe, expect, it } from 'vitest';
import { TOOL_CATALOG } from '../types/tools';
import { SEO_PAGES } from './pages';
import { parsePathToRoute, routeToPath, routeToSeoKey } from './routes';
import {
  FOUNDER_ORIGIN,
  GRAWITY_ORIGIN,
  buildStructuredData,
} from './schema';

describe('BitsFlow SEO routing, catalogue parity & entity graph', () => {
  it('resolves every SEO_PAGES route deterministically and round-trips canonical URLs', () => {
    const entries = Object.values(SEO_PAGES);
    expect(entries.length).toBe(56);

    for (const page of entries) {
      const parsed = parsePathToRoute(page.path);
      expect(routeToPath(parsed)).toBe(page.path);
      expect(routeToSeoKey(parsed)).toBe(page.key);
    }
  });

  it('has unique canonical /tools/<slug> SEO entries for every tool in TOOL_CATALOG', () => {
    expect(TOOL_CATALOG.length).toBe(38);
    for (const tool of TOOL_CATALOG) {
      const seoPage = SEO_PAGES[tool.slug as keyof typeof SEO_PAGES];
      expect(seoPage).toBeDefined();
      expect(seoPage.path).toBe(`/tools/${tool.slug}`);
      expect(routeToPath({ kind: 'tool', toolId: tool.id })).toBe(
        `/tools/${tool.slug}`,
      );
    }
  });

  it('connects Saifullah Siddiqui, Grawity, and BitsFlow in structured JSON-LD', () => {
    const ld = buildStructuredData(SEO_PAGES['merge-pdf']);
    const types = ld['@graph'].map((n) => n['@type']);
    expect(types).toContain('Organization');
    expect(types).toContain('Person');
    expect(types).toContain('SoftwareApplication');
    expect(types).toContain('WebSite');
    expect(types).toContain('BreadcrumbList');

    const org = ld['@graph'].find((n) => n['@type'] === 'Organization');
    const app = ld['@graph'].find((n) => n['@type'] === 'SoftwareApplication');
    const person = ld['@graph'].find((n) => n['@type'] === 'Person');

    expect(org?.['@id']).toBe(`${GRAWITY_ORIGIN}/#organization`);
    expect(person?.['@id']).toBe(`${FOUNDER_ORIGIN}/#person`);
    expect(app?.publisher).toEqual({ '@id': `${GRAWITY_ORIGIN}/#organization` });
    expect(app?.creator).toEqual({ '@id': `${FOUNDER_ORIGIN}/#person` });
  });
});
