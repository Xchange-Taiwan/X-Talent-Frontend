import { render, screen } from '@testing-library/react';
import React from 'react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { CHUNK_RELOAD_STORAGE_KEY } from '@/lib/chunkErrorRecovery';
import { captureError } from '@/lib/monitoring';

import ErrorBoundary, { DefaultErrorFallback } from './ErrorBoundary';

vi.mock('@/lib/monitoring', () => ({
  buildBaseEvent: vi.fn((name: string, error: unknown) => ({
    name,
    timestamp: '2026-11-17T00:00:00.000Z',
    environment: 'test',
    route: '/mentor-pool',
    message: error instanceof Error ? error.message : String(error),
  })),
  captureError: vi.fn(),
}));

function BrokenChild(): React.ReactElement {
  throw new Error('Render crash in child');
}

describe('ErrorBoundary', () => {
  let consoleErrorSpy: ReturnType<typeof vi.spyOn>;

  beforeEach(() => {
    vi.clearAllMocks();
    consoleErrorSpy = vi.spyOn(console, 'error').mockImplementation(() => {});
  });

  afterEach(() => {
    consoleErrorSpy.mockRestore();
  });

  it('renders children normally when no error occurs', () => {
    render(
      <ErrorBoundary>
        <div>healthy-content</div>
      </ErrorBoundary>
    );
    expect(screen.getByText('healthy-content')).toBeInTheDocument();
  });

  it('renders Traditional Chinese recovery UI by default instead of a blank screen when fallback is omitted', () => {
    render(
      <ErrorBoundary componentName="RootAppShell">
        <BrokenChild />
      </ErrorBoundary>
    );

    expect(captureError).toHaveBeenCalledTimes(1);
    expect(screen.getByText('畫面載入發生異常')).toBeInTheDocument();
    expect(
      screen.getByRole('button', { name: '重新整理頁面' })
    ).toBeInTheDocument();
    expect(screen.getByRole('link', { name: '返回首頁' })).toHaveAttribute(
      'href',
      '/'
    );
  });

  // #1010: recovery actions use the shared Button (primary + outline), one
  // no-offset focus ring, 16px radius; no hand-written brand-500 buttons.
  describe('DefaultErrorFallback actions (#1010)', () => {
    const primary = ['bg-action-primary', 'text-text-white', 'rounded-2xl'];
    const outline = ['border', 'bg-background-white', 'rounded-2xl'];
    const noOldStyles = [
      'bg-brand-500',
      'rounded-lg',
      'hover:bg-light',
      'focus-visible:ring-offset-2',
    ];

    it('with onRetry: 重試區塊 is primary, 重新整理頁面 and 返回首頁 are outline', () => {
      render(<DefaultErrorFallback onRetry={vi.fn()} />);
      const retry = screen.getByRole('button', { name: '重試區塊' });
      const reload = screen.getByRole('button', { name: '重新整理頁面' });
      const home = screen.getByRole('link', { name: '返回首頁' });

      expect(retry).toHaveClass(...primary);
      expect(reload).toHaveClass(...outline);
      expect(home).toHaveClass(...outline);
      for (const el of [retry, reload, home]) {
        expect(el).toHaveClass('focus-visible:ring-offset-0');
        for (const cls of noOldStyles) expect(el).not.toHaveClass(cls);
      }
    });

    it('without onRetry: 重新整理頁面 becomes the primary action', () => {
      render(<DefaultErrorFallback />);
      const reload = screen.getByRole('button', { name: '重新整理頁面' });
      expect(reload).toHaveClass(...primary);
      expect(reload).not.toHaveClass('bg-brand-500');
      expect(
        screen.queryByRole('button', { name: '重試區塊' })
      ).not.toBeInTheDocument();
    });
  });

  it('respects explicit null fallback for silent widget-level boundaries', () => {
    const { container } = render(
      <ErrorBoundary fallback={null}>
        <BrokenChild />
      </ErrorBoundary>
    );
    expect(container).toBeEmptyDOMElement();
  });

  it('auto-reloads once on ChunkLoadError without reporting to Sentry, then falls back to Sentry + UI within cooldown (#952)', () => {
    window.sessionStorage.clear();
    const reloadSpy = vi.fn();
    const originalLocation = window.location;
    Object.defineProperty(window, 'location', {
      configurable: true,
      value: {
        ...originalLocation,
        pathname: '/mentor-pool',
        reload: reloadSpy,
      },
    });

    function ChunkBrokenChild(): React.ReactElement {
      throw new Error('Loading CSS chunk 6066 failed.');
    }

    try {
      const { unmount } = render(
        <ErrorBoundary>
          <ChunkBrokenChild />
        </ErrorBoundary>
      );

      expect(reloadSpy).toHaveBeenCalledTimes(1);
      expect(captureError).not.toHaveBeenCalled();
      expect(window.sessionStorage.getItem(CHUNK_RELOAD_STORAGE_KEY)).toContain(
        '/mentor-pool'
      );
      unmount();

      render(
        <ErrorBoundary>
          <ChunkBrokenChild />
        </ErrorBoundary>
      );

      expect(reloadSpy).toHaveBeenCalledTimes(1);
      expect(captureError).toHaveBeenCalledTimes(1);
      expect(screen.getByText('畫面載入發生異常')).toBeInTheDocument();
    } finally {
      Object.defineProperty(window, 'location', {
        configurable: true,
        value: originalLocation,
      });
    }
  });
});
