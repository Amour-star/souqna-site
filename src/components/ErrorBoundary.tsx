import {Component, type ErrorInfo, type ReactNode} from 'react';
import i18n from '@/lib/i18n';
import {
  isChunkLoadError,
  reportRuntimeError,
  type ErrorBoundaryScope,
} from '@/lib/errorReporting';
import './error-boundary.css';

export interface ErrorFallbackProps {
  error: Error;
  scope: ErrorBoundaryScope;
  resetErrorBoundary: () => void;
}

export interface ErrorBoundaryProps {
  children: ReactNode;
  /** Identifies which boundary caught the crash for reporting and layout sizing. */
  scope?: ErrorBoundaryScope;
  /** Changing any value in this list automatically clears a caught error (e.g. route pathname). */
  resetKeys?: readonly unknown[];
  /** Optional custom fallback UI renderer. */
  fallback?: (props: ErrorFallbackProps) => ReactNode;
  /** Optional hook called after an error is caught and reported. */
  onError?: (error: Error, errorInfo: ErrorInfo) => void;
  /** Optional hook called when the boundary resets. */
  onReset?: () => void;
}

interface ErrorBoundaryState {
  error: Error | null;
}

const areResetKeysChanged = (
  prev?: readonly unknown[],
  next?: readonly unknown[],
): boolean => {
  if (!prev && !next) return false;
  if (!prev || !next || prev.length !== next.length) return true;
  for (let i = 0; i < prev.length; i += 1) {
    if (!Object.is(prev[i], next[i])) return true;
  }
  return false;
};

/**
 * Reads a translation safely via the shared `i18n` instance so the error
 * fallback still renders even if React context providers above it failed.
 */
const safeTranslate = (key: string, defaultValue: string): string => {
  try {
    const value = i18n.t(key);
    return value && value !== key ? value : defaultValue;
  } catch {
    return defaultValue;
  }
};

/** Default localized fallback UI displayed when a component throws while rendering. */
export const ErrorFallback = ({
  error,
  scope,
  resetErrorBoundary,
}: ErrorFallbackProps) => {
  const chunkError = isChunkLoadError(error);
  const title = safeTranslate('errorBoundary.title', 'Something went wrong');
  const body = chunkError
    ? safeTranslate(
        'errorBoundary.chunkBody',
        'A newer version of this page is available, or the connection dropped while loading it. Reload to continue.',
      )
    : safeTranslate(
        'errorBoundary.body',
        'We ran into an unexpected problem displaying this section. You can try again or return to the homepage.',
      );
  const tryAgainLabel = safeTranslate('errorBoundary.tryAgain', 'Try again');
  const reloadLabel = safeTranslate('errorBoundary.reload', 'Reload page');
  const goHomeLabel = safeTranslate('common.goHome', 'Go to the homepage');
  const detailsLabel = safeTranslate('errorBoundary.details', 'Technical details');

  const handleReload = () => {
    window.location.reload();
  };

  return (
    <div
      className={`error-boundary${scope === 'app' ? ' error-boundary--app' : ''}`}
      role="alert"
      aria-live="assertive">
      <div className="error-boundary__card">
        <span className="error-boundary__icon" aria-hidden="true">
          !
        </span>
        <h1 className="error-boundary__title">{title}</h1>
        <p className="error-boundary__body">{body}</p>

        <div className="error-boundary__actions">
          {chunkError ? (
            <button
              type="button"
              className="btn btn--primary"
              onClick={handleReload}>
              {reloadLabel}
            </button>
          ) : (
            <button
              type="button"
              className="btn btn--primary"
              onClick={resetErrorBoundary}>
              {tryAgainLabel}
            </button>
          )}

          <a className="btn btn--secondary" href="/">
            {goHomeLabel}
          </a>

          {!chunkError ? (
            <button
              type="button"
              className="btn btn--ghost"
              onClick={handleReload}>
              {reloadLabel}
            </button>
          ) : null}
        </div>

        {import.meta.env.DEV && error.message ? (
          <details className="error-boundary__details">
            <summary>{detailsLabel}</summary>
            <pre className="error-boundary__stack">
              {error.name}: {error.message}
            </pre>
          </details>
        ) : null}
      </div>
    </div>
  );
};

/**
 * React Error Boundary that catches render, lifecycle, and lazy-loading errors
 * in its subtree, reports them via `reportRuntimeError`, and displays a
 * recovery fallback UI.
 */
export class ErrorBoundary extends Component<ErrorBoundaryProps, ErrorBoundaryState> {
  state: ErrorBoundaryState = {error: null};

  static getDerivedStateFromError(error: Error): ErrorBoundaryState {
    return {error};
  }

  componentDidCatch(error: Error, errorInfo: ErrorInfo): void {
    reportRuntimeError(error, errorInfo, this.props.scope ?? 'route');
    this.props.onError?.(error, errorInfo);
  }

  componentDidUpdate(prevProps: ErrorBoundaryProps): void {
    if (this.state.error && areResetKeysChanged(prevProps.resetKeys, this.props.resetKeys)) {
      this.resetErrorBoundary();
    }
  }

  resetErrorBoundary = (): void => {
    this.props.onReset?.();
    this.setState({error: null});
  };

  render(): ReactNode {
    const {error} = this.state;
    const {children, fallback, scope = 'route'} = this.props;

    if (error) {
      if (fallback) {
        return fallback({
          error,
          scope,
          resetErrorBoundary: this.resetErrorBoundary,
        });
      }
      return (
        <ErrorFallback
          error={error}
          scope={scope}
          resetErrorBoundary={this.resetErrorBoundary}
        />
      );
    }

    return children;
  }
}
