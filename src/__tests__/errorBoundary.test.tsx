// @vitest-environment jsdom
import {act} from 'react';
import {createRoot, type Root} from 'react-dom/client';
import {afterEach, beforeAll, beforeEach, describe, expect, it, vi} from 'vitest';
import {changeLanguage, initI18n} from '@/lib/i18n';
import {ErrorBoundary} from '@/components/ErrorBoundary';
import {
  isChunkLoadError,
  setErrorReporter,
  type RuntimeErrorReport,
} from '@/lib/errorReporting';

(globalThis as {IS_REACT_ACT_ENVIRONMENT?: boolean}).IS_REACT_ACT_ENVIRONMENT = true;

let container: HTMLDivElement;
let root: Root;
let consoleErrorSpy: ReturnType<typeof vi.spyOn>;

const BrokenComponent = ({
  shouldThrow,
  message = 'Boom during render',
}: {
  shouldThrow: boolean;
  message?: string;
}) => {
  if (shouldThrow) {
    throw new Error(message);
  }
  return <div data-testid="healthy">Recovered content</div>;
};

beforeAll(async () => {
  await initI18n();
});

beforeEach(async () => {
  await changeLanguage('en');
  container = document.createElement('div');
  document.body.appendChild(container);
  root = createRoot(container);
  // React logs caught errors to console.error even when an ErrorBoundary handles them.
  consoleErrorSpy = vi.spyOn(console, 'error').mockImplementation(() => {});
});

afterEach(() => {
  act(() => {
    root.unmount();
  });
  container.remove();
  setErrorReporter(null);
  consoleErrorSpy.mockRestore();
});

describe('ErrorBoundary', () => {
  it('renders children normally when no error is thrown', () => {
    act(() => {
      root.render(
        <ErrorBoundary scope="route">
          <BrokenComponent shouldThrow={false} />
        </ErrorBoundary>,
      );
    });

    expect(container.textContent).toContain('Recovered content');
    expect(container.querySelector('[role="alert"]')).toBeNull();
  });

  it('catches render errors, reports them with scope & componentStack, and displays localized fallback UI', () => {
    const reports: RuntimeErrorReport[] = [];
    setErrorReporter(report => reports.push(report));
    const onError = vi.fn();

    act(() => {
      root.render(
        <ErrorBoundary scope="route" onError={onError}>
          <BrokenComponent shouldThrow message="Listing card crashed" />
        </ErrorBoundary>,
      );
    });

    const alert = container.querySelector('[role="alert"]');
    expect(alert).not.toBeNull();
    expect(alert?.textContent).toContain('Something went wrong');
    expect(alert?.textContent).toContain('Try again');
    expect(alert?.textContent).toContain('Go to the homepage');

    expect(onError).toHaveBeenCalledTimes(1);
    expect(reports).toHaveLength(1);
    expect(reports[0].scope).toBe('route');
    expect(reports[0].error.message).toBe('Listing card crashed');
    expect(reports[0].componentStack).toContain('BrokenComponent');
    expect(reports[0].isChunkError).toBe(false);
  });

  it('recovers when the user clicks Try again and the error condition is cleared', () => {
    let shouldThrow = true;
    const ToggleBroken = () => <BrokenComponent shouldThrow={shouldThrow} />;
    const onReset = vi.fn();

    act(() => {
      root.render(
        <ErrorBoundary scope="route" onReset={onReset}>
          <ToggleBroken />
        </ErrorBoundary>,
      );
    });

    expect(container.querySelector('[role="alert"]')).not.toBeNull();

    shouldThrow = false;
    const retryButton = Array.from(container.querySelectorAll('button')).find(btn =>
      btn.textContent?.includes('Try again'),
    );
    expect(retryButton).toBeDefined();

    act(() => {
      retryButton!.click();
    });

    expect(onReset).toHaveBeenCalledTimes(1);
    expect(container.querySelector('[role="alert"]')).toBeNull();
    expect(container.textContent).toContain('Recovered content');
  });

  it('automatically resets when resetKeys change (e.g. route navigation)', () => {
    act(() => {
      root.render(
        <ErrorBoundary scope="route" resetKeys={['/listing/broken']}>
          <BrokenComponent shouldThrow />
        </ErrorBoundary>,
      );
    });

    expect(container.querySelector('[role="alert"]')).not.toBeNull();

    act(() => {
      root.render(
        <ErrorBoundary scope="route" resetKeys={['/search']}>
          <BrokenComponent shouldThrow={false} />
        </ErrorBoundary>,
      );
    });

    expect(container.querySelector('[role="alert"]')).toBeNull();
    expect(container.textContent).toContain('Recovered content');
  });

  it('detects dynamic import chunk-load errors and shows chunk recovery copy', () => {
    const reports: RuntimeErrorReport[] = [];
    setErrorReporter(report => reports.push(report));

    const chunkMessage = 'Failed to fetch dynamically imported module: /assets/HomePage.js';
    expect(isChunkLoadError(new Error(chunkMessage))).toBe(true);

    act(() => {
      root.render(
        <ErrorBoundary scope="app">
          <BrokenComponent shouldThrow message={chunkMessage} />
        </ErrorBoundary>,
      );
    });

    const alert = container.querySelector('.error-boundary--app');
    expect(alert).not.toBeNull();
    expect(alert?.textContent).toContain('A newer version of this page is available');
    expect(alert?.textContent).toContain('Reload page');
    expect(reports[0]?.isChunkError).toBe(true);
  });

  it('renders Arabic fallback UI when active language is Arabic', async () => {
    await changeLanguage('ar');

    act(() => {
      root.render(
        <ErrorBoundary scope="route">
          <BrokenComponent shouldThrow />
        </ErrorBoundary>,
      );
    });

    expect(container.textContent).toContain('حدث خطأ غير متوقع');
    expect(container.textContent).toContain('حاول مرة أخرى');
  });
});
