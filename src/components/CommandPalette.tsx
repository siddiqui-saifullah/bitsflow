import React, { useEffect, useMemo, useRef, useState } from 'react';
import { ArrowRight, Search, X } from 'lucide-react';
import { TOOL_CATALOG, ToolId } from '../types/tools';
import { ToolIcon, getToolIconBoxClass } from './ToolIcon';

interface CommandPaletteProps {
  open: boolean;
  onClose: () => void;
  onSelectTool: (id: ToolId) => void;
}

export const CommandPalette: React.FC<CommandPaletteProps> = ({
  open,
  onClose,
  onSelectTool,
}) => {
  const [query, setQuery] = useState('');
  const [activeIndex, setActiveIndex] = useState(0);
  const inputRef = useRef<HTMLInputElement>(null);

  const matches = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return TOOL_CATALOG;
    return TOOL_CATALOG.filter(
      (t) =>
        t.name.toLowerCase().includes(q) ||
        t.shortDesc.toLowerCase().includes(q) ||
        t.metaTag.toLowerCase().includes(q) ||
        t.keywords.some((k) => k.includes(q)),
    );
  }, [query]);

  useEffect(() => {
    if (open) {
      setQuery('');
      setActiveIndex(0);
      setTimeout(() => inputRef.current?.focus(), 20);
    }
  }, [open]);

  useEffect(() => {
    setActiveIndex(0);
  }, [query]);

  if (!open) return null;

  const handleKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === 'Escape') {
      e.preventDefault();
      onClose();
    } else if (e.key === 'ArrowDown') {
      e.preventDefault();
      setActiveIndex((i) => Math.min(matches.length - 1, i + 1));
    } else if (e.key === 'ArrowUp') {
      e.preventDefault();
      setActiveIndex((i) => Math.max(0, i - 1));
    } else if (e.key === 'Enter' && matches[activeIndex]) {
      e.preventDefault();
      onSelectTool(matches[activeIndex].id);
      onClose();
    }
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Search BitsFlow tools"
      onClick={onClose}
      className="bf-fade-in fixed inset-0 z-50 flex items-start justify-center bg-[#090B10]/65 px-4 pt-20"
    >
      <div
        onClick={(e) => e.stopPropagation()}
        onKeyDown={handleKeyDown}
        className="bf-pop-in w-full max-w-xl overflow-hidden rounded-xl border border-[#E5E7EB] bg-white shadow-2xl dark:border-[#23283B] dark:bg-[#131620]"
      >
        <div className="flex items-center gap-3 border-b border-[#E5E7EB] px-4 py-3 transition-colors focus-within:border-[#5146E5] dark:border-[#23283B] dark:focus-within:border-[#818CF8]">
          <Search
            size={18}
            className="shrink-0 text-[#667085] dark:text-[#A1AAC0]"
          />
          <input
            ref={inputRef}
            type="text"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search tools (PDF, Image, Developer, Text, Calc)..."
            className="w-full border-0 bg-transparent text-[14px] text-[#172033] placeholder:text-[#667085] focus:outline-none focus:ring-0 focus-visible:outline-none dark:text-[#F3F4F6] dark:placeholder:text-[#A1AAC0]"
          />
          <button
            type="button"
            onClick={onClose}
            aria-label="Close search"
            className="rounded-md p-1 text-[#667085] hover:bg-[#F7F8FA] hover:text-[#172033] dark:text-[#A1AAC0] dark:hover:bg-[#1B2030] dark:hover:text-white"
          >
            <X size={16} />
          </button>
        </div>

        <div className="max-h-80 overflow-y-auto p-2">
          {matches.length === 0 ? (
            <div className="px-4 py-8 text-center text-[13px] text-[#667085] dark:text-[#A1AAC0]">
              No matching tools found for &ldquo;{query}&rdquo;.
            </div>
          ) : (
            matches.map((tool, idx) => {
              const active = idx === activeIndex;
              return (
                <button
                  key={tool.id}
                  type="button"
                  onMouseEnter={() => setActiveIndex(idx)}
                  onClick={() => {
                    onSelectTool(tool.id);
                    onClose();
                  }}
                  className={`flex w-full items-center justify-between gap-3 rounded-lg px-3 py-2.5 text-left transition ${
                    active
                      ? 'bg-[#5146E5]/8 text-[#172033] dark:bg-[#6366F1]/15 dark:text-white'
                      : 'text-[#172033] hover:bg-[#F7F8FA] dark:text-[#E5E7EB] dark:hover:bg-[#1B2030]'
                  }`}
                >
                  <div className="flex min-w-0 items-center gap-3">
                    <div
                      className={`grid h-8 w-8 shrink-0 place-items-center rounded-lg border ${getToolIconBoxClass(tool.id)}`}
                    >
                      <ToolIcon toolId={tool.id} size={17} />
                    </div>
                    <div className="min-w-0">
                      <div className="flex items-center gap-2 text-[14px] font-semibold">
                        <span className="truncate">{tool.name}</span>
                        {tool.beta && (
                          <span className="shrink-0 rounded border border-amber-300 bg-amber-50 px-1.5 py-0.5 text-[10px] font-semibold uppercase tracking-wide text-amber-800 dark:border-amber-700/60 dark:bg-amber-950/40 dark:text-amber-300">
                            Beta
                          </span>
                        )}
                      </div>
                      <div className="truncate text-[12px] text-[#667085] dark:text-[#A1AAC0]">
                        {tool.metaTag} · {tool.shortDesc}
                      </div>
                    </div>
                  </div>
                  <ArrowRight
                    size={15}
                    className={`shrink-0 transition-transform duration-150 ${
                      active
                        ? 'translate-x-0.5 text-[#5146E5] dark:text-[#818CF8]'
                        : 'text-[#9CA3AF]'
                    }`}
                  />
                </button>
              );
            })
          )}
        </div>

        <div className="flex items-center justify-between border-t border-[#E5E7EB] bg-[#F7F8FA] px-4 py-2 text-[12px] text-[#667085] dark:border-[#23283B] dark:bg-[#090B10] dark:text-[#A1AAC0]">
          <span>Use ↑ ↓ to navigate · Enter to open</span>
          <span>Esc to close</span>
        </div>
      </div>
    </div>
  );
};
