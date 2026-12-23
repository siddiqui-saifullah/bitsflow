import React from 'react';
import { ChevronRight, Cloud, Lock, RotateCcw } from 'lucide-react';
import { TOOL_CATALOG, ToolId } from '../types/tools';
import { ToolIcon, getToolIconBoxClass } from './ToolIcon';

interface ToolHeaderProps {
  toolId: ToolId;
  categoryLabel: string;
  breadcrumbLabel: string;
  title: string;
  description: string;
  onBack: () => void;
  onReset?: () => void;
  hasContent?: boolean;
  processingBadge?: 'local' | 'cloud';
}

export const ToolHeader: React.FC<ToolHeaderProps> = ({
  toolId,
  categoryLabel,
  breadcrumbLabel,
  title,
  description,
  onBack,
  onReset,
  hasContent = false,
  processingBadge = 'local',
}) => {
  return (
    <>
      {hasContent && onReset && (
        <div className="bf-tool-header-app hidden mb-3 items-center justify-end">
          <button
            type="button"
            onClick={onReset}
            className="inline-flex items-center gap-1.5 rounded-lg border border-[#E5E7EB] bg-white px-3 py-1.5 text-[12.5px] font-medium text-[#172033] transition hover:bg-[#F7F8FA] dark:border-[#23283B] dark:bg-[#131620] dark:text-[#E5E7EB] dark:hover:bg-[#1B2030]"
          >
            <RotateCcw size={13} />
            Reset workspace
          </button>
        </div>
      )}

      <div className="bf-tool-header-web mb-6 border-b border-[#E5E7EB] pb-5 dark:border-[#23283B]">
        <nav
          aria-label="Breadcrumb"
          className="mb-3 flex flex-wrap items-center gap-1.5 text-[13px] text-[#667085] dark:text-[#A1AAC0]"
        >
          <button
            type="button"
            onClick={onBack}
            className="font-medium text-[#172033] transition hover:text-[#5146E5] dark:text-[#E5E7EB] dark:hover:text-[#818CF8]"
          >
            Home
          </button>
          <ChevronRight size={14} aria-hidden="true" />
          <button
            type="button"
            onClick={onBack}
            className="transition hover:text-[#172033] dark:hover:text-white"
          >
            {categoryLabel}
          </button>
          <ChevronRight size={14} aria-hidden="true" />
          <span className="font-medium text-[#5146E5] dark:text-[#818CF8]">
            {breadcrumbLabel}
          </span>
        </nav>

        <div className="flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between">
          <div className="flex items-start gap-3.5">
            <div
              className={`mt-0.5 grid h-11 w-11 shrink-0 place-items-center rounded-xl border ${getToolIconBoxClass(toolId)}`}
            >
              <ToolIcon toolId={toolId} size={22} />
            </div>
            <div>
              <div className="flex flex-wrap items-center gap-2">
                <h1 className="font-heading text-[24px] font-semibold leading-tight tracking-tight text-[#172033] sm:text-[28px] dark:text-[#F3F4F6]">
                  {title}
                </h1>
                {TOOL_CATALOG.find((t) => t.id === toolId)?.beta && (
                  <span className="rounded-md border border-amber-300 bg-amber-50 px-2 py-0.5 text-[11px] font-semibold uppercase tracking-wide text-amber-800 dark:border-amber-700/60 dark:bg-amber-950/40 dark:text-amber-300">
                    Beta
                  </span>
                )}
              </div>
              <p className="mt-1 max-w-2xl text-[14px] text-[#667085] dark:text-[#A1AAC0]">
                {description}
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2 self-start">
            {hasContent && onReset && (
              <button
                type="button"
                onClick={onReset}
                className="inline-flex items-center gap-1.5 rounded-lg border border-[#E5E7EB] bg-white px-3 py-1.5 text-[13px] font-medium text-[#172033] transition hover:bg-[#F7F8FA] dark:border-[#23283B] dark:bg-[#131620] dark:text-[#E5E7EB] dark:hover:bg-[#1B2030]"
              >
                <RotateCcw size={14} />
                Reset workspace
              </button>
            )}
            {processingBadge === 'cloud' ? (
              <div className="inline-flex items-center gap-1.5 rounded-lg border border-[#C7D2FE] bg-[#EEF2FF] px-3 py-1.5 text-[12px] font-medium text-[#3730A3] dark:border-[#312E81] dark:bg-[#1E1B4B]/50 dark:text-[#C7D2FE]">
                <Cloud size={13} />
                Cloud AI · Zero Storage
              </div>
            ) : (
              <div className="inline-flex items-center gap-1.5 rounded-lg border border-[#E5E7EB] bg-white px-3 py-1.5 text-[12px] font-medium text-[#15966A] dark:border-emerald-500/30 dark:bg-emerald-500/10 dark:text-emerald-300">
                <Lock size={13} />
                Processed locally in browser
              </div>
            )}
          </div>
        </div>
      </div>
    </>
  );
};
