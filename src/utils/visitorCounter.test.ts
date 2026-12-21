import { describe, expect, it, vi } from 'vitest';
import {
  fetchCurrentVisits,
  formatMilestoneCount,
  getSupabaseVisitorConfig,
  incrementGlobalVisits,
  refreshLatestVisitorCount,
  resetVisitorCounterInflightForTest,
  syncPublicVisitorCounter,
} from './visitorCounter';

describe('Supabase visitor counter client', () => {
  it('validates Supabase URL/anonKey and rejects template placeholders', () => {
    expect(getSupabaseVisitorConfig({})).toBeNull();
    expect(
      getSupabaseVisitorConfig({
        VITE_SUPABASE_URL: 'https://your-project-ref.supabase.co',
        VITE_SUPABASE_ANON_KEY: 'your-supabase-anon-key',
      }),
    ).toBeNull();
    expect(
      getSupabaseVisitorConfig({
        VITE_SUPABASE_URL: 'http://insecure.supabase.co',
        VITE_SUPABASE_ANON_KEY: 'abc123',
      }),
    ).toBeNull();

    expect(
      getSupabaseVisitorConfig({
        VITE_SUPABASE_URL: 'https://demo-proj.supabase.co/',
        VITE_SUPABASE_ANON_KEY: 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.test',
      }),
    ).toEqual({
      url: 'https://demo-proj.supabase.co',
      anonKey: 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.test',
    });
  });

  it('calls increment_site_visits RPC and parses numeric counts + 404 schema detection', async () => {
    const mockFetch = vi.fn(async (input: RequestInfo | URL, init?: RequestInit) => {
      const url = String(input);
      if (url.includes('404')) {
        return new Response('{}', { status: 404 });
      }
      if (url.includes('/rpc/increment_site_visits') && init?.method === 'POST') {
        return new Response(JSON.stringify(1428), { status: 200 });
      }
      return new Response(JSON.stringify([{ visits: 1429 }]), { status: 200 });
    }) as unknown as typeof fetch;

    const cfg = { url: 'https://demo.supabase.co', anonKey: 'anon-key' };
    const inc = await incrementGlobalVisits(cfg, mockFetch);
    const cur = await fetchCurrentVisits(cfg, mockFetch);
    const missing = await incrementGlobalVisits(
      { url: 'https://404.supabase.co', anonKey: 'anon-key' },
      mockFetch,
    );

    expect(inc).toEqual({ count: 1428, status: 200 });
    expect(cur).toEqual({ count: 1429, status: 200 });
    expect(missing).toEqual({ count: null, status: 404 });
    expect(mockFetch).toHaveBeenCalledTimes(3);
  });

  it('falls back to SELECT site_metrics (preserving existing 500 visits) when increment_site_visits RPC returns 404', async () => {
    resetVisitorCounterInflightForTest();
    vi.stubEnv('VITE_SUPABASE_URL', 'https://demo.supabase.co');
    vi.stubEnv('VITE_SUPABASE_ANON_KEY', 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.test');

    // Simulate browser environment with online navigator
    const origNav = globalThis.navigator;
    Object.defineProperty(globalThis, 'navigator', {
      value: { webdriver: false, userAgent: 'Mozilla/5.0', onLine: true },
      configurable: true,
    });

    const mockFetch = vi.fn(async (input: RequestInfo | URL) => {
      const url = String(input);
      if (url.includes('/rpc/increment_site_visits')) {
        return new Response('{"code":"PGRST202"}', { status: 404 });
      }
      if (url.includes('/rest/v1/site_metrics')) {
        return new Response(JSON.stringify([{ visits: 500 }]), { status: 200 });
      }
      return new Response('{}', { status: 404 });
    }) as unknown as typeof fetch;

    try {
      const res = await syncPublicVisitorCounter(mockFetch);
      expect(res.visits).toBe(500);
      expect(res.needsRpcSetup).toBe(true);
      expect(res.needsSchemaSetup).toBeUndefined();
    } finally {
      Object.defineProperty(globalThis, 'navigator', {
        value: origNav,
        configurable: true,
      });
      vi.unstubAllEnvs();
    }
  });

  it('formats milestone counts accurately without rounding up', () => {
    expect(formatMilestoneCount(0)).toBe('0+');
    expect(formatMilestoneCount(501)).toBe('501+');
    expect(formatMilestoneCount(856)).toBe('856+');
    expect(formatMilestoneCount(999)).toBe('999+');
    expect(formatMilestoneCount(1000)).toBe('1K+');
    expect(formatMilestoneCount(1999)).toBe('1K+');
    expect(formatMilestoneCount(2000)).toBe('2K+');
    expect(formatMilestoneCount(9999)).toBe('9K+');
    expect(formatMilestoneCount(10000)).toBe('10K+');
    expect(formatMilestoneCount(25499)).toBe('25K+');
    expect(formatMilestoneCount(999999)).toBe('999K+');
    expect(formatMilestoneCount(1000000)).toBe('1M+');
    expect(formatMilestoneCount(2450000)).toBe('2M+');
  });

  it('refreshes latest DB count with cache: no-store to reflect external updates', async () => {
    vi.stubEnv('VITE_SUPABASE_URL', 'https://demo.supabase.co');
    vi.stubEnv('VITE_SUPABASE_ANON_KEY', 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.test');

    const origNav = globalThis.navigator;
    Object.defineProperty(globalThis, 'navigator', {
      value: { webdriver: false, userAgent: 'Mozilla/5.0', onLine: true },
      configurable: true,
    });

    const mockFetch = vi.fn(async (_url: RequestInfo | URL, init?: RequestInit) => {
      expect(init?.cache).toBe('no-store');
      return new Response(JSON.stringify([{ visits: 505 }]), { status: 200 });
    }) as unknown as typeof fetch;

    try {
      const latest = await refreshLatestVisitorCount(mockFetch);
      expect(latest).toBe(505);
      expect(mockFetch).toHaveBeenCalledTimes(1);
    } finally {
      Object.defineProperty(globalThis, 'navigator', {
        value: origNav,
        configurable: true,
      });
      vi.unstubAllEnvs();
    }
  });
});
