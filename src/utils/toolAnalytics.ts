import { ToolId } from '../types/tools';

export type ToolAnalyticsEvent =
  | 'tool_open'
  | 'tool_start'
  | 'tool_success'
  | 'tool_error';

export interface ToolTelemetryBucket {
  opens: number;
  starts: number;
  successes: number;
  errors: number;
  lastUsedAt: number;
}

export type ToolTelemetryMap = Partial<Record<ToolId, ToolTelemetryBucket>>;

const TELEMETRY_STORAGE_KEY = 'bitsflow_tool_telemetry_v1';

/**
 * Privacy-safe, fileless local telemetry counter tracking only tool IDs and
 * lifecycle event counts (`tool_open`, `tool_start`, `tool_success`, `tool_error`).
 * Never stores filenames, document sizes, or user inputs.
 */
export function loadToolTelemetry(): ToolTelemetryMap {
  if (typeof window === 'undefined') return {};
  try {
    const raw = window.localStorage.getItem(TELEMETRY_STORAGE_KEY);
    if (!raw) return {};
    const parsed = JSON.parse(raw) as unknown;
    if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) {
      return {};
    }
    return parsed as ToolTelemetryMap;
  } catch {
    return {};
  }
}

export function trackToolEvent(
  event: ToolAnalyticsEvent,
  toolId: ToolId,
  nowMs: number = Date.now(),
): ToolTelemetryBucket {
  const current = loadToolTelemetry();
  const prev: ToolTelemetryBucket = current[toolId] ?? {
    opens: 0,
    starts: 0,
    successes: 0,
    errors: 0,
    lastUsedAt: nowMs,
  };

  const updated: ToolTelemetryBucket = {
    opens: prev.opens + (event === 'tool_open' ? 1 : 0),
    starts: prev.starts + (event === 'tool_start' ? 1 : 0),
    successes: prev.successes + (event === 'tool_success' ? 1 : 0),
    errors: prev.errors + (event === 'tool_error' ? 1 : 0),
    lastUsedAt: nowMs,
  };

  const nextMap: ToolTelemetryMap = {
    ...current,
    [toolId]: updated,
  };

  if (typeof window !== 'undefined') {
    try {
      window.localStorage.setItem(TELEMETRY_STORAGE_KEY, JSON.stringify(nextMap));
    } catch {
      // Ignore storage quota / private-browsing errors
    }
  }

  return updated;
}

export function getTopToolsByTelemetry(
  map: ToolTelemetryMap,
  limit = 5,
): ToolId[] {
  return (Object.entries(map) as [ToolId, ToolTelemetryBucket | undefined][])
    .filter((entry): entry is [ToolId, ToolTelemetryBucket] => Boolean(entry[1]))
    .sort((a, b) => {
      const scoreA = a[1].successes * 3 + a[1].opens;
      const scoreB = b[1].successes * 3 + b[1].opens;
      return scoreB - scoreA || b[1].lastUsedAt - a[1].lastUsedAt;
    })
    .slice(0, limit)
    .map(([id]) => id);
}
