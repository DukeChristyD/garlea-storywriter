import React from 'react';
import { AlertTriangle, RotateCcw, RefreshCw } from 'lucide-react';

interface ErrorBoundaryState {
  hasError: boolean;
  error: Error | null;
}

/**
 * Top-level React Error Boundary providing a graceful recovery screen
 * if an unexpected runtime error occurs in the studio.
 */
export class ErrorBoundary extends React.Component<
  { children: React.ReactNode },
  ErrorBoundaryState
> {
  constructor(props: { children: React.ReactNode }) {
    super(props);
    this.state = { hasError: false, error: null };
  }

  static getDerivedStateFromError(error: Error): ErrorBoundaryState {
    return { hasError: true, error };
  }

  componentDidCatch(error: Error, info: React.ErrorInfo): void {
    console.error('Garlea Studio runtime error:', error, info.componentStack);
  }

  private handleReload = () => {
    window.location.reload();
  };

  private handleRecover = () => {
    this.setState({ hasError: false, error: null });
  };

  render() {
    if (!this.state.hasError) {
      return this.props.children;
    }

    return (
      <div className="min-h-screen w-full flex items-center justify-center p-6 bg-[#f8f9fa] dark:bg-[#17181b] text-[#202124] dark:text-[#e8eaed]">
        <div className="max-w-md w-full rounded-3xl bg-white dark:bg-[#202124] border border-gray-200 dark:border-gray-800 shadow-2xl p-7 space-y-5 animate-scale-in">
          <div className="flex items-center gap-3.5">
            <div className="w-11 h-11 rounded-2xl bg-rose-500/15 text-rose-500 flex items-center justify-center flex-shrink-0">
              <AlertTriangle className="w-5 h-5" />
            </div>
            <div>
              <h1 className="text-base font-bold tracking-tight">Something went wrong</h1>
              <p className="text-xs text-[#5f6368] dark:text-[#9aa0a6]">
                Garlea Studio hit an unexpected error. Your local drafts remain saved.
              </p>
            </div>
          </div>

          {this.state.error && (
            <pre className="p-3 rounded-xl bg-black/5 dark:bg-black/30 border border-gray-200/70 dark:border-gray-800 text-[11px] font-mono text-rose-600 dark:text-rose-400 overflow-x-auto max-h-36">
              {this.state.error.message}
            </pre>
          )}

          <div className="flex items-center gap-2.5 pt-1">
            <button
              type="button"
              onClick={this.handleRecover}
              className="flex-1 inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl text-xs font-semibold border border-gray-200 dark:border-gray-700 hover:bg-black/5 dark:hover:bg-white/5 transition-colors"
            >
              <RotateCcw className="w-3.5 h-3.5" />
              Try Recover
            </button>
            <button
              type="button"
              onClick={this.handleReload}
              className="flex-1 inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl text-xs font-semibold bg-amber-500 hover:bg-amber-600 text-white shadow-sm transition-colors"
            >
              <RefreshCw className="w-3.5 h-3.5" />
              Reload Studio
            </button>
          </div>
        </div>
      </div>
    );
  }
}
