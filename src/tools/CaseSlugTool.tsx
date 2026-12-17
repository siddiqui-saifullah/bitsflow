import React, { useMemo, useState } from 'react';
import { Check, Copy } from 'lucide-react';
import { ToolHeader } from '../components/ToolHeader';
import { CaseMode, slugify, transformCase } from '../utils/devTextUtils';

const CASE_OPTIONS: { id: CaseMode; label: string }[] = [
  { id: 'upper', label: 'UPPERCASE' },
  { id: 'lower', label: 'lowercase' },
  { id: 'title', label: 'Title Case' },
  { id: 'sentence', label: 'Sentence case' },
  { id: 'camel', label: 'camelCase' },
  { id: 'pascal', label: 'PascalCase' },
  { id: 'snake', label: 'snake_case' },
  { id: 'kebab', label: 'kebab-case' },
  { id: 'constant', label: 'CONSTANT_CASE' },
];

export const CaseSlugTool: React.FC<{ onBack: () => void }> = ({ onBack }) => {
  const [text, setText] = useState('BitsFlow Browser Utility Platform 2026!');
  const [copiedKey, setCopiedKey] = useState<string | null>(null);

  const slug = useMemo(() => slugify(text), [text]);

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
        toolId="case-slug"
        categoryLabel="Text Tools"
        breadcrumbLabel="Case & Slug"
        title="Case & URL Slug Converter"
        description="Convert headings, identifiers, and sentences across casing conventions or generate clean SEO-friendly URL slugs."
        onBack={onBack}
        onReset={() => setText('')}
        hasContent={text.length > 0}
      />

      <div className="rounded-xl border border-[#E5E7EB] bg-white p-5 sm:p-6 dark:border-[#23283B] dark:bg-[#131620]">
        <div className="mb-3 flex flex-wrap gap-1.5">
          {CASE_OPTIONS.map((opt) => (
            <button
              key={opt.id}
              type="button"
              onClick={() => setText((prev) => transformCase(prev, opt.id))}
              className="rounded-lg border border-[#E5E7EB] bg-[#F7F8FA] px-3 py-1.5 text-[12px] font-medium text-[#172033] transition hover:border-[#5146E5] hover:bg-white dark:border-[#23283B] dark:bg-[#090B10] dark:text-[#E5E7EB] dark:hover:border-[#818CF8] dark:hover:bg-[#1B2030]"
            >
              {opt.label}
            </button>
          ))}
        </div>

        <div className="relative">
          <textarea
            value={text}
            onChange={(e) => setText(e.target.value)}
            rows={7}
            placeholder="Type or paste text to transform..."
            className="w-full rounded-lg border border-[#E5E7EB] bg-[#F7F8FA] p-3.5 text-[14px] text-[#172033] focus:border-[#5146E5] focus:outline-none dark:border-[#23283B] dark:bg-[#090B10] dark:text-[#F3F4F6]"
          />
          <button
            type="button"
            disabled={!text}
            onClick={() => void copy('main', text)}
            className="mt-2 inline-flex items-center gap-1.5 rounded-lg border border-[#E5E7EB] bg-white px-3 py-1.5 text-[12px] font-medium text-[#172033] transition hover:bg-[#F7F8FA] disabled:opacity-40 dark:border-[#23283B] dark:bg-[#090B10] dark:text-[#E5E7EB] dark:hover:bg-[#1B2030]"
          >
            {copiedKey === 'main' ? <Check size={13} /> : <Copy size={13} />}
            {copiedKey === 'main' ? 'Copied text' : 'Copy text'}
          </button>
        </div>

        <div className="mt-5 rounded-lg border border-[#E5E7EB] bg-[#F7F8FA] p-4 dark:border-[#23283B] dark:bg-[#090B10]">
          <div className="mb-1.5 flex items-center justify-between text-[12px]">
            <span className="font-semibold text-[#172033] dark:text-white">
              SEO URL Slug preview
            </span>
            <button
              type="button"
              disabled={!slug}
              onClick={() => void copy('slug', slug)}
              className="inline-flex items-center gap-1 rounded border border-[#E5E7EB] bg-white px-2.5 py-1 text-[11px] font-medium text-[#172033] transition hover:bg-[#F7F8FA] disabled:opacity-40 dark:border-[#23283B] dark:bg-[#131620] dark:text-[#E5E7EB] dark:hover:bg-[#1B2030]"
            >
              {copiedKey === 'slug' ? <Check size={12} /> : <Copy size={12} />}
              {copiedKey === 'slug' ? 'Copied slug' : 'Copy slug'}
            </button>
          </div>
          <div className="font-mono text-[13px] break-all text-[#5146E5] dark:text-[#818CF8]">
            {slug || '—'}
          </div>
        </div>
      </div>
    </div>
  );
};
