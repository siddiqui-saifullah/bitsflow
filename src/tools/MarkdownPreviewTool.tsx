import React, { useState } from 'react';
import { Check, Copy, Download } from 'lucide-react';
import { ToolHeader } from '../components/ToolHeader';
import { downloadBlob } from '../utils/format';

const SAMPLE_MD = `# BitsFlow Notes

**Your files. Your device. Your privacy.**

- Zero server uploads
- Instant local preview
- Export to \`.md\` anytime

> Built as a modular utility workspace by [Grawity](https://grawity.in).

\`\`\`ts
const privacyFirst = true;
\`\`\`
`;

function renderInline(line: string): React.ReactNode[] {
  const tokens = line.split(/(\*\*[^*]+\*\*|`[^`]+`|\[[^\]]+\]\([^)]+\))/g);
  return tokens.map((tok, i) => {
    if (tok.startsWith('**') && tok.endsWith('**')) {
      return <strong key={i}>{tok.slice(2, -2)}</strong>;
    }
    if (tok.startsWith('`') && tok.endsWith('`')) {
      return (
        <code
          key={i}
          className="rounded bg-[#E5E7EB]/70 px-1.5 py-0.5 font-mono text-[12px] dark:bg-[#1E293B]"
        >
          {tok.slice(1, -1)}
        </code>
      );
    }
    const linkMatch = tok.match(/^\[([^\]]+)\]\((https?:\/\/[^)\s]+)\)$/);
    if (linkMatch) {
      return (
        <a
          key={i}
          href={linkMatch[2]}
          target="_blank"
          rel="noopener noreferrer"
          className="font-medium text-[#5146E5] underline dark:text-[#818CF8]"
        >
          {linkMatch[1]}
        </a>
      );
    }
    return <React.Fragment key={i}>{tok}</React.Fragment>;
  });
}

function renderMarkdownBlocks(markdown: string): React.ReactNode[] {
  const lines = markdown.split(/\r?\n/);
  const nodes: React.ReactNode[] = [];
  let i = 0;

  while (i < lines.length) {
    const line = lines[i];

    if (line.startsWith('```')) {
      const codeLines: string[] = [];
      i++;
      while (i < lines.length && !lines[i].startsWith('```')) {
        codeLines.push(lines[i]);
        i++;
      }
      nodes.push(
        <pre
          key={`code-${i}`}
          className="my-3 overflow-x-auto rounded-lg border border-[#E5E7EB] bg-[#111827] p-3 font-mono text-[12px] text-[#F3F4F6] dark:border-[#23283B] dark:bg-[#020617]"
        >
          <code>{codeLines.join('\n')}</code>
        </pre>,
      );
      i++;
      continue;
    }

    if (line.startsWith('# ')) {
      nodes.push(
        <h1
          key={`h1-${i}`}
          className="font-heading mt-2 mb-2 text-[22px] font-bold text-[#172033] dark:text-white"
        >
          {renderInline(line.slice(2))}
        </h1>,
      );
    } else if (line.startsWith('## ')) {
      nodes.push(
        <h2
          key={`h2-${i}`}
          className="font-heading mt-3 mb-1.5 text-[18px] font-semibold text-[#172033] dark:text-white"
        >
          {renderInline(line.slice(3))}
        </h2>,
      );
    } else if (line.startsWith('### ')) {
      nodes.push(
        <h3
          key={`h3-${i}`}
          className="font-heading mt-2.5 mb-1 text-[15px] font-semibold text-[#172033] dark:text-white"
        >
          {renderInline(line.slice(4))}
        </h3>,
      );
    } else if (line.startsWith('> ')) {
      nodes.push(
        <blockquote
          key={`bq-${i}`}
          className="my-2 border-l-3 border-[#5146E5] pl-3 text-[13.5px] italic text-[#667085] dark:border-[#818CF8] dark:text-[#A1AAC0]"
        >
          {renderInline(line.slice(2))}
        </blockquote>,
      );
    } else if (/^[-*]\s+/.test(line)) {
      const listItems: string[] = [];
      while (i < lines.length && /^[-*]\s+/.test(lines[i])) {
        listItems.push(lines[i].replace(/^[-*]\s+/, ''));
        i++;
      }
      nodes.push(
        <ul
          key={`ul-${i}`}
          className="my-2 list-disc space-y-1 pl-5 text-[14px] text-[#172033] dark:text-[#E5E7EB]"
        >
          {listItems.map((item, idx) => (
            <li key={idx}>{renderInline(item)}</li>
          ))}
        </ul>,
      );
      continue;
    } else if (line.trim() === '') {
      nodes.push(<div key={`sp-${i}`} className="h-2" />);
    } else {
      nodes.push(
        <p
          key={`p-${i}`}
          className="my-1.5 text-[14px] leading-relaxed text-[#172033] dark:text-[#E5E7EB]"
        >
          {renderInline(line)}
        </p>,
      );
    }
    i++;
  }
  return nodes;
}

