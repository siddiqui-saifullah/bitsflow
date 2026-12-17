import React, { useEffect, useMemo, useState } from 'react';
import { Check, Copy } from 'lucide-react';
import { ToolHeader } from '../components/ToolHeader';

function formatRelative(msDiff: number): string {
  const absSec = Math.round(Math.abs(msDiff) / 1000);
  if (absSec < 60) return `${absSec}s ${msDiff >= 0 ? 'ago' : 'from now'}`;
  const mins = Math.round(absSec / 60);
  if (mins < 60) return `${mins}m ${msDiff >= 0 ? 'ago' : 'from now'}`;
  const hours = Math.round(mins / 60);
  if (hours < 48) return `${hours}h ${msDiff >= 0 ? 'ago' : 'from now'}`;
  const days = Math.round(hours / 24);
  return `${days}d ${msDiff >= 0 ? 'ago' : 'from now'}`;
}

export const TimestampConverterTool: React.FC<{ onBack: () => void }> = ({
  onBack,
}) => {
  const [nowMs, setNowMs] = useState(() => Date.now());
  const [unixInput, setUnixInput] = useState(() =>
    String(Math.floor(Date.now() / 1000)),
  );
  const [isoInput, setIsoInput] = useState(() => new Date().toISOString());
  const [copiedKey, setCopiedKey] = useState<string | null>(null);

  useEffect(() => {
    const id = setInterval(() => setNowMs(Date.now()), 1000);
    return () => clearInterval(id);
  }, []);

  const unixParsed = useMemo(() => {
    const trimmed = unixInput.trim();
    if (!trimmed) return null;
    const num = Number(trimmed);
    if (!Number.isFinite(num)) return null;
    // Treat >= 1e12 as milliseconds, otherwise seconds
    const ms = Math.abs(num) >= 1e12 ? num : num * 1000;
    const d = new Date(ms);
    if (Number.isNaN(d.getTime())) return null;
    return {
      iso: d.toISOString(),
      utc: d.toUTCString(),
      local: d.toLocaleString(),
      seconds: Math.floor(ms / 1000),
      millis: Math.trunc(ms),
      relative: formatRelative(nowMs - ms),
    };
  }, [unixInput, nowMs]);

  const isoParsed = useMemo(() => {
    const trimmed = isoInput.trim();
    if (!trimmed) return null;
    const d = new Date(trimmed);
    if (Number.isNaN(d.getTime())) return null;
    return {
      seconds: Math.floor(d.getTime() / 1000),
      millis: d.getTime(),
      utc: d.toUTCString(),
      local: d.toLocaleString(),
    };
  }, [isoInput]);

  const copy = async (key: string, val: string) => {
    try {
      await navigator.clipboard.writeText(val);
      setCopiedKey(key);
      setTimeout(() => setCopiedKey(null), 1500);
    } catch {
      // Ignore clipboard failures
    }
  };

  return (
    <div>
      <ToolHeader
        toolId="timestamp-converter"
        categoryLabel="Developer Tools"
        breadcrumbLabel="Timestamps"
        title="Unix Timestamp Converter"
        description="Convert Unix seconds or milliseconds to ISO-8601, UTC, local time, and relative offsets."
        onBack={onBack}
      />

      <div className="space-y-5 rounded-xl border border-[#E5E7EB] bg-white p-5 sm:p-6 dark:border-[#253045] dark:bg-[#111827]">
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-lg border border-[#E5E7EB] bg-[#F7F8FA] p-4 dark:border-[#253045] dark:bg-[#0B1120]">
          <div>
            <div className="text-[11px] font-semibold uppercase tracking-wider text-[#667085] dark:text-[#9CA3AF]">
              Current Unix Epoch (seconds)
            </div>
            <div className="tabular-meta mt-0.5 font-mono text-[22px] font-bold text-[#5146E5] dark:text-[#818CF8]">
              {Math.floor(nowMs / 1000)}
            </div>
          </div>
          <div className="flex flex-wrap gap-2">
            <button
              type="button"
              onClick={() => setUnixInput(String(Math.floor(nowMs / 1000)))}
              className="rounded-lg border border-[#E5E7EB] bg-white px-3 py-1.5 text-[12px] font-medium text-[#172033] transition hover:bg-[#F7F8FA] dark:border-[#253045] dark:bg-[#111827] dark:text-white dark:hover:bg-[#1A2234]"
            >
              Use current timestamp
            </button>
            <button
              type="button"
              onClick={() => void copy('now', String(Math.floor(nowMs / 1000)))}
              className="inline-flex items-center gap-1 rounded-lg bg-[#5146E5] px-3 py-1.5 text-[12px] font-medium text-white transition hover:bg-[#4338CA]"
            >
              {copiedKey === 'now' ? <Check size={13} /> : <Copy size={13} />}
              {copiedKey === 'now' ? 'Copied' : 'Copy'}
            </button>
          </div>
        </div>

        <div className="grid gap-5 lg:grid-cols-2">
          <div className="rounded-lg border border-[#E5E7EB] bg-[#F7F8FA] p-4 dark:border-[#253045] dark:bg-[#0B1120]">
            <label className="block text-[12px] font-semibold text-[#172033] dark:text-white">
              Unix Timestamp (seconds or ms)
              <input
                type="text"
                value={unixInput}
                onChange={(e) => setUnixInput(e.target.value)}
                className="tabular-meta mt-1.5 w-full rounded-lg border border-[#E5E7EB] bg-white px-3 py-2 font-mono text-[13px] text-[#172033] dark:border-[#253045] dark:bg-[#111827] dark:text-white"
              />
            </label>

            {unixParsed ? (
              <div className="mt-3 space-y-2 text-[12px]">
                {[
                  { label: 'ISO-8601', value: unixParsed.iso },
                  { label: 'UTC', value: unixParsed.utc },
                  { label: 'Local', value: unixParsed.local },
                  { label: 'Relative', value: unixParsed.relative },
                ].map((r) => (
                  <div
                    key={r.label}
                    className="flex items-center justify-between gap-2 rounded border border-[#E5E7EB] bg-white px-2.5 py-1.5 dark:border-[#253045] dark:bg-[#111827]"
                  >
                    <span className="truncate font-mono text-[#172033] dark:text-[#E5E7EB]">
                      <strong className="mr-2 font-sans text-[#667085] dark:text-[#9CA3AF]">
                        {r.label}:
                      </strong>
                      {r.value}
                    </span>
                    <button
                      type="button"
                      onClick={() => void copy(`u-${r.label}`, r.value)}
                      className="shrink-0 rounded p-1 text-[#667085] transition hover:bg-[#F7F8FA] hover:text-[#172033] dark:text-[#9CA3AF] dark:hover:bg-[#1A2234] dark:hover:text-white"
                    >
                      {copiedKey === `u-${r.label}` ? <Check size={12} /> : <Copy size={12} />}
                    </button>
                  </div>
                ))}
              </div>
            ) : (
              <p className="mt-3 text-[12px] text-rose-600 dark:text-rose-400">
                Enter a valid numeric Unix timestamp.
              </p>
            )}
          </div>

          <div className="rounded-lg border border-[#E5E7EB] bg-[#F7F8FA] p-4 dark:border-[#253045] dark:bg-[#0B1120]">
            <label className="block text-[12px] font-semibold text-[#172033] dark:text-white">
              Date / ISO-8601 String
              <input
                type="text"
                value={isoInput}
                onChange={(e) => setIsoInput(e.target.value)}
                placeholder="2026-12-16T00:00:00Z"
                className="tabular-meta mt-1.5 w-full rounded-lg border border-[#E5E7EB] bg-white px-3 py-2 font-mono text-[13px] text-[#172033] dark:border-[#253045] dark:bg-[#111827] dark:text-white"
              />
            </label>

            {isoParsed ? (
              <div className="mt-3 space-y-2 text-[12px]">
                {[
                  { label: 'Seconds', value: String(isoParsed.seconds) },
                  { label: 'Milliseconds', value: String(isoParsed.millis) },
                  { label: 'UTC', value: isoParsed.utc },
                  { label: 'Local', value: isoParsed.local },
                ].map((r) => (
                  <div
                    key={r.label}
                    className="flex items-center justify-between gap-2 rounded border border-[#E5E7EB] bg-white px-2.5 py-1.5 dark:border-[#253045] dark:bg-[#111827]"
                  >
                    <span className="truncate font-mono text-[#172033] dark:text-[#E5E7EB]">
                      <strong className="mr-2 font-sans text-[#667085] dark:text-[#9CA3AF]">
                        {r.label}:
                      </strong>
                      {r.value}
                    </span>
                    <button
                      type="button"
                      onClick={() => void copy(`i-${r.label}`, r.value)}
                      className="shrink-0 rounded p-1 text-[#667085] transition hover:bg-[#F7F8FA] hover:text-[#172033] dark:text-[#9CA3AF] dark:hover:bg-[#1A2234] dark:hover:text-white"
                    >
                      {copiedKey === `i-${r.label}` ? <Check size={12} /> : <Copy size={12} />}
                    </button>
                  </div>
                ))}
              </div>
            ) : (
              <p className="mt-3 text-[12px] text-rose-600 dark:text-rose-400">
                Enter a valid ISO or RFC-2822 date string.
              </p>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};
