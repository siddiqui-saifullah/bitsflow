import React, { useMemo, useState } from 'react';
import { Braces, Check, Copy, Download } from 'lucide-react';
import { StatusBanner, StatusState } from '../components/StatusBanner';
import { ToolHeader } from '../components/ToolHeader';
import { jsonToTypeScript, parseJsonWithPosition } from '../utils/devTextUtils';
import { downloadBlob } from '../utils/format';

const SAMPLE_JSON = `{
  "service": "BitsFlow",
  "privacyFirst": true,
  "version": 1,
  "categories": ["pdf", "image", "developer", "text"],
  "owner": {
    "name": "Grawity",
    "url": "https://grawity.in"
  }
}`;

export const JsonToolkitTool: React.FC<{ onBack: () => void }> = ({
  onBack,
}) => {
  const [input, setInput] = useState(SAMPLE_JSON);
  const [indent, setIndent] = useState<2 | 4 | 'tab'>(2);
  const [rootTypeName, setRootTypeName] = useState('RootConfig');
  const [mode, setMode] = useState<'formatted' | 'minified' | 'typescript'>('formatted');
  const [copied, setCopied] = useState(false);
  const [status, setStatus] = useState<StatusState | null>(null);

  const parsed = useMemo(() => parseJsonWithPosition(input), [input]);

  const output = useMemo(() => {
    if (!input.trim()) return '';
    if (!parsed.ok) return '';
    if (mode === 'minified') return JSON.stringify(parsed.value);
    if (mode === 'typescript') {
      return jsonToTypeScript(parsed.value, rootTypeName.trim() || 'Root');
    }
    return JSON.stringify(
      parsed.value,
      null,
      indent === 'tab' ? '\t' : indent,
    );
  }, [input, parsed, mode, indent, rootTypeName]);

  const handleCopy = async () => {
    if (!output) return;
    try {
      await navigator.clipboard.writeText(output);
      setCopied(true);
      setTimeout(() => setCopied(false), 1500);
    } catch {
      setStatus({ type: 'warning', message: 'Clipboard access blocked.' });
    }
  };

  const handleDownload = () => {
    if (!output) return;
    const isTs = mode === 'typescript';
    const blob = new Blob([output], {
      type: isTs ? 'text/plain;charset=utf-8' : 'application/json;charset=utf-8',
    });
    downloadBlob(blob, isTs ? 'types.ts' : 'formatted.json');
  };

  return (
    <div>
      <ToolHeader
        toolId="json-toolkit"
        categoryLabel="Developer Tools"
        breadcrumbLabel="JSON Toolkit"
        title="JSON Formatter, Validator & TypeScript"
        description="Validate JSON with line and column diagnostics, beautify or minify payloads, and generate TypeScript interfaces locally."
        onBack={onBack}
        onReset={() => {
          setInput('');
          setStatus(null);
        }}
        hasContent={input.length > 0}
      />

      <div className="rounded-xl border border-[#E5E7EB] bg-white p-5 sm:p-6 dark:border-[#23283B] dark:bg-[#131620]">
        <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
          <div className="flex flex-wrap gap-1.5">
            {(
              [
                { id: 'formatted', label: 'Beautify JSON' },
                { id: 'minified', label: 'Minify JSON' },
                { id: 'typescript', label: 'JSON → TypeScript' },
              ] as const
            ).map((tab) => (
              <button
                key={tab.id}
                type="button"
                onClick={() => setMode(tab.id)}
                className={`rounded-lg px-3 py-1.5 text-[12px] font-medium transition ${
                  mode === tab.id
                    ? 'bg-[#5146E5] text-white'
                    : 'border border-[#E5E7EB] bg-[#F7F8FA] text-[#172033] hover:bg-[#F1F3F6] dark:border-[#23283B] dark:bg-[#090B10] dark:text-[#E5E7EB] dark:hover:bg-[#1B2030]'
                }`}
              >
                {tab.label}
              </button>
            ))}
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {mode === 'formatted' && (
              <select
                value={String(indent)}
                onChange={(e) =>
                  setIndent(
                    e.target.value === 'tab'
                      ? 'tab'
                      : (Number(e.target.value) as 2 | 4),
                  )
                }
                aria-label="Indentation"
                className="rounded-lg border border-[#E5E7EB] bg-[#F7F8FA] px-2.5 py-1.5 text-[12px] text-[#172033] dark:border-[#23283B] dark:bg-[#090B10] dark:text-white"
              >
                <option value="2">2 spaces</option>
                <option value="4">4 spaces</option>
                <option value="tab">Tabs</option>
              </select>
            )}

            {mode === 'typescript' && (
              <input
                type="text"
                value={rootTypeName}
                onChange={(e) => setRootTypeName(e.target.value)}
                placeholder="Root interface"
                aria-label="Root TypeScript interface name"
                className="w-32 rounded-lg border border-[#E5E7EB] bg-[#F7F8FA] px-2.5 py-1.5 text-[12px] text-[#172033] dark:border-[#23283B] dark:bg-[#090B10] dark:text-white"
              />
            )}

            <button
              type="button"
              onClick={() => setInput(SAMPLE_JSON)}
              className="rounded-lg border border-[#E5E7EB] bg-white px-2.5 py-1.5 text-[12px] font-medium text-[#172033] transition hover:bg-[#F7F8FA] dark:border-[#23283B] dark:bg-[#090B10] dark:text-[#E5E7EB] dark:hover:bg-[#1B2030]"
            >
              Load sample
            </button>
          </div>
        </div>

        <div className="grid gap-4 lg:grid-cols-2">
          <div>
            <div className="mb-1.5 flex items-center justify-between text-[12px]">
              <span className="font-semibold text-[#172033] dark:text-white">
                Input JSON
              </span>
              {input.trim() && (
                <span
                  className={`font-medium ${
                    parsed.ok
                      ? 'text-[#15966A] dark:text-[#34D399]'
                      : 'text-rose-600 dark:text-rose-400'
                  }`}
                >
                  {parsed.ok
                    ? 'Valid JSON'
                    : parsed.line
                      ? `Syntax error at line ${parsed.line}, col ${parsed.column}`
                      : 'Invalid JSON'}
                </span>
              )}
            </div>
            <textarea
              value={input}
              onChange={(e) => setInput(e.target.value)}
              rows={15}
              spellCheck={false}
              placeholder="Paste raw JSON here..."
              className={`w-full rounded-lg border bg-[#F7F8FA] p-3 font-mono text-[12.5px] leading-relaxed text-[#172033] focus:outline-none dark:bg-[#090B10] dark:text-[#F3F4F6] ${
                input.trim() && !parsed.ok
                  ? 'border-rose-400 dark:border-rose-500'
                  : 'border-[#E5E7EB] focus:border-[#5146E5] dark:border-[#23283B] dark:focus:border-[#6366F1]'
              }`}
            />
            {input.trim() && !parsed.ok && (
              <p className="mt-1.5 text-[12px] text-rose-600 dark:text-rose-400">
                {parsed.error}
              </p>
            )}
          </div>

          <div>
            <div className="mb-1.5 flex items-center justify-between text-[12px]">
              <span className="inline-flex items-center gap-1.5 font-semibold text-[#172033] dark:text-white">
                <Braces size={13} />
                {mode === 'typescript'
                  ? 'TypeScript Interfaces'
                  : mode === 'minified'
                    ? 'Minified Output'
                    : 'Formatted Output'}
              </span>
              <div className="flex items-center gap-1.5">
                <button
                  type="button"
                  disabled={!output}
                  onClick={() => void handleCopy()}
                  className="inline-flex items-center gap-1 rounded-md border border-[#E5E7EB] bg-white px-2.5 py-1 text-[11px] font-medium text-[#172033] transition hover:bg-[#F7F8FA] disabled:opacity-40 dark:border-[#23283B] dark:bg-[#090B10] dark:text-[#E5E7EB] dark:hover:bg-[#1B2030]"
                >
                  {copied ? <Check size={12} /> : <Copy size={12} />}
                  {copied ? 'Copied' : 'Copy'}
                </button>
                <button
                  type="button"
                  disabled={!output}
                  onClick={handleDownload}
                  className="inline-flex items-center gap-1 rounded-md border border-[#E5E7EB] bg-white px-2.5 py-1 text-[11px] font-medium text-[#172033] transition hover:bg-[#F7F8FA] disabled:opacity-40 dark:border-[#23283B] dark:bg-[#090B10] dark:text-[#E5E7EB] dark:hover:bg-[#1B2030]"
                >
                  <Download size={12} />
                  Download
                </button>
              </div>
            </div>
            <textarea
              readOnly
              value={output}
              rows={15}
              spellCheck={false}
              placeholder="Output appears here..."
              className="w-full rounded-lg border border-[#E5E7EB] bg-[#F7F8FA] p-3 font-mono text-[12.5px] leading-relaxed text-[#172033] dark:border-[#23283B] dark:bg-[#090B10] dark:text-[#F3F4F6]"
            />
          </div>
        </div>

        <StatusBanner status={status} />
      </div>
    </div>
  );
};
