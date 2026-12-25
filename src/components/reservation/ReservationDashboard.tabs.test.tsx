import { act, render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeEach, describe, expect, it, vi } from 'vitest';

import {
  type ReservationTabSlice,
  type UseReservationDashboardReturn,
} from '@/hooks/user/reservation/useReservationData';
import { trackEvent } from '@/lib/analytics';
import type { ReservationTabParam } from '@/lib/reservation/reservationRoutes';

import { ReservationDashboard } from './ReservationDashboard';

// ReservationDashboard.test.tsx stubs the tabs. This file keeps the real Radix
// tabs, because the duplicate came from Radix reporting one click twice
// (mousedown, then focus) while the URL-driven value had not caught up yet.

vi.mock('@/lib/analytics', () => ({ trackEvent: vi.fn() }));

const mockReplace = vi.fn();
vi.mock('next/navigation', () => ({
  useSearchParams: () => new URLSearchParams(),
  useRouter: () => ({ replace: mockReplace }),
  usePathname: () => '/reservation/mentee',
}));

vi.mock('@/components/reservation/ReservationList', () => ({
  ReservationList: ({ variant }: { variant: string }) => <p>list {variant}</p>,
}));

const loadHistory = vi.fn().mockResolvedValue(undefined);

function makeSlice(
  overrides: Partial<ReservationTabSlice> = {}
): ReservationTabSlice {
  return {
    items: [],
    badgeCount: 0,
    showBadge: false,
    isInitialLoading: false,
    isFetching: false,
    isLoadingMore: false,
    isLoaded: true,
    hasMore: false,
    loadMore: vi.fn().mockResolvedValue(undefined),
    loadError: false,
    loadMoreError: false,
    retry: vi.fn(),
    ...overrides,
  };
}

function dashboardAt(
  activeTab: ReservationTabParam
): UseReservationDashboardReturn {
  return {
    activeTab,
    myUserId: '9001',
    tabs: {
      pending: makeSlice(),
      upcoming: makeSlice(),
      history: makeSlice({ isLoaded: false }),
    },
    loadHistory,
  } as unknown as UseReservationDashboardReturn;
}

function renderAt(activeTab: ReservationTabParam) {
  const view = render(
    <ReservationDashboard
      userRole="mentee"
      initialDashboard={dashboardAt(activeTab)}
    />
  );
  return {
    /** The URL (and so `activeTab`) catches up with the last navigation. */
    urlBecomes: (next: ReservationTabParam) =>
      view.rerender(
        <ReservationDashboard
          userRole="mentee"
          initialDashboard={dashboardAt(next)}
        />
      ),
  };
}

const tab = (name: RegExp) => screen.getByRole('tab', { name });

describe('ReservationDashboard tab switch reports once (X-Tracker #1062)', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('sends one event and one navigation for one mouse click', async () => {
    const user = userEvent.setup();
    renderAt('pending');

    await user.click(tab(/即將到來/));

    expect(trackEvent).toHaveBeenCalledTimes(1);
    expect(trackEvent).toHaveBeenCalledWith({
      name: 'reservation_tab_changed',
      feature: 'reservation',
      metadata: { role: 'mentee', tab: 'upcoming' },
    });
    expect(mockReplace).toHaveBeenCalledTimes(1);
  });

  it('loads history once for one click on the history tab', async () => {
    const user = userEvent.setup();
    renderAt('pending');

    await user.click(tab(/歷史紀錄/));

    expect(loadHistory).toHaveBeenCalledTimes(1);
    expect(trackEvent).toHaveBeenCalledTimes(1);
  });

  it('sends one event for one arrow key press', async () => {
    const user = userEvent.setup();
    renderAt('pending');
    act(() => tab(/等待回覆/).focus());

    await user.keyboard('{ArrowRight}');

    await vi.waitFor(() => expect(trackEvent).toHaveBeenCalledTimes(1));
    expect(mockReplace).toHaveBeenCalledTimes(1);
  });

  it('ignores a repeated click on the same tab while the URL is catching up', async () => {
    const user = userEvent.setup();
    renderAt('pending');

    await user.dblClick(tab(/即將到來/));

    expect(trackEvent).toHaveBeenCalledTimes(1);
  });

  it('follows the URL again after the switch, including browser back', async () => {
    const user = userEvent.setup();
    const { urlBecomes } = renderAt('pending');

    await user.click(tab(/即將到來/));
    expect(tab(/即將到來/)).toHaveAttribute('aria-selected', 'true');

    urlBecomes('upcoming');
    urlBecomes('pending');
    expect(tab(/等待回覆/)).toHaveAttribute('aria-selected', 'true');

    await user.click(tab(/即將到來/));
    expect(trackEvent).toHaveBeenCalledTimes(2);
  });
});
