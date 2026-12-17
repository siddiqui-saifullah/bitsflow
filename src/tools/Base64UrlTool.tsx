import React, { useMemo, useState } from 'react';
import { ArrowLeftRight, Check, Copy } from 'lucide-react';
import { ToolHeader } from '../components/ToolHeader';
import { decodeBase64Utf8, encodeBase64Utf8 } from '../utils/devTextUtils';

type CodecMode = 'base64-encode' | 'base64-decode' | 'url-encode' | 'url-decode';

export const Base64UrlTool: React.FC<{ onBack: () => void }> = ({
  onBack,
}) => {
  const [input, setInput] = useState('Hello BitsFlow! Privacy-first utilities 🚀');
  const [mode, setMode] = useState<CodecMode>('base64-encode');
  const [urlSafe, setUrlSafe] = useState(false);
  const [copied, setCopied] = useState(false);

  const result = useMemo(() => {
    if (!input) return { ok: true as const, value: '' };
    try {
      switch (mode) {
        case 'base64-encode':
          return { ok: true as const, value: encodeBase64Utf8(input, urlSafe) };
        case 'base64-decode':
          return { ok: true as const, value: decodeBase64Utf8(input) };
        case 'url-encode':
          return { ok: true as const, value: encodeURIComponent(input) };
        case 'url-decode':
          return { ok: true as const, value: decodeURIComponent(input) };
      }
    } catch (err) {
      return {
        ok: false as const,
        error: err instanceof Error ? err.message : 'Invalid input for selected codec.',
      };
    }
  }, [input, mode, urlSafe]);

  const handleCopy = async () => {
    if (!result.ok || !result.value) return;
    try {
      await navigator.clipboard.writeText(result.value);
      setCopied(true);
      setTimeout(() => setCopied(false), 1500);
    } catch {
      // Ignore clipboard permission errors
    }
  };

  return (
    <div>
      <ToolHeader
        toolId="base64-url"
        categoryLabel="Developer Tools"
        breadcrumbLabel="Base64 & URL"
        title="Base64 & URL Encoder / Decoder"
        description="Encode and decode UTF-8 text in standard Base64, URL-safe Base64, or URL percent-encoding locally."
        onBack={onBack}
        onReset={() => setInput('')}
        hasContent={input.length > 0}
      />

      <div className="rounded-xl border border-[#E5E7EB] bg-white p-5 sm:p-6 dark:border-[#253045] dark:bg-[#111827]">
        <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
          <div className="flex flex-wrap gap-1.5">
            {(
              [
                { id: 'base64-encode', label: 'Base64 Encode' },
                { id: 'base64-decode', label: 'Base64 Decode' },
                { id: 'url-encode', label: 'URL Encode' },
                { id: 'url-decode', label: 'URL Decode' },
              ] as const
            ).map((tab) => (
              <button
                key={tab.id}
                type="button"
                onClick={() => setMode(tab.id)}
                className={`rounded-lg px-3 py-1.5 text-[12px] font-medium transition ${
                  mode === tab.id
                    ? 'bg-[#5146E5] text-white'
                    : 'border border-[#E5E7EB] bg-[#F7F8FA] text-[#172033] hover:bg-[#F1F3F6] dark:border-[#253045] dark:bg-[#0B1120] dark:text-[#E5E7EB] dark:hover:bg-[#1A2234]'
                }`}
              >
                {tab.label}
              </button>
            ))}
          </div>

          <div className="flex items-center gap-3">
            {mode === 'base64-encode' && (
              <label className="flex cursor-pointer items-center gap-2 text-[12px] font-medium text-[#172033] dark:text-[#E5E7EB]">
                <input
                  type="checkbox"
                  checked={urlSafe}
                  onChange={(e) => setUrlSafe(e.target.checked)}
                  className="h-4 w-4 accent-[#5146E5]"
                />
                URL-safe (- / _)
              </label>
            )}
            <button
              type="button"
              disabled={!result.ok || !result.value}
              onClick={() => {
                if (!result.ok) return;
                setInput(result.value);
                setMode((prev) =>
                  prev === 'base64-encode'
                    ? 'base64-decode'
                    : prev === 'base64-decode'
                      ? 'base64-encode'
                      : prev === 'url-encode'
                        ? 'url-decode'
                        : 'url-encode',
                );
              }}
              className="inline-flex items-center gap-1 rounded-lg border border-[#E5E7EB] bg-white px-2.5 py-1.5 text-[12px] font-medium text-[#172033] transition hover:bg-[#F7F8FA] disabled:opacity-40 dark:border-[#253045] dark:bg-[#0B1120] dark:text-[#E5E7EB] dark:hover:bg-[#1A2234]"
            >
              <ArrowLeftRight size={13} /> Swap
            </button>
          </div>
        </div>

        <div className="grid gap-4 lg:grid-cols-2">
          <div>
            <div className="mb-1.5 text-[12px] font-semibold text-[#172033] dark:text-white">
              Input
            </div>
            <textarea
              value={input}
              onChange={(e) => setInput(e.target.value)}
              rows={10}
              spellCheck={false}
              placeholder="Enter text or encoded string..."
              className="w-full rounded-lg border border-[#E5E7EB] bg-[#F7F8FA] p-3 font-mono text-[12.5px] text-[#172033] focus:border-[#5146E5] focus:outline-none dark:border-[#253045] dark:bg-[#0B1120] dark:text-[#F3F4F6]"
            />
          </div>

          <div>
            <div className="mb-1.5 flex items-center justify-between">
              <span className="text-[12px] font-semibold text-[#172033] dark:text-white">
                Output
              </span>
              <button
                type="button"
                disabled={!result.ok || !result.value}
                onClick={() => void handleCopy()}
                className="inline-flex items-center gap-1 rounded-md border border-[#E5E7EB] bg-white px-2.5 py-1 text-[11px] font-medium text-[#172033] transition hover:bg-[#F7F8FA] disabled:opacity-40 dark:border-[#253045] dark:bg-[#0B1120] dark:text-[#E5E7EB] dark:hover:bg-[#1A2234]"
              >
                {copied ? <Check size={12} /> : <Copy size={12} />}
                {copied ? 'Copied' : 'Copy'}
              </button>
            </div>
            <textarea
              readOnly
              rows={10}
              value={result.ok ? result.value : ''}
              placeholder="Output appears here..."
              className="w-full rounded-lg border border-[#E5E7EB] bg-[#F7F8FA] p-3 font-mono text-[12.5px] text-[#172033] dark:border-[#253045] dark:bg-[#0B1120] dark:text-[#F3F4F6]"
            />
            {!result.ok && (
              <p className="mt-1.5 text-[12px] text-rose-600 dark:text-rose-400">
                {result.error}
              </p>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};
