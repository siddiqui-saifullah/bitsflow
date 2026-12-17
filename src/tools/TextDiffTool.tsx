import React, { useMemo, useState } from 'react';
import { ArrowLeftRight } from 'lucide-react';
import { ToolHeader } from '../components/ToolHeader';
import { computeLineDiff } from '../utils/devTextUtils';

const SAMPLE_LEFT = `function greet(name) {
  console.log("Hello " + name);
  return true;
}`;

const SAMPLE_RIGHT = `function greet(name: string): boolean {
  const message = \`Hello \${name}\`;
  console.log(message);
  return true;
}`;

export const TextDiffTool: React.FC<{ onBack: () => void }> = ({ onBack }) => {
  const [leftText, setLeftText] = useState(SAMPLE_LEFT);
  const [rightText, setRightText] = useState(SAMPLE_RIGHT);
  const [onlyChanges, setOnlyChanges] = useState(false);

  const diffState = useMemo(() => {
    try {
      const lines = computeLineDiff(leftText, rightText);
      const added = lines.filter((l) => l.type === 'added').length;
      const removed = lines.filter((l) => l.type === 'removed').length;
      return { ok: true as const, lines, added, removed };
    } catch (err) {
      return {
        ok: false as const,
        error: err instanceof Error ? err.message : 'Unable to diff inputs.',
      };
    }
  }, [leftText, rightText]);

  const visibleLines = useMemo(() => {
    if (!diffState.ok) return [];
    return onlyChanges
      ? diffState.lines.filter((l) => l.type !== 'same')
      : diffState.lines;
  }, [diffState, onlyChanges]);

  return (
    <div>
      <ToolHeader
        toolId="text-diff"
        categoryLabel="Developer Tools"
        breadcrumbLabel="Diff Checker"
        title="Code & Text Diff Checker"
        description="Compare two blocks of code or text line-by-line locally with added, removed, and unchanged highlights."
        onBack={onBack}
        onReset={() => {
          setLeftText('');
          setRightText('');
        }}
        hasContent={Boolean(leftText || rightText)}
      />

      <div className="rounded-xl border border-[#E5E7EB] bg-white p-5 sm:p-6 dark:border-[#253045] dark:bg-[#111827]">
        <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => {
                setLeftText(rightText);
                setRightText(leftText);
              }}
              className="inline-flex items-center gap-1 rounded-lg border border-[#E5E7EB] bg-[#F7F8FA] px-2.5 py-1.5 text-[12px] font-medium text-[#172033] transition hover:bg-[#F1F3F6] dark:border-[#253045] dark:bg-[#0B1120] dark:text-[#E5E7EB] dark:hover:bg-[#1A2234]"
            >
              <ArrowLeftRight size={13} /> Swap sides
            </button>
            <label className="flex cursor-pointer items-center gap-2 rounded-lg border border-[#E5E7EB] bg-[#F7F8FA] px-2.5 py-1.5 text-[12px] font-medium text-[#172033] dark:border-[#253045] dark:bg-[#0B1120] dark:text-[#E5E7EB]">
              <input
                type="checkbox"
                checked={onlyChanges}
                onChange={(e) => setOnlyChanges(e.target.checked)}
                className="h-3.5 w-3.5 accent-[#5146E5]"
              />
              Show changes only
            </label>
          </div>

          {diffState.ok && (
            <div className="tabular-meta flex items-center gap-2 text-[12px] font-semibold">
              <span className="rounded bg-emerald-100 px-2 py-0.5 text-[#116E4F] dark:bg-emerald-950/50 dark:text-emerald-300">
                +{diffState.added} added
              </span>
              <span className="rounded bg-rose-100 px-2 py-0.5 text-rose-800 dark:bg-rose-950/50 dark:text-rose-300">
                -{diffState.removed} removed
              </span>
            </div>
          )}
        </div>

        <div className="grid gap-4 lg:grid-cols-2">
          <div>
            <div className="mb-1 text-[12px] font-semibold text-[#172033] dark:text-white">
              Original (Left)
            </div>
            <textarea
              value={leftText}
              onChange={(e) => setLeftText(e.target.value)}
              rows={8}
              spellCheck={false}
              placeholder="Paste original text or code..."
              className="w-full rounded-lg border border-[#E5E7EB] bg-[#F7F8FA] p-3 font-mono text-[12.5px] text-[#172033] focus:border-[#5146E5] focus:outline-none dark:border-[#253045] dark:bg-[#0B1120] dark:text-[#F3F4F6]"
            />
          </div>

          <div>
            <div className="mb-1 text-[12px] font-semibold text-[#172033] dark:text-white">
              Modified (Right)
            </div>
            <textarea
              value={rightText}
              onChange={(e) => setRightText(e.target.value)}
              rows={8}
              spellCheck={false}
              placeholder="Paste modified text or code..."
              className="w-full rounded-lg border border-[#E5E7EB] bg-[#F7F8FA] p-3 font-mono text-[12.5px] text-[#172033] focus:border-[#5146E5] focus:outline-none dark:border-[#253045] dark:bg-[#0B1120] dark:text-[#F3F4F6]"
            />
          </div>
        </div>

        {!diffState.ok ? (
          <div className="mt-4 rounded-lg border border-rose-200 bg-rose-50 px-3.5 py-2.5 text-[12.5px] text-rose-800 dark:border-rose-900/60 dark:bg-rose-950/30 dark:text-rose-200">
            {diffState.error}
          </div>
        ) : (
          <div className="mt-5 overflow-hidden rounded-lg border border-[#E5E7EB] dark:border-[#253045]">
            <div className="border-b border-[#E5E7EB] bg-[#F7F8FA] px-3 py-2 text-[12px] font-semibold text-[#172033] dark:border-[#253045] dark:bg-[#0B1120] dark:text-white">
              Unified line diff
            </div>
            <div className="max-h-96 overflow-auto font-mono text-[12px]">
              {visibleLines.length === 0 ? (
                <div className="p-4 text-center text-[#667085] dark:text-[#9CA3AF]">
                  No differences found.
                </div>
              ) : (
                visibleLines.map((line, i) => (
                  <div
                    key={i}
                    className={`flex items-start border-b border-[#E5E7EB]/60 last:border-b-0 dark:border-[#253045]/60 ${
                      line.type === 'added'
                        ? 'bg-emerald-50 text-[#116E4F] dark:bg-emerald-950/30 dark:text-emerald-200'
                        : line.type === 'removed'
                          ? 'bg-rose-50 text-rose-800 dark:bg-rose-950/30 dark:text-rose-200'
                          : 'bg-white text-[#172033] dark:bg-[#111827] dark:text-[#E5E7EB]'
                    }`}
                  >
                    <span className="tabular-meta w-10 shrink-0 select-none border-r border-[#E5E7EB]/70 px-2 py-1 text-right text-[11px] opacity-60 dark:border-[#253045]">
                      {line.leftLine ?? ''}
                    </span>
                    <span className="tabular-meta w-10 shrink-0 select-none border-r border-[#E5E7EB]/70 px-2 py-1 text-right text-[11px] opacity-60 dark:border-[#253045]">
                      {line.rightLine ?? ''}
                    </span>
                    <span className="w-6 shrink-0 select-none py-1 text-center font-bold">
                      {line.type === 'added'
                        ? '+'
                        : line.type === 'removed'
                          ? '−'
                          : ' '}
                    </span>
                    <pre className="flex-1 py-1 pr-3 whitespace-pre-wrap break-all">
                      {line.text || ' '}
                    </pre>
                  </div>
                ))
              )}
            </div>
          </div>
        )}
      </div>
    </div>
  );
};
