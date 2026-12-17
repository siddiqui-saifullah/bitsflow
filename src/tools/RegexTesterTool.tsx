import React, { useMemo, useState } from 'react';
import { ToolHeader } from '../components/ToolHeader';

const FLAGS = ['g', 'i', 'm', 's', 'u'] as const;

interface MatchEntry {
  index: number;
  match: string;
  groups: string[];
}

export const RegexTesterTool: React.FC<{ onBack: () => void }> = ({
  onBack,
}) => {
  const [pattern, setPattern] = useState('\\b([a-zA-Z0-9._%+-]+)@([a-zA-Z0-9.-]+\\.[a-zA-Z]{2,})\\b');
  const [activeFlags, setActiveFlags] = useState<string[]>(['g', 'i']);
  const [sampleText, setSampleText] = useState(
    'Contact support@grawity.in or hello@bitsflow.local for workspace questions.',
  );

  const toggleFlag = (flag: string) => {
    setActiveFlags((prev) =>
      prev.includes(flag) ? prev.filter((f) => f !== flag) : [...prev, flag],
    );
  };

  const evaluated = useMemo(() => {
    if (!pattern) {
      return { ok: true as const, matches: [] as MatchEntry[], segments: [{ text: sampleText, hit: false }] };
    }
    try {
      const flagStr = activeFlags.join('');
      const re = new RegExp(pattern, flagStr);
      const matches: MatchEntry[] = [];
      const segments: { text: string; hit: boolean }[] = [];

      if (flagStr.includes('g')) {
        let lastIndex = 0;
        let safety = 0;
        for (const m of sampleText.matchAll(re)) {
          if (safety++ > 1000) break;
          const idx = m.index ?? 0;
          if (idx > lastIndex) {
            segments.push({ text: sampleText.slice(lastIndex, idx), hit: false });
          }
          segments.push({ text: m[0], hit: true });
          matches.push({
            index: idx,
            match: m[0],
            groups: m.slice(1).map((g) => g ?? ''),
          });
          lastIndex = idx + m[0].length;
          if (m[0].length === 0) break;
        }
        if (lastIndex < sampleText.length) {
          segments.push({ text: sampleText.slice(lastIndex), hit: false });
        }
      } else {
        const m = re.exec(sampleText);
        if (m) {
          const idx = m.index;
          if (idx > 0) segments.push({ text: sampleText.slice(0, idx), hit: false });
          segments.push({ text: m[0], hit: true });
          if (idx + m[0].length < sampleText.length) {
            segments.push({ text: sampleText.slice(idx + m[0].length), hit: false });
          }
          matches.push({
            index: idx,
            match: m[0],
            groups: m.slice(1).map((g) => g ?? ''),
          });
        } else {
          segments.push({ text: sampleText, hit: false });
        }
      }

      return { ok: true as const, matches, segments };
    } catch (err) {
      return {
        ok: false as const,
        error: err instanceof Error ? err.message : 'Invalid regular expression.',
      };
    }
  }, [pattern, activeFlags, sampleText]);

  return (
    <div>
      <ToolHeader
        toolId="regex-tester"
        categoryLabel="Developer Tools"
        breadcrumbLabel="Regex Tester"
        title="Regex Tester"
        description="Test JavaScript regular expressions locally with flag toggles, highlighted match spans, and capture group inspection."
        onBack={onBack}
        onReset={() => {
          setPattern('');
          setSampleText('');
        }}
        hasContent={Boolean(pattern || sampleText)}
      />

      <div className="rounded-xl border border-[#E5E7EB] bg-white p-5 sm:p-6 dark:border-[#23283B] dark:bg-[#131620]">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center">
          <div className="flex flex-1 items-center rounded-lg border border-[#E5E7EB] bg-[#F7F8FA] px-3 py-2 font-mono text-[13px] dark:border-[#23283B] dark:bg-[#090B10]">
            <span className="text-[#9CA3AF]">/</span>
            <input
              type="text"
              value={pattern}
              onChange={(e) => setPattern(e.target.value)}
              aria-label="Regular expression pattern"
              placeholder="Enter regex pattern..."
              className="mx-1.5 w-full bg-transparent text-[#172033] focus:outline-none dark:text-white"
            />
            <span className="text-[#9CA3AF]">/{activeFlags.join('')}</span>
          </div>

          <div className="flex items-center gap-1">
            {FLAGS.map((f) => {
              const active = activeFlags.includes(f);
              return (
                <button
                  key={f}
                  type="button"
                  onClick={() => toggleFlag(f)}
                  className={`h-9 w-9 rounded-lg font-mono text-[13px] font-semibold transition ${
                    active
                      ? 'bg-[#5146E5] text-white'
                      : 'border border-[#E5E7EB] bg-[#F7F8FA] text-[#667085] hover:text-[#172033] dark:border-[#23283B] dark:bg-[#090B10] dark:text-[#A1AAC0] dark:hover:bg-[#1B2030] dark:hover:text-white'
                  }`}
                >
                  {f}
                </button>
              );
            })}
          </div>
        </div>

        {!evaluated.ok && (
          <div className="mt-3 rounded-lg border border-rose-200 bg-rose-50 px-3.5 py-2 text-[12.5px] text-rose-800 dark:border-rose-900/60 dark:bg-rose-950/30 dark:text-rose-200">
            {evaluated.error}
          </div>
        )}

        <div className="mt-4 grid gap-4 lg:grid-cols-2">
          <div>
            <div className="mb-1.5 text-[12px] font-semibold text-[#172033] dark:text-white">
              Test string
            </div>
            <textarea
              value={sampleText}
              onChange={(e) => setSampleText(e.target.value)}
              rows={8}
              spellCheck={false}
              className="w-full rounded-lg border border-[#E5E7EB] bg-[#F7F8FA] p-3 font-mono text-[12.5px] text-[#172033] focus:border-[#5146E5] focus:outline-none dark:border-[#23283B] dark:bg-[#090B10] dark:text-[#F3F4F6]"
            />
          </div>

          <div>
            <div className="mb-1.5 flex items-center justify-between text-[12px]">
              <span className="font-semibold text-[#172033] dark:text-white">
                Highlighted matches
              </span>
              {evaluated.ok && (
                <span className="tabular-meta font-medium text-[#5146E5] dark:text-[#818CF8]">
                  {evaluated.matches.length} match
                  {evaluated.matches.length === 1 ? '' : 'es'}
                </span>
              )}
            </div>
            <div className="min-h-[198px] rounded-lg border border-[#E5E7EB] bg-[#F7F8FA] p-3 font-mono text-[12.5px] leading-relaxed whitespace-pre-wrap break-words text-[#172033] dark:border-[#23283B] dark:bg-[#090B10] dark:text-[#F3F4F6]">
              {evaluated.ok
                ? evaluated.segments.map((seg, i) =>
                    seg.hit ? (
                      <mark
                        key={i}
                        className="rounded bg-[#5146E5]/20 px-0.5 text-[#3730A3] dark:bg-[#6366F1]/35 dark:text-indigo-200"
                      >
                        {seg.text || '∅'}
                      </mark>
                    ) : (
                      <span key={i}>{seg.text}</span>
                    ),
                  )
                : null}
            </div>
          </div>
        </div>

        {evaluated.ok && evaluated.matches.length > 0 && (
          <div className="mt-4 rounded-lg border border-[#E5E7EB] bg-[#F7F8FA] p-3.5 dark:border-[#23283B] dark:bg-[#090B10]">
            <div className="mb-2 text-[12px] font-semibold text-[#172033] dark:text-white">
              Match &amp; capture groups
            </div>
            <div className="max-h-44 space-y-1.5 overflow-y-auto font-mono text-[12px]">
              {evaluated.matches.map((m, idx) => (
                <div
                  key={idx}
                  className="flex flex-wrap items-center gap-2 rounded border border-[#E5E7EB] bg-white px-2.5 py-1.5 dark:border-[#23283B] dark:bg-[#131620]"
                >
                  <span className="tabular-meta text-[#667085] dark:text-[#A1AAC0]">
                    #{idx + 1} @{m.index}:
                  </span>
                  <span className="font-semibold text-[#172033] dark:text-white">
                    {JSON.stringify(m.match)}
                  </span>
                  {m.groups.map((g, gIdx) => (
                    <span
                      key={gIdx}
                      className="rounded bg-[#5146E5]/10 px-1.5 py-0.5 text-[11px] text-[#5146E5] dark:bg-[#6366F1]/20 dark:text-[#818CF8]"
                    >
                      ${gIdx + 1}: {JSON.stringify(g)}
                    </span>
                  ))}
                </div>
              ))}
            </div>
          </div>
        )}
      </div>
    </div>
  );
};
