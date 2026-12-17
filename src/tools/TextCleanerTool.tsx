import React, { useState } from 'react';
import { Check, Copy, Sparkles } from 'lucide-react';
import { ToolHeader } from '../components/ToolHeader';
import { cleanText } from '../utils/devTextUtils';

export const TextCleanerTool: React.FC<{ onBack: () => void }> = ({
  onBack,
}) => {
  const [text, setText] = useState(
    '  apple  \nbanana\n\n  apple  \ncherry   pie\nbanana\n',
  );
  const [trimLines, setTrimLines] = useState(true);
  const [collapseSpaces, setCollapseSpaces] = useState(true);
  const [removeBlankLines, setRemoveBlankLines] = useState(true);
  const [deduplicateLines, setDeduplicateLines] = useState(true);
  const [caseInsensitiveDedupe, setCaseInsensitiveDedupe] = useState(false);
  const [sortLines, setSortLines] = useState<'none' | 'asc' | 'desc'>('none');

  const [findStr, setFindStr] = useState('');
  const [replaceStr, setReplaceStr] = useState('');
  const [useRegex, setUseRegex] = useState(false);
  const [replaceError, setReplaceError] = useState<string | null>(null);
  const [copied, setCopied] = useState(false);

  const applyClean = () => {
    setReplaceError(null);
    setText((prev) =>
      cleanText(prev, {
        trimLines,
        collapseSpaces,
        removeBlankLines,
        deduplicateLines,
        caseInsensitiveDedupe,
        sortLines,
      }),
    );
  };

  const applyReplace = () => {
    if (!findStr) return;
    setReplaceError(null);
    try {
      if (useRegex) {
        const re = new RegExp(findStr, 'g');
        setText((prev) => prev.replace(re, replaceStr));
      } else {
        setText((prev) => prev.split(findStr).join(replaceStr));
      }
    } catch (err) {
      setReplaceError(
        err instanceof Error ? err.message : 'Invalid find regular expression.',
      );
    }
  };

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(text);
      setCopied(true);
      setTimeout(() => setCopied(false), 1500);
    } catch {
      // Ignore clipboard failures
    }
  };

  return (
    <div>
      <ToolHeader
        toolId="text-cleaner"
        categoryLabel="Text Tools"
        breadcrumbLabel="Text Cleaner"
        title="Text Cleaner, Deduplicator & Find/Replace"
        description="Strip extra whitespace, remove blank or duplicate lines, sort lists, and run bulk Find & Replace locally."
        onBack={onBack}
        onReset={() => setText('')}
        hasContent={text.length > 0}
      />

      <div className="rounded-xl border border-[#E5E7EB] bg-white p-5 sm:p-6 dark:border-[#253045] dark:bg-[#111827]">
        <div className="grid gap-4 lg:grid-cols-12">
          <div className="space-y-4 lg:col-span-4">
            <div className="rounded-lg border border-[#E5E7EB] bg-[#F7F8FA] p-4 dark:border-[#253045] dark:bg-[#0B1120]">
              <div className="mb-2.5 text-[12px] font-semibold text-[#172033] dark:text-white">
                Cleanup options
              </div>
              <div className="space-y-2 text-[13px] text-[#172033] dark:text-[#E5E7EB]">
                {[
                  { label: 'Trim line edges', checked: trimLines, set: setTrimLines },
                  {
                    label: 'Collapse extra spaces',
                    checked: collapseSpaces,
                    set: setCollapseSpaces,
                  },
                  {
                    label: 'Remove blank lines',
                    checked: removeBlankLines,
                    set: setRemoveBlankLines,
                  },
                  {
                    label: 'Remove duplicate lines',
                    checked: deduplicateLines,
                    set: setDeduplicateLines,
                  },
                  {
                    label: 'Case-insensitive dedupe',
                    checked: caseInsensitiveDedupe,
                    set: setCaseInsensitiveDedupe,
                  },
                ].map((opt) => (
                  <label key={opt.label} className="flex cursor-pointer items-center gap-2">
                    <input
                      type="checkbox"
                      checked={opt.checked}
                      onChange={(e) => opt.set(e.target.checked)}
                      className="h-4 w-4 accent-[#5146E5]"
                    />
                    <span>{opt.label}</span>
                  </label>
                ))}
              </div>

              <label className="mt-3 block">
                <span className="block text-[11px] font-semibold text-[#667085] dark:text-[#9CA3AF]">
                  Sort lines
                </span>
                <select
                  value={sortLines}
                  onChange={(e) =>
                    setSortLines(e.target.value as 'none' | 'asc' | 'desc')
                  }
                  className="mt-1 w-full rounded-lg border border-[#E5E7EB] bg-white px-2.5 py-1.5 text-[12.5px] text-[#172033] dark:border-[#253045] dark:bg-[#111827] dark:text-white"
                >
                  <option value="none">Keep original order</option>
                  <option value="asc">Sort A → Z</option>
                  <option value="desc">Sort Z → A</option>
                </select>
              </label>

              <button
                type="button"
                onClick={applyClean}
                className="mt-3 inline-flex w-full items-center justify-center gap-1.5 rounded-lg bg-[#5146E5] px-4 py-2 text-[13px] font-medium text-white transition hover:bg-[#4338CA]"
              >
                <Sparkles size={14} /> Clean Text
              </button>
            </div>

            <div className="rounded-lg border border-[#E5E7EB] bg-[#F7F8FA] p-4 dark:border-[#253045] dark:bg-[#0B1120]">
              <div className="mb-2 text-[12px] font-semibold text-[#172033] dark:text-white">
                Bulk Find &amp; Replace
              </div>
              <input
                type="text"
                value={findStr}
                onChange={(e) => setFindStr(e.target.value)}
                placeholder="Find..."
                className="w-full rounded-lg border border-[#E5E7EB] bg-white px-2.5 py-1.5 text-[12.5px] text-[#172033] dark:border-[#253045] dark:bg-[#111827] dark:text-white"
              />
              <input
                type="text"
                value={replaceStr}
                onChange={(e) => setReplaceStr(e.target.value)}
                placeholder="Replace with..."
                className="mt-2 w-full rounded-lg border border-[#E5E7EB] bg-white px-2.5 py-1.5 text-[12.5px] text-[#172033] dark:border-[#253045] dark:bg-[#111827] dark:text-white"
              />
              <label className="mt-2 flex cursor-pointer items-center gap-2 text-[12px] text-[#667085] dark:text-[#9CA3AF]">
                <input
                  type="checkbox"
                  checked={useRegex}
                  onChange={(e) => setUseRegex(e.target.checked)}
                  className="h-3.5 w-3.5 accent-[#5146E5]"
                />
                Use Regular Expression
              </label>
              {replaceError && (
                <p className="mt-1.5 text-[11px] text-rose-600 dark:text-rose-400">
                  {replaceError}
                </p>
              )}
              <button
                type="button"
                disabled={!findStr}
                onClick={applyReplace}
                className="mt-3 w-full rounded-lg border border-[#E5E7EB] bg-white px-3 py-1.5 text-[12.5px] font-medium text-[#172033] transition hover:bg-[#F7F8FA] disabled:opacity-40 dark:border-[#253045] dark:bg-[#111827] dark:text-white dark:hover:bg-[#1A2234]"
              >
                Replace All
              </button>
            </div>
          </div>

          <div className="lg:col-span-8">
            <div className="mb-1.5 flex items-center justify-between">
              <span className="text-[12px] font-semibold text-[#172033] dark:text-white">
                Text workspace
              </span>
              <button
                type="button"
                disabled={!text}
                onClick={() => void handleCopy()}
                className="inline-flex items-center gap-1 rounded-md border border-[#E5E7EB] bg-white px-2.5 py-1 text-[11px] font-medium text-[#172033] transition hover:bg-[#F7F8FA] disabled:opacity-40 dark:border-[#253045] dark:bg-[#0B1120] dark:text-[#E5E7EB] dark:hover:bg-[#1A2234]"
              >
                {copied ? <Check size={12} /> : <Copy size={12} />}
                {copied ? 'Copied' : 'Copy'}
              </button>
            </div>
            <textarea
              value={text}
              onChange={(e) => setText(e.target.value)}
              rows={17}
              placeholder="Paste lists, logs, or messy text here..."
              className="w-full rounded-lg border border-[#E5E7EB] bg-[#F7F8FA] p-3 font-mono text-[13px] text-[#172033] focus:border-[#5146E5] focus:outline-none dark:border-[#253045] dark:bg-[#0B1120] dark:text-[#F3F4F6]"
            />
          </div>
        </div>
      </div>
    </div>
  );
};
