import React from 'react';
import { AlertTriangle, Home, RotateCcw } from 'lucide-react';

interface ErrorBoundaryProps {
  resetKey?: string;
  onResetHome?: () => void;
  children: React.ReactNode;
}

interface ErrorBoundaryState {
  hasError: boolean;
  message: string;
}

export class ErrorBoundary extends React.Component<
  ErrorBoundaryProps,
  ErrorBoundaryState
> {
  state: ErrorBoundaryState = { hasError: false, message: '' };

  static getDerivedStateFromError(error: Error): ErrorBoundaryState {
    return {
      hasError: true,
      message: error?.message || 'An unexpected error occurred in this workspace.',
    };
  }

  componentDidUpdate(prevProps: ErrorBoundaryProps) {
    if (prevProps.resetKey !== this.props.resetKey && this.state.hasError) {
      this.setState({ hasError: false, message: '' });
    }
  }

  render() {
    if (this.state.hasError) {
      return (
        <div className="rounded-xl border border-rose-200 bg-white p-8 text-center dark:border-rose-900/50 dark:bg-[#111827]">
          <div className="mx-auto grid h-11 w-11 place-items-center rounded-full bg-rose-50 text-rose-600 dark:bg-rose-950/40 dark:text-rose-300">
            <AlertTriangle size={22} />
          </div>
          <h2 className="font-heading mt-4 text-[18px] font-semibold text-[#172033] dark:text-white">
            Something went wrong while loading this tool
          </h2>
          <p className="mx-auto mt-1.5 max-w-md text-[13px] text-[#667085] dark:text-[#9CA3AF]">
            {this.state.message}
          </p>
          <div className="mt-5 flex flex-wrap justify-center gap-2.5">
            <button
              type="button"
              onClick={() => this.setState({ hasError: false, message: '' })}
              className="inline-flex items-center gap-1.5 rounded-lg bg-[#5146E5] px-4 py-2 text-[13px] font-medium text-white transition hover:bg-[#4338CA]"
            >
              <RotateCcw size={14} /> Retry tool
            </button>
            {this.props.onResetHome && (
              <button
                type="button"
                onClick={this.props.onResetHome}
                className="inline-flex items-center gap-1.5 rounded-lg border border-[#E5E7EB] bg-white px-4 py-2 text-[13px] font-medium text-[#172033] transition hover:bg-[#F7F8FA] dark:border-[#253045] dark:bg-[#0B1120] dark:text-[#E5E7EB] dark:hover:bg-[#1A2234]"
              >
                <Home size={14} /> Back to workspace
              </button>
            )}
          </div>
        </div>
      );
    }

    return this.props.children;
  }
}
