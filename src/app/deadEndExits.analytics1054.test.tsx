import { render, screen } from '@testing-library/react';
import { fromPartial } from '@total-typescript/shoehorn';
import { SessionContext, type SessionContextValue } from 'next-auth/react';
import type { ReactNode } from 'react';
import { describe, expect, it, vi } from 'vitest';

vi.mock('next/navigation', async () => {
  const { navigationMockFactory } = await import('@/test/mocks/navigation');
  return navigationMockFactory();
});

vi.mock('next/image', () => ({
  default: ({ src, alt }: { src: string | { src: string }; alt: string }) => (
    // eslint-disable-next-line @next/next/no-img-element
    <img src={typeof src === 'string' ? src : src.src} alt={alt} />
  ),
}));

import { DefaultErrorFallback } from '@/components/ErrorBoundary';
import { getAnalyticsClickPayloadFromElement } from '@/lib/analytics';

import FavoritesPageUI from './favorites/ui';
import MaintenancePage from './maintenance/page';
import MentorPoolUI from './mentor-pool/ui';
import NotFoundPage from './not-found';

// X-Tracker #1054: dead-end exits are tracked via data-analytics-* only.

function withSession(ui: ReactNode) {
  const session = fromPartial<SessionContextValue>({
    data: null,
    status: 'unauthenticated',
    update: async () => null,
  });
  return (
    <SessionContext.Provider value={session}>{ui}</SessionContext.Provider>
  );
}

function payload(name: string | RegExp, role: 'button' | 'link' = 'button') {
  return getAnalyticsClickPayloadFromElement(screen.getByRole(role, { name }));
}

describe('dead-end exit analytics (#1054)', () => {
  it('tags both 404 links with their destination', () => {
    render(<NotFoundPage />);

    expect(payload(/返回首頁/, 'link')).toEqual(
      expect.objectContaining({
        buttonId: 'not_found_home',
        location: 'not_found',
        feature: 'navigation',
        destination: '/',
      })
    );
    expect(payload(/探索導師/, 'link')).toEqual(
      expect.objectContaining({
        buttonId: 'not_found_mentor_pool',
        location: 'not_found',
        feature: 'navigation',
        destination: '/mentor-pool',
      })
    );
  });

  it('tags the three error fallback actions', () => {
    render(<DefaultErrorFallback onRetry={vi.fn()} />);

    expect(payload(/重試區塊/)).toEqual(
      expect.objectContaining({
        buttonId: 'error_boundary_retry',
        location: 'error_boundary',
        feature: 'navigation',
      })
    );
    expect(payload(/重新整理頁面/)).toEqual(
      expect.objectContaining({
        buttonId: 'error_boundary_reload',
        location: 'error_boundary',
        feature: 'navigation',
      })
    );
    expect(payload(/返回首頁/, 'link')).toEqual(
      expect.objectContaining({
        buttonId: 'error_boundary_home',
        location: 'error_boundary',
        feature: 'navigation',
        destination: '/',
      })
    );
  });

  it('tags the maintenance reload button', () => {
    render(<MaintenancePage />);

    expect(payload(/重新整理/)).toEqual(
      expect.objectContaining({
        buttonId: 'maintenance_reload',
        location: 'maintenance',
        feature: 'navigation',
      })
    );
  });

  it('tags the mentor pool load retry button', () => {
    render(
      withSession(
        <MentorPoolUI
          mentors={[]}
          mentorCount={0}
          isLoading={false}
          isReplacing={false}
          listStatus="error"
          selectedFilters={{}}
          filterOptions={{}}
          onFilterChange={vi.fn()}
          onRemoveFilter={vi.fn()}
          onClearAll={vi.fn()}
          onScrollToBottom={vi.fn(async () => {})}
          onRetry={vi.fn()}
        />
      )
    );

    expect(payload('重新嘗試')).toEqual(
      expect.objectContaining({
        buttonId: 'mentor_pool_load_retry',
        location: 'mentor_pool_error',
        feature: 'mentor_pool',
      })
    );
  });

  it('tags the favorites load retry button', () => {
    render(
      withSession(
        <FavoritesPageUI
          mentors={[]}
          mentorCount={0}
          listStatus="error"
          onRetry={vi.fn()}
        />
      )
    );

    expect(payload('重新載入')).toEqual(
      expect.objectContaining({
        buttonId: 'favorites_load_retry',
        location: 'favorites_error',
        feature: 'favorites',
      })
    );
  });
});
