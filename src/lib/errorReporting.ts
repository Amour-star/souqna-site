import type {ErrorInfo} from 'react';

export type ErrorBoundaryScope = 'app' | 'route' | 'section';

export interface RuntimeErrorReport {
  error: Error;
  componentStack?: string;
  scope: ErrorBoundaryScope;
  url: string;
  timestamp: string;
  isChunkError: boolean;
}

export type ErrorReporter = (report: RuntimeErrorReport) => void;

let customReporter: ErrorReporter | null = null;

/**
 * Registers an optional runtime error reporter (for example an error tracking
 * SDK or a test spy). Pass `null` to restore default console-only reporting.
 */
export const setErrorReporter = (reporter: ErrorReporter | null): void => {
  customReporter = reporter;
};

/**
 * Detects failed lazy route / dynamic ES module chunk loads (commonly seen when
 * a new deploy replaces hashed bundle filenames while a tab is still open).
 */
export const isChunkLoadError = (error: unknown): boolean => {
  if (!(error instanceof Error)) return false;
  const text = `${error.name} ${error.message}`.toLowerCase();
  return (
    text.includes('chunkloaderror') ||
    text.includes('loading chunk') ||
    text.includes('failed to fetch dynamically imported module') ||
    text.includes('importing a module script failed') ||
    text.includes('error loading dynamically imported module')
  );
};

/**
 * Reports a caught React rendering error with route and component stack context.
 * Never throws so reporting failures cannot break the fallback UI.
 */
export const reportRuntimeError = (
  error: Error,
  errorInfo?: ErrorInfo,
  scope: ErrorBoundaryScope = 'route',
): RuntimeErrorReport => {
  const report: RuntimeErrorReport = {
    error,
    componentStack: errorInfo?.componentStack ?? undefined,
    scope,
    url: typeof window !== 'undefined' ? window.location.href : '',
    timestamp: new Date().toISOString(),
    isChunkError: isChunkLoadError(error),
  };

  try {
    if (customReporter) {
      customReporter(report);
    } else {
      console.error(`[ErrorBoundary:${scope}]`, error, errorInfo?.componentStack ?? '');
    }
  } catch {
    // Reporting must never crash the error fallback itself.
  }

  return report;
};
