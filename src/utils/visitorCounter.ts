export interface SupabaseVisitorConfig {
  url: string;
  anonKey: string;
}

export interface VisitorCounterResult {
  visits: number | null;
  previousVisits: number | null;
  configured: boolean;
  incremented: boolean;
  fromCache: boolean;
  needsSchemaSetup?: boolean;
  needsRpcSetup?: boolean;
}

const COUNTER_KEY = 'bitsflow_home';
const CACHE_STORAGE_KEY = 'bitsflow_cached_visits';
const SESSION_FLAG_KEY = 'bitsflow_visit_counted';
const REQUEST_TIMEOUT_MS = 3500;

/**
 * Formats an exact public visit count into milestone-based compact notation:
 * - Below 1,000: exact count with '+' (e.g. 856+, 999+)
 * - 1,000 to 999,999: highest completed 1,000 milestone (e.g. 1K+, 25K+, 999K+)
 * - 1,000,000 and above: highest completed 1,000,000 milestone (e.g. 1M+)
 */
export function formatMilestoneCount(count: number): string {
  const safe = Number.isFinite(count) && count > 0 ? Math.floor(count) : 0;
  if (safe < 1000) {
    return `${safe}+`;
  }
  if (safe < 1_000_000) {
    return `${Math.floor(safe / 1000)}K+`;
  }
  return `${Math.floor(safe / 1_000_000)}M+`;
}

let inflightPromise: Promise<VisitorCounterResult> | null = null;

export function resetVisitorCounterInflightForTest(): void {
  inflightPromise = null;
}

export function getSupabaseVisitorConfig(
  env: Record<string, string | undefined> = import.meta.env as Record<
    string,
    string | undefined
  >,
): SupabaseVisitorConfig | null {
  const rawUrl = env.VITE_SUPABASE_URL?.trim() ?? '';
  const anonKey = env.VITE_SUPABASE_ANON_KEY?.trim() ?? '';

  if (!rawUrl || !anonKey) return null;
  if (!/^https:\/\/[a-z0-9.-]+/i.test(rawUrl)) return null;
  if (
    rawUrl.includes('your-project-ref') ||
    anonKey.includes('your-supabase-anon-key')
  ) {
    return null;
  }

  return {
    url: rawUrl.replace(/\/+$/, ''),
    anonKey,
  };
}

export function readCachedVisitCount(): number | null {
  if (typeof window === 'undefined') return null;
  try {
    const raw = window.localStorage.getItem(CACHE_STORAGE_KEY);
    if (!raw) return null;
    const parsed = Number(raw);
    return Number.isFinite(parsed) && parsed >= 0 ? Math.floor(parsed) : null;
  } catch {
    return null;
  }
}

function writeCachedVisitCount(count: number): void {
  try {
    if (Number.isFinite(count) && count >= 0) {
      window.localStorage.setItem(CACHE_STORAGE_KEY, String(Math.floor(count)));
    }
  } catch {
    // Ignore storage restrictions
  }
}

function hasCountedThisSession(): boolean {
  try {
    return window.sessionStorage.getItem(SESSION_FLAG_KEY) === '1';
  } catch {
    return false;
  }
}

function markCountedThisSession(): void {
  try {
    window.sessionStorage.setItem(SESSION_FLAG_KEY, '1');
  } catch {
    // Ignore storage restrictions
  }
}

function isAutomatedPrerender(): boolean {
  if (typeof navigator === 'undefined') return true;
  if (navigator.webdriver) return true;
  return /HeadlessChrome/i.test(navigator.userAgent);
}

async function fetchWithTimeout(
  input: string,
  init: RequestInit,
  fetchFn: typeof fetch,
): Promise<Response> {
  const controller = new AbortController();
  const timer = globalThis.setTimeout(
    () => controller.abort(),
    REQUEST_TIMEOUT_MS,
  );
  try {
    return await fetchFn(input, { ...init, signal: controller.signal });
  } finally {
    globalThis.clearTimeout(timer);
  }
}

function buildSupabaseHeaders(
  anonKey: string,
  withJsonBody = false,
): Record<string, string> {
  const headers: Record<string, string> = {
    apikey: anonKey,
    Accept: 'application/json',
  };
  // Send Bearer header for legacy JWT anon keys; sb_publishable_ keys only need apikey
  if (anonKey.startsWith('eyJ')) {
    headers.Authorization = `Bearer ${anonKey}`;
  }
  if (withJsonBody) {
    headers['Content-Type'] = 'application/json';
  }
  return headers;
}

