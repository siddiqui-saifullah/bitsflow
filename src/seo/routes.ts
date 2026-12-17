import type React from 'react';
import {
  CATEGORY_SECTIONS,
  TOOL_CATALOG,
  ToolCategory,
  ToolDefinition,
  ToolId,
} from '../types/tools';
import type { SeoPageKey } from './pages';

export type AppRoute =
  | { kind: 'home' }
  | { kind: 'directory'; filter: ToolCategory }
  | { kind: 'tool'; toolId: ToolId }
  | { kind: 'privacy' }
  | { kind: 'about' }
  | { kind: 'about-grawity' }
  | { kind: 'founder' }
  | { kind: 'security' }
  | { kind: 'terms' }
  | { kind: 'contact' }
  | { kind: 'guides' };

const CATEGORY_SEO_KEYS: Record<Exclude<ToolCategory, 'all'>, SeoPageKey> = {
  pdf: 'category-pdf',
  image: 'category-images',
  developer: 'category-developer',
  text: 'category-text',
  files: 'category-files',
  security: 'category-security',
  calculators: 'category-calculators',
  productivity: 'category-productivity',
};

const TOOL_BY_ID = new Map<ToolId, ToolDefinition>(
  TOOL_CATALOG.map((t) => [t.id, t]),
);

const TOOL_BY_SLUG = new Map<string, ToolDefinition>(
  TOOL_CATALOG.map((t) => [t.slug.toLowerCase(), t]),
);

export function getToolById(toolId: ToolId): ToolDefinition | undefined {
  return TOOL_BY_ID.get(toolId);
}

export function routeToPath(route: AppRoute): string {
  switch (route.kind) {
    case 'home':
      return '/';
    case 'privacy':
      return '/privacy';
    case 'about':
      return '/about';
    case 'about-grawity':
      return '/about/grawity';
    case 'founder':
      return '/about/founder';
    case 'security':
      return '/security';
    case 'terms':
      return '/terms';
    case 'contact':
      return '/contact';
    case 'guides':
      return '/guides';
    case 'tool': {
      const tool = TOOL_BY_ID.get(route.toolId);
      return tool ? `/tools/${tool.slug}` : '/tools';
    }
    case 'directory': {
      if (route.filter === 'all') return '/tools';
      const cat = CATEGORY_SECTIONS.find((c) => c.id === route.filter);
      return cat ? `/tools/${cat.slug}` : '/tools';
    }
  }
}

export function parsePathToRoute(pathname: string): AppRoute {
  const clean = (pathname.replace(/\/+$/, '') || '/').toLowerCase();
  if (clean === '/' || clean === '') return { kind: 'home' };
  if (clean === '/privacy') return { kind: 'privacy' };
  if (clean === '/about') return { kind: 'about' };
  if (clean === '/about/grawity') return { kind: 'about-grawity' };
  if (clean === '/about/founder') return { kind: 'founder' };
  if (clean === '/security') return { kind: 'security' };
  if (clean === '/terms') return { kind: 'terms' };
  if (clean === '/contact') return { kind: 'contact' };
  if (clean === '/guides') return { kind: 'guides' };
  if (clean === '/tools') return { kind: 'directory', filter: 'all' };

  if (clean.startsWith('/tools/')) {
    const slug = clean.slice('/tools/'.length);
    const cat = CATEGORY_SECTIONS.find(
      (c) => c.slug === slug || c.id === slug,
    );
    if (cat) return { kind: 'directory', filter: cat.id };

    if (slug === 'css-scss-formatter') {
      return { kind: 'tool', toolId: 'code-formatter' };
    }

    const tool = TOOL_BY_SLUG.get(slug);
    if (tool) return { kind: 'tool', toolId: tool.id };

    return { kind: 'directory', filter: 'all' };
  }

  // Backward-compatible support for legacy /tool/<id> bookmarks
  if (clean.startsWith('/tool/')) {
    const id = clean.slice('/tool/'.length) as ToolId;
    if (TOOL_BY_ID.has(id)) {
      return { kind: 'tool', toolId: id };
    }
  }

  return { kind: 'home' };
}

export function routeToSeoKey(route: AppRoute): SeoPageKey {
  switch (route.kind) {
    case 'home':
      return 'home';
    case 'privacy':
      return 'privacy';
    case 'about':
      return 'about';
    case 'about-grawity':
      return 'about-grawity';
    case 'founder':
      return 'founder';
    case 'security':
      return 'security';
    case 'terms':
      return 'terms';
    case 'contact':
      return 'contact';
    case 'guides':
      return 'guides';
    case 'directory':
      return route.filter === 'all'
        ? 'directory'
        : CATEGORY_SEO_KEYS[route.filter];
    case 'tool': {
      const tool = TOOL_BY_ID.get(route.toolId);
      return (tool?.slug as SeoPageKey) ?? 'directory';
    }
  }
}

export function onSpaAnchorClick(
  e: React.MouseEvent<HTMLAnchorElement>,
  route: AppRoute,
  onNavigate: (next: AppRoute) => void,
): void {
  if (
    e.defaultPrevented ||
    e.button !== 0 ||
    e.metaKey ||
    e.ctrlKey ||
    e.shiftKey ||
    e.altKey
  ) {
    return;
  }
  e.preventDefault();
  onNavigate(route);
}
