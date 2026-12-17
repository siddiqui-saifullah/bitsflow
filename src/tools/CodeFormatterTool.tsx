import React, { useMemo, useState } from 'react';
import { Check, Copy, Download } from 'lucide-react';
import { ToolHeader } from '../components/ToolHeader';
import { formatCss, formatSql } from '../utils/devTextUtils';
import { downloadBlob } from '../utils/format';

const SAMPLE_SQL =
  'select u.id, u.email, count(o.id) as total_orders from users u left join orders o on o.user_id = u.id where u.active = 1 group by u.id, u.email order by total_orders desc limit 25;';

const SAMPLE_CSS =
  '.card{display:flex;flex-direction:column;gap:12px;padding:16px;border:1px solid #e5e7eb;border-radius:12px}.card:hover{border-color:#5146e5}';

export const CodeFormatterTool: React.FC<{ onBack: () => void }> = ({
  onBack,
}) => {
  const [lang, setLang] = useState<'sql' | 'css'>('sql');
  const [mode, setMode] = useState<'beautify' | 'minify'>('beautify');
  const [input, setInput] = useState(SAMPLE_SQL);
  const [copied, setCopied] = useState(false);

  const output = useMemo(() => {
    if (!input.trim()) return '';
    return lang === 'sql' ? formatSql(input, mode) : formatCss(input, mode);
  }, [input, lang, mode]);

  const switchLang = (next: 'sql' | 'css') => {
    setLang(next);
    setInput(next === 'sql' ? SAMPLE_SQL : SAMPLE_CSS);
  };

  const handleCopy = async () => {
    if (!output) return;
    try {
      await navigator.clipboard.writeText(output);
      setCopied(true);
      setTimeout(() => setCopied(false), 1500);
    } catch {
      // Ignore clipboard failures
    }
  };

  return (
    <div>
      <ToolHeader
        toolId="code-formatter"
        categoryLabel="Developer Tools"
        breadcrumbLabel="SQL & CSS"
        title="SQL & CSS Formatter"
        description="Beautify or minify SQL queries and CSS stylesheets directly in your browser."
        onBack={onBack}
        onReset={() => setInput('')}
        hasContent={input.length > 0}
      />

      <div className="rounded-xl border border-[#E5E7EB] bg-white p-5 sm:p-6 dark:border-[#253045] dark:bg-[#111827]">
        <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
          <div className="flex flex-wrap gap-1.5">
            {(
              [
                { id: 'sql', label: 'SQL' },
                { id: 'css', label: 'CSS' },
              ] as const
            ).map((l) => (
              <button
                key={l.id}
                type="button"
                onClick={() => switchLang(l.id)}
                className={`rounded-lg px-3 py-1.5 text-[12px] font-medium transition ${
                  lang === l.id
                    ? 'bg-[#111827] text-white dark:bg-[#5146E5]'
                    : 'border border-[#E5E7EB] bg-[#F7F8FA] text-[#172033] hover:bg-[#F1F3F6] dark:border-[#253045] dark:bg-[#0B1120] dark:text-[#E5E7EB] dark:hover:bg-[#1A2234]'
                }`}
              >
                {l.label}
              </button>
            ))}
          </div>

          <div className="flex flex-wrap gap-1.5">
            {(
              [
                { id: 'beautify', label: 'Beautify' },
                { id: 'minify', label: 'Minify' },
              ] as const
            ).map((m) => (
              <button
                key={m.id}
                type="button"
                onClick={() => setMode(m.id)}
                className={`rounded-lg px-3 py-1.5 text-[12px] font-medium transition ${
                  mode === m.id
                    ? 'bg-[#5146E5] text-white'
                    : 'border border-[#E5E7EB] bg-[#F7F8FA] text-[#172033] hover:bg-[#F1F3F6] dark:border-[#253045] dark:bg-[#0B1120] dark:text-[#E5E7EB] dark:hover:bg-[#1A2234]'
                }`}
              >
                {m.label}
              </button>
            ))}
          </div>
        </div>

        <div className="grid gap-4 lg:grid-cols-2">
          <div>
            <div className="mb-1.5 text-[12px] font-semibold text-[#172033] dark:text-white">
              Input {lang.toUpperCase()}
            </div>
            <textarea
              value={input}
              onChange={(e) => setInput(e.target.value)}
              rows={12}
              spellCheck={false}
              className="w-full rounded-lg border border-[#E5E7EB] bg-[#F7F8FA] p-3 font-mono text-[12.5px] text-[#172033] focus:border-[#5146E5] focus:outline-none dark:border-[#253045] dark:bg-[#0B1120] dark:text-[#F3F4F6]"
            />
          </div>

          <div>
            <div className="mb-1.5 flex items-center justify-between">
              <span className="text-[12px] font-semibold text-[#172033] dark:text-white">
                Formatted {lang.toUpperCase()}
              </span>
              <div className="flex gap-1.5">
                <button
                  type="button"
                  disabled={!output}
                  onClick={() => void handleCopy()}
                  className="inline-flex items-center gap-1 rounded-md border border-[#E5E7EB] bg-white px-2.5 py-1 text-[11px] font-medium text-[#172033] transition hover:bg-[#F7F8FA] disabled:opacity-40 dark:border-[#253045] dark:bg-[#0B1120] dark:text-[#E5E7EB] dark:hover:bg-[#1A2234]"
                >
                  {copied ? <Check size={12} /> : <Copy size={12} />}
                  {copied ? 'Copied' : 'Copy'}
                </button>
                <button
                  type="button"
                  disabled={!output}
                  onClick={() =>
                    downloadBlob(
                      new Blob([output], { type: 'text/plain;charset=utf-8' }),
                      lang === 'sql' ? 'query.sql' : 'styles.css',
                    )
                  }
                  className="inline-flex items-center gap-1 rounded-md border border-[#E5E7EB] bg-white px-2.5 py-1 text-[11px] font-medium text-[#172033] transition hover:bg-[#F7F8FA] disabled:opacity-40 dark:border-[#253045] dark:bg-[#0B1120] dark:text-[#E5E7EB] dark:hover:bg-[#1A2234]"
                >
                  <Download size={12} /> Download
                </button>
              </div>
            </div>
            <textarea
              readOnly
              value={output}
              rows={12}
              spellCheck={false}
              className="w-full rounded-lg border border-[#E5E7EB] bg-[#F7F8FA] p-3 font-mono text-[12.5px] text-[#172033] dark:border-[#253045] dark:bg-[#0B1120] dark:text-[#F3F4F6]"
            />
          </div>
        </div>
      </div>
    </div>
  );
};
