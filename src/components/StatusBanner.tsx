import React from 'react';
import { AlertCircle, AlertTriangle, CheckCircle2, Info } from 'lucide-react';

export interface StatusState {
  type: 'info' | 'success' | 'warning' | 'error';
  message: string;
}

interface StatusBannerProps {
  status: StatusState | null;
  progress?: number | null;
}

export const StatusBanner: React.FC<StatusBannerProps> = ({
  status,
  progress,
}) => {
  if (!status && (progress === null || progress === undefined)) return null;

  const styles =
    status?.type === 'error'
      ? 'border-rose-200 bg-rose-50 text-rose-800 dark:border-rose-900/60 dark:bg-rose-950/40 dark:text-rose-200'
      : status?.type === 'warning'
        ? 'border-amber-200 bg-amber-50 text-amber-900 dark:border-amber-900/60 dark:bg-amber-950/40 dark:text-amber-200'
        : status?.type === 'success'
          ? 'border-emerald-200 bg-emerald-50 text-[#116E4F] dark:border-emerald-900/60 dark:bg-emerald-950/40 dark:text-emerald-200'
          : 'border-indigo-200 bg-indigo-50 text-indigo-900 dark:border-indigo-900/60 dark:bg-indigo-950/40 dark:text-indigo-200';

  const Icon =
    status?.type === 'error'
      ? AlertCircle
      : status?.type === 'warning'
        ? AlertTriangle
        : status?.type === 'success'
          ? CheckCircle2
          : Info;

  return (
    <div className="bf-slide-up-fade mt-4 space-y-2.5">
      {progress !== null && progress !== undefined && (
        <div
          role="progressbar"
          aria-valuenow={Math.round(progress)}
          aria-valuemin={0}
          aria-valuemax={100}
          className="h-1.5 w-full overflow-hidden rounded-full bg-[#E5E7EB] dark:bg-[#253045]"
        >
          <div
            className="h-full rounded-full bg-[#5146E5] transition-[width] duration-200 ease-out dark:bg-[#6366F1]"
            style={{ width: `${Math.max(4, Math.min(100, progress))}%` }}
          />
        </div>
      )}
      {status && (
        <div
          role="status"
          aria-live="polite"
          className={`bf-slide-up-fade flex items-center gap-2.5 rounded-lg border px-3.5 py-2.5 text-[13px] font-medium transition-colors duration-200 ${styles}`}
        >
          <Icon size={16} className="shrink-0" />
          <span>{status.message}</span>
        </div>
      )}
    </div>
  );
};