export async function fetchCurrentVisits(
  cfg: SupabaseVisitorConfig,
  fetchFn: typeof fetch = fetch,
): Promise<{ count: number | null; status: number }> {
  const endpoint = `${cfg.url}/rest/v1/site_metrics?id=eq.${COUNTER_KEY}&select=visits&limit=1`;
  const res = await fetchWithTimeout(
    endpoint,
    {
      method: 'GET',
      cache: 'no-store',
      headers: buildSupabaseHeaders(cfg.anonKey),
    },
    fetchFn,
  );
  if (!res.ok) return { count: null, status: res.status };
  const rows = (await res.json()) as Array<{ visits?: unknown }>;
  const count = Number(rows?.[0]?.visits);
  return {
    count: Number.isFinite(count) && count >= 0 ? Math.floor(count) : null,
    status: res.status,
  };
}

export async function incrementGlobalVisits(
  cfg: SupabaseVisitorConfig,
  fetchFn: typeof fetch = fetch,
): Promise<{ count: number | null; status: number }> {
  const endpoint = `${cfg.url}/rest/v1/rpc/increment_site_visits`;
  const res = await fetchWithTimeout(
    endpoint,
    {
      method: 'POST',
      cache: 'no-store',
      headers: buildSupabaseHeaders(cfg.anonKey, true),
      body: JSON.stringify({ counter_key: COUNTER_KEY }),
    },
    fetchFn,
  );
  if (!res.ok) return { count: null, status: res.status };
  const data = (await res.json()) as unknown;
  const count = Number(data);
  return {
    count: Number.isFinite(count) && count >= 0 ? Math.floor(count) : null,
    status: res.status,
  };
}

async function runSync(
  fetchFn: typeof fetch,
): Promise<VisitorCounterResult> {
  const cached = readCachedVisitCount();
  const cfg = getSupabaseVisitorConfig();

  if (!cfg) {
    return {
      visits: cached,
      previousVisits: cached,
      configured: false,
      incremented: false,
      fromCache: cached !== null,
    };
  }

  if (
    isAutomatedPrerender() ||
    (typeof navigator !== 'undefined' && navigator.onLine === false)
  ) {
    return {
      visits: cached,
      previousVisits: cached,
      configured: true,
      incremented: false,
      fromCache: cached !== null,
    };
  }

  try {
    const alreadyCounted = hasCountedThisSession();
    let rpcStatus: number | null = null;

    if (!alreadyCounted) {
      const inc = await incrementGlobalVisits(cfg, fetchFn);
      rpcStatus = inc.status;
      if (inc.count !== null) {
        markCountedThisSession();
        writeCachedVisitCount(inc.count);
        return {
          visits: inc.count,
          previousVisits:
            cached !== null && cached < inc.count
              ? cached
              : Math.max(0, inc.count - 1),
          configured: true,
          incremented: true,
          fromCache: false,
        };
      }
    }

    // Read persistent table count even if RPC returned 404/error (e.g. table exists with 500 visits)
    const latest = await fetchCurrentVisits(cfg, fetchFn);
    if (latest.count !== null) {
      writeCachedVisitCount(latest.count);
      return {
        visits: latest.count,
        previousVisits: cached,
        configured: true,
        incremented: false,
        fromCache: false,
        needsRpcSetup: rpcStatus === 404,
      };
    }

    if (rpcStatus === 404 || latest.status === 404) {
      return {
        visits: cached,
        previousVisits: cached,
        configured: true,
        incremented: false,
        fromCache: cached !== null,
        needsSchemaSetup: true,
      };
    }
  } catch {
    // Offline or timeout fallback
  }

  return {
    visits: cached,
    previousVisits: cached,
    configured: true,
    incremented: false,
    fromCache: cached !== null,
  };
}

/**
 * Deduplicates concurrent mounts (including React StrictMode) so only one
 * fast Supabase request runs per page entry.
 */
export function syncPublicVisitorCounter(
  fetchFn: typeof fetch = fetch,
): Promise<VisitorCounterResult> {
  if (!inflightPromise) {
    inflightPromise = runSync(fetchFn).finally(() => {
      inflightPromise = null;
    });
  }
  return inflightPromise;
}

/**
 * Fetches the latest persistent visit count directly from Supabase (no HTTP cache)
 * so external increments from other visitors appear on refresh or tab focus.
 */
export async function refreshLatestVisitorCount(
  fetchFn: typeof fetch = fetch,
): Promise<number | null> {
  const cfg = getSupabaseVisitorConfig();
  if (!cfg) return null;
  if (
    isAutomatedPrerender() ||
    (typeof navigator !== 'undefined' && navigator.onLine === false)
  ) {
    return null;
  }

  try {
    const latest = await fetchCurrentVisits(cfg, fetchFn);
    if (latest.count !== null) {
      writeCachedVisitCount(latest.count);
      return latest.count;
    }
  } catch {
    // Ignore transient network errors during background refresh
  }
  return null;
}