export const MarkdownPreviewTool: React.FC<{ onBack: () => void }> = ({
  onBack,
}) => {
  const [markdown, setMarkdown] = useState(SAMPLE_MD);
  const [copied, setCopied] = useState(false);

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(markdown);
      setCopied(true);
      setTimeout(() => setCopied(false), 1500);
    } catch {
      // Ignore clipboard failures
    }
  };

  return (
    <div>
      <ToolHeader
        toolId="markdown-preview"
        categoryLabel="Text Tools"
        breadcrumbLabel="Markdown"
        title="Markdown Editor & Safe Preview"
        description="Edit Markdown with a live XSS-safe React preview and download your document locally."
        onBack={onBack}
        onReset={() => setMarkdown('')}
        hasContent={markdown.length > 0}
      />

      <div className="rounded-xl border border-[#E5E7EB] bg-white p-5 sm:p-6 dark:border-[#23283B] dark:bg-[#131620]">
        <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
          <button
            type="button"
            onClick={() => setMarkdown(SAMPLE_MD)}
            className="rounded-lg border border-[#E5E7EB] bg-[#F7F8FA] px-2.5 py-1.5 text-[12px] font-medium text-[#172033] transition hover:bg-[#F1F3F6] dark:border-[#23283B] dark:bg-[#090B10] dark:text-[#E5E7EB] dark:hover:bg-[#1B2030]"
          >
            Load sample
          </button>
          <div className="flex items-center gap-2">
            <button
              type="button"
              disabled={!markdown}
              onClick={() => void handleCopy()}
              className="inline-flex items-center gap-1 rounded-lg border border-[#E5E7EB] bg-white px-3 py-1.5 text-[12px] font-medium text-[#172033] transition hover:bg-[#F7F8FA] disabled:opacity-40 dark:border-[#23283B] dark:bg-[#090B10] dark:text-[#E5E7EB] dark:hover:bg-[#1B2030]"
            >
              {copied ? <Check size={13} /> : <Copy size={13} />}
              {copied ? 'Copied .md' : 'Copy Markdown'}
            </button>
            <button
              type="button"
              disabled={!markdown}
              onClick={() =>
                downloadBlob(
                  new Blob([markdown], { type: 'text/markdown;charset=utf-8' }),
                  'notes.md',
                )
              }
              className="inline-flex items-center gap-1 rounded-lg bg-[#5146E5] px-3.5 py-1.5 text-[12px] font-medium text-white transition hover:bg-[#4338CA] disabled:opacity-40"
            >
              <Download size={13} /> Download .md
            </button>
          </div>
        </div>

        <div className="grid gap-4 lg:grid-cols-2">
          <div>
            <div className="mb-1.5 text-[12px] font-semibold text-[#172033] dark:text-white">
              Markdown source
            </div>
            <textarea
              value={markdown}
              onChange={(e) => setMarkdown(e.target.value)}
              rows={15}
              spellCheck={false}
              placeholder="# Write Markdown here..."
              className="w-full rounded-lg border border-[#E5E7EB] bg-[#F7F8FA] p-3 font-mono text-[12.5px] text-[#172033] focus:border-[#5146E5] focus:outline-none dark:border-[#23283B] dark:bg-[#090B10] dark:text-[#F3F4F6]"
            />
          </div>

          <div>
            <div className="mb-1.5 text-[12px] font-semibold text-[#172033] dark:text-white">
              Live preview
            </div>
            <div className="h-[374px] overflow-y-auto rounded-lg border border-[#E5E7EB] bg-[#F7F8FA] p-4 dark:border-[#23283B] dark:bg-[#090B10]">
              {markdown.trim() ? (
                renderMarkdownBlocks(markdown)
              ) : (
                <p className="text-[13px] text-[#667085] dark:text-[#A1AAC0]">
                  Start typing Markdown on the left to preview...
                </p>
              )}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
