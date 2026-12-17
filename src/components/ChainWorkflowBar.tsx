import React from 'react';
import { ArrowRight, Workflow } from 'lucide-react';
import { ToolIcon } from './ToolIcon';
import { ToolId } from '../types/tools';
import { openChainedTool } from '../utils/toolChain';

export interface ChainAction {
  targetToolId: ToolId;
  label: string;
  description?: string;
}

interface ChainWorkflowBarProps {
  sourceLabel: string;
  buildFiles: () => File[] | Promise<File[]>;
  actions: ChainAction[];
  className?: string;
}

export const ChainWorkflowBar: React.FC<ChainWorkflowBarProps> = ({
  sourceLabel,
  buildFiles,
  actions,
  className = '',
}) => {
  const [busyTarget, setBusyTarget] = React.useState<ToolId | null>(null);

  if (!actions.length) return null;

  const handleChain = async (targetToolId: ToolId) => {
    if (busyTarget) return;
    setBusyTarget(targetToolId);
    try {
      const files = await buildFiles();
      if (files.length) {
        openChainedTool(targetToolId, files, sourceLabel);
      }
    } finally {
      setBusyTarget(null);
    }
  };

  return (
    <div
      className={`mt-4 rounded-xl border border-[#E5E7EB] bg-[#F7F8FA] p-3.5 dark:border-[#23283B] dark:bg-[#0F131E] ${className}`}
    >
      <div className="mb-2.5 flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2 text-[12.5px] font-semibold text-[#172033] dark:text-white">
          <Workflow size={14} className="text-[#5146E5] dark:text-[#818CF8]" />
          <span>Continue workflow in another tool</span>
        </div>
        <span className="text-[11.5px] text-[#667085] dark:text-[#A1AAC0]">
          Instant in-memory handoff · Zero re-upload
        </span>
      </div>

      <div className="flex flex-wrap gap-2">
        {actions.map((action) => {
          const isLoading = busyTarget === action.targetToolId;
          return (
            <button
              key={action.targetToolId}
              type="button"
              disabled={Boolean(busyTarget)}
              onClick={() => handleChain(action.targetToolId)}
              title={action.description}
              className="group inline-flex items-center gap-2 rounded-lg border border-[#E5E7EB] bg-white px-3 py-1.5 text-[12.5px] font-medium text-[#172033] transition hover:border-[#5146E5] hover:bg-[#EEF2FF]/60 hover:text-[#5146E5] disabled:opacity-50 dark:border-[#23283B] dark:bg-[#131620] dark:text-[#E5E7EB] dark:hover:border-[#6366F1]/75 dark:hover:bg-[#181C2B] dark:hover:text-[#A5B4FC]"
            >
              <ToolIcon toolId={action.targetToolId} size={14} />
              <span>{isLoading ? 'Preparing...' : action.label}</span>
              <ArrowRight
                size={13}
                className="transition-transform group-hover:translate-x-0.5"
              />
            </button>
          );
        })}
      </div>
    </div>
  );
};
