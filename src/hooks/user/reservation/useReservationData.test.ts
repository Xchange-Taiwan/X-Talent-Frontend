import { act, renderHook, waitFor } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';

const mockGetSearchParam = vi.fn<(key: string) => string | null>(() => null);

vi.mock('next/navigation', () => ({
  useSearchParams: () => ({
    get: (key: string) => mockGetSearchParam(key),
    toString: () => '',
  }),
}));

vi.mock('next-auth/react', async () => {
  const { nextAuthMockFactory } = await import('@/test/mocks/nextAuth');
  return nextAuthMockFactory();
});

vi.mock('@/services/reservations', async () => {
  const actual = await vi.importActual<
    typeof import('@/services/reservations')
  >('@/services/reservations');
  return {
    ...actual,
    fetchReservations: vi.fn(),
  };
});

vi.mock('@/lib/monitoring', () => ({ captureFlowFailure: vi.fn() }));
vi.mock('@/lib/analytics', () => ({ trackEvent: vi.fn() }));

import { captureFlowFailure } from '@/lib/monitoring';
import { reservationReadModel } from '@/lib/reservation/reservationReadModel';
import {
  fetchReservations,
  type ReservationState,
} from '@/services/reservations';
import { mockSession, mockUseSession } from '@/test/mocks/nextAuth';

import { useReservationDashboard } from './useReservationData';

const mockFetch = vi.mocked(fetchReservations);
const mockCaptureFlowFailure = vi.mocked(captureFlowFailure);

const makeReservation = (id: string) => ({
  id,
  name: 'Test User',
  roleLine: 'Engineer',
  date: 'Mon, Jan 01, 2024',
  time: '10:00 am – 11:00 am',
  messages: [],
  scheduleId: 1,
  dtstart: 1700000000,
  dtend: 1700003600,
  senderUserId: 'sender-1',
  participantUserId: 'participant-1',
  version: 0,
});

const stubFor = (state: ReservationState) =>
  Promise.resolve({
    items: [makeReservation(state)],
    next_cursor: null,
  });

const setQueryParams = (params: Record<string, string | undefined>) => {
  mockGetSearchParam.mockImplementation((key: string) => params[key] ?? null);
};

beforeEach(() => {
  vi.clearAllMocks();
  reservationReadModel.clear();
  mockGetSearchParam.mockReturnValue(null);
  mockUseSession.mockReturnValue({
    data: mockSession,
    status: 'authenticated',
  });
  mockFetch.mockImplementation(({ state }) => stubFor(state));
});

describe('useReservationDashboard (mentee)', () => {
  it('no session -> fetchReservations is NOT called, all tab initial loading flags are false', async () => {
    mockUseSession.mockReturnValue({ data: null, status: 'unauthenticated' });

    const { result } = await act(async () =>
      renderHook(() => useReservationDashboard({ role: 'mentee' }))
    );

    expect(mockFetch).not.toHaveBeenCalled();
    expect(result.current.activeTab).toBe('pending');
    expect(result.current.tabs.pending.isInitialLoading).toBe(false);
    expect(result.current.tabs.upcoming.isInitialLoading).toBe(false);
    expect(result.current.tabs.history.isInitialLoading).toBe(false);
    expect(result.current.tabs.pending.items).toEqual([]);
  });

  it('default mount (no ?tab=) resolves activeTab="pending" and fetches only UPCOMING + PENDING', async () => {
    const { result } = await act(async () =>
      renderHook(() => useReservationDashboard({ role: 'mentee' }))
    );

    expect(result.current.activeTab).toBe('pending');
    expect(mockFetch).toHaveBeenCalledTimes(2);
    expect(mockFetch).toHaveBeenCalledWith(
      expect.objectContaining({
        userId: mockSession.user.id,
        state: 'MENTEE_UPCOMING',
      })
    );
    expect(mockFetch).toHaveBeenCalledWith(
      expect.objectContaining({
        userId: mockSession.user.id,
        state: 'MENTEE_PENDING',
      })
    );
    expect(mockFetch).not.toHaveBeenCalledWith(
      expect.objectContaining({ state: 'MENTEE_HISTORY' })
    );

    expect(result.current.tabs.pending.isInitialLoading).toBe(false);
    expect(result.current.tabs.upcoming.isInitialLoading).toBe(false);
    expect(result.current.tabs.history.isLoaded).toBe(false);
    expect(result.current.tabs.history.showBadge).toBe(false);
    expect(result.current.myUserId).toBe(mockSession.user.id);
    expect(result.current.tabs.upcoming.items).toHaveLength(1);
    expect(result.current.tabs.pending.items).toHaveLength(1);
    expect(result.current.tabs.history.items).toEqual([]);
  });

  it('subscribes historyKey on Render 1 when entering with ?tab=history (eliminates Render-1 empty-state flash, #939)', async () => {
    setQueryParams({ tab: 'history' });
    let resolveHistory!: (v: {
      items: ReturnType<typeof makeReservation>[];
      next_cursor: string | null;
    }) => void;
    mockFetch.mockImplementation(({ state }) => {
      if (state === 'MENTEE_HISTORY') {
        return new Promise((resolve) => {
          resolveHistory = resolve;
        });
      }
      return stubFor(state);
    });

    const { result } = renderHook(() =>
      useReservationDashboard({ role: 'mentee' })
    );

    // Render 1 synchronous check: activeTab is 'history' and isInitialLoading is IMMEDIATELY true
    expect(result.current.activeTab).toBe('history');
    expect(result.current.tabs.history.isInitialLoading).toBe(true);
    expect(result.current.tabs.history.isLoaded).toBe(false);

    await waitFor(() => {
      expect(mockFetch).toHaveBeenCalledWith(
        expect.objectContaining({
          userId: mockSession.user.id,
          state: 'MENTEE_HISTORY',
        })
      );
    });

    await act(async () => {
      resolveHistory({
        items: [makeReservation('hist-1')],
        next_cursor: null,
      });
    });

    expect(result.current.tabs.history.isInitialLoading).toBe(false);
    expect(result.current.tabs.history.isLoaded).toBe(true);
    expect(result.current.tabs.history.showBadge).toBe(true);
    expect(result.current.tabs.history.badgeCount).toBe(1);
    expect(result.current.tabs.history.items).toHaveLength(1);
  });

  it.each([
    { reservationId: '101' },
    { reservation_id: '101' },
    { feedbackReservationId: '101' },
    { feedback: 'queue' },
  ])(
    'forces activeTab="history" and enables historyKey on Render 1 when deep-link/queue params %j are present (#939)',
    async (params) => {
      setQueryParams(params);
      const { result } = renderHook(() =>
        useReservationDashboard({ role: 'mentee' })
      );

      expect(result.current.activeTab).toBe('history');
      expect(result.current.tabs.history.isInitialLoading).toBe(true);

      await waitFor(() => {
        expect(mockFetch).toHaveBeenCalledWith(
          expect.objectContaining({
            userId: mockSession.user.id,
            state: 'MENTEE_HISTORY',
          })
        );
      });
    }
  );

  it.each([{ reservationId: '101' }, { feedback: 'queue' }])(
    'keeps activeTab="pending" and does NOT subscribe historyKey when NEXT_PUBLIC_ENABLE_FEEDBACK=false for %j (#913 / #939)',
    async (params) => {
      vi.stubEnv('NEXT_PUBLIC_ENABLE_FEEDBACK', 'false');
      try {
        setQueryParams(params);
        const { result } = await act(async () =>
          renderHook(() => useReservationDashboard({ role: 'mentee' }))
        );

        expect(result.current.activeTab).toBe('pending');
        expect(result.current.tabs.history.isInitialLoading).toBe(false);
        expect(mockFetch).not.toHaveBeenCalledWith(
          expect.objectContaining({ state: 'MENTEE_HISTORY' })
        );
      } finally {
        vi.unstubAllEnvs();
      }
    }
  );

  it('loadHistory fetches MENTEE_HISTORY exactly once across multiple calls', async () => {
    const { result } = renderHook(() =>
      useReservationDashboard({ role: 'mentee' })
    );
    await waitFor(() =>
      expect(result.current.tabs.pending.isInitialLoading).toBe(false)
    );
    mockFetch.mockClear();

    await act(async () => {
      await result.current.loadHistory();
    });
    await act(async () => {
      await result.current.loadHistory();
    });

    expect(mockFetch).toHaveBeenCalledTimes(1);
    expect(mockFetch).toHaveBeenCalledWith(
      expect.objectContaining({
        userId: mockSession.user.id,
        state: 'MENTEE_HISTORY',
      })
    );
    expect(result.current.tabs.history.isLoaded).toBe(true);
    expect(result.current.tabs.history.items).toHaveLength(1);
  });

  it('allows subsequent loadHistory retries after fetch failure (including when already on ?tab=history)', async () => {
    setQueryParams({ tab: 'history' });
    mockFetch.mockImplementation(({ state }) => {
      if (state === 'MENTEE_HISTORY') {
        return Promise.reject(new Error('Fetch failed'));
      }
      return stubFor(state);
    });

    const { result } = renderHook(() =>
      useReservationDashboard({ role: 'mentee' })
    );

    await waitFor(() => {
      expect(result.current.tabs.history.isFetching).toBe(false);
      expect(result.current.tabs.history.isInitialLoading).toBe(false);
      expect(result.current.tabs.history.isLoaded).toBe(false);
    });

    mockFetch.mockResolvedValueOnce({
      items: [makeReservation('MENTEE_HISTORY')],
      next_cursor: null,
    });

    await act(async () => {
      await result.current.loadHistory();
    });

    await waitFor(() => {
      expect(result.current.tabs.history.isLoaded).toBe(true);
      expect(result.current.tabs.history.items).toHaveLength(1);
    });
  });

  it('retains settled badge counts across transient loading states and resets when role changes (#860 / #939)', async () => {
    const { result, rerender } = renderHook(
      ({ role }: { role: 'mentee' | 'mentor' }) =>
        useReservationDashboard({ role }),
      { initialProps: { role: 'mentee' as 'mentee' | 'mentor' } }
    );

    await waitFor(() =>
      expect(result.current.tabs.pending.isInitialLoading).toBe(false)
    );
    expect(result.current.tabs.pending.badgeCount).toBe(1);
    expect(result.current.tabs.upcoming.badgeCount).toBe(1);

    let resolveHistory!: (v: {
      items: ReturnType<typeof makeReservation>[];
      next_cursor: string | null;
    }) => void;
    mockFetch.mockImplementation(({ state }) => {
      if (state === 'MENTEE_HISTORY') {
        return new Promise((resolve) => {
          resolveHistory = resolve;
        });
      }
      return Promise.resolve({ items: [], next_cursor: null });
    });

    await act(async () => {
      reservationReadModel.invalidate({
        userId: String(mockSession.user.id),
        state: 'MENTEE_PENDING',
      });
      void result.current.loadHistory();
    });

    expect(result.current.tabs.history.isFetching).toBe(true);
    expect(result.current.tabs.pending.badgeCount).toBe(1);

    await act(async () => {
      resolveHistory({ items: [makeReservation('h1')], next_cursor: null });
    });

    expect(result.current.tabs.history.showBadge).toBe(true);
    expect(result.current.tabs.history.badgeCount).toBe(1);

    await act(async () => {
      rerender({ role: 'mentor' });
    });
    expect(result.current.tabs.history.showBadge).toBe(false);
  });

  it('resets retained badge counts and history visibility when signed-in user account changes with same role (#939)', async () => {
    setQueryParams({ tab: 'history' });
    const { result, rerender } = renderHook(() =>
      useReservationDashboard({ role: 'mentee' })
    );

    await waitFor(() =>
      expect(result.current.tabs.history.isLoaded).toBe(true)
    );
    expect(result.current.tabs.history.showBadge).toBe(true);
    expect(result.current.tabs.history.badgeCount).toBe(1);

    // Switch to another user account on pending tab before history is fetched for the new user
    setQueryParams({});
    mockUseSession.mockReturnValue({
      data: {
        ...mockSession,
        user: { ...mockSession.user, id: 'user-other-999' },
      },
      status: 'authenticated',
    });

    await act(async () => {
      rerender();
    });

    expect(result.current.myUserId).toBe('user-other-999');
    expect(result.current.tabs.history.showBadge).toBe(false);
    expect(result.current.tabs.history.badgeCount).toBe(0);
  });

  it('reservationReadModel.evictItem removes operated item and updates destination slice (#783)', async () => {
    const { result } = renderHook(() =>
      useReservationDashboard({ role: 'mentee' })
    );
    await waitFor(() =>
      expect(result.current.tabs.pending.isInitialLoading).toBe(false)
    );
    mockFetch.mockClear();

    expect(result.current.tabs.pending.items).toHaveLength(1);

    await act(async () => {
      reservationReadModel.evictItem(
        { userId: String(mockSession.user.id), state: 'MENTEE_PENDING' },
        'MENTEE_PENDING'
      );
    });

    expect(mockFetch).not.toHaveBeenCalled();
    expect(result.current.tabs.pending.items).toHaveLength(0);

    await act(async () => {
      reservationReadModel.set(
        { userId: String(mockSession.user.id), state: 'MENTEE_UPCOMING' },
        { items: [makeReservation('MENTEE_PENDING')], next_cursor: null }
      );
    });

    expect(result.current.tabs.upcoming.items.map((it) => it.id)).toEqual([
      'MENTEE_PENDING',
    ]);
  });

  it('isLoadingMore is tracked per tab without blocking sibling tabs', async () => {
    mockFetch.mockReset();
    mockFetch.mockImplementation(({ state }) =>
      Promise.resolve({
        items: [makeReservation(state)],
        next_cursor: 'cursor-1700000000',
      })
    );

    const { result } = renderHook(() =>
      useReservationDashboard({ role: 'mentee' })
    );
    await waitFor(() =>
      expect(result.current.tabs.pending.isInitialLoading).toBe(false)
    );

    let resolveUpcoming!: (v: {
      items: ReturnType<typeof makeReservation>[];
      next_cursor: string | null;
    }) => void;
    let resolvePending!: (v: {
      items: ReturnType<typeof makeReservation>[];
      next_cursor: string | null;
    }) => void;
    mockFetch.mockImplementation(({ state }) => {
      if (state === 'MENTEE_UPCOMING') {
        return new Promise((resolve) => {
          resolveUpcoming = resolve;
        });
      }
      if (state === 'MENTEE_PENDING') {
        return new Promise((resolve) => {
          resolvePending = resolve;
        });
      }
      return Promise.resolve({ items: [], next_cursor: null });
    });

    await act(async () => {
      void result.current.tabs.upcoming.loadMore();
    });
    expect(result.current.tabs.upcoming.isLoadingMore).toBe(true);
    expect(result.current.tabs.pending.isLoadingMore).toBe(false);

    await act(async () => {
      void result.current.tabs.pending.loadMore();
    });
    expect(result.current.tabs.upcoming.isLoadingMore).toBe(true);
    expect(result.current.tabs.pending.isLoadingMore).toBe(true);

    await act(async () => {
      resolveUpcoming({
        items: [makeReservation('upcoming-extra')],
        next_cursor: null,
      });
    });
    expect(result.current.tabs.upcoming.isLoadingMore).toBe(false);
    expect(result.current.tabs.pending.isLoadingMore).toBe(true);

    await act(async () => {
      resolvePending({
        items: [makeReservation('pending-extra')],
        next_cursor: null,
      });
    });
    expect(result.current.tabs.pending.isLoadingMore).toBe(false);
  });

  it('does not capture flow failure on AbortError and captures flow failure on regular Error', async () => {
    const abortError = new Error('The operation was aborted.');
    abortError.name = 'AbortError';
    mockFetch.mockRejectedValue(abortError);

    const { unmount } = renderHook(() =>
      useReservationDashboard({ role: 'mentee' })
    );
    await waitFor(() => expect(mockFetch).toHaveBeenCalled());
    expect(mockCaptureFlowFailure).not.toHaveBeenCalled();
    unmount();

    mockFetch.mockRejectedValue(new Error('Network failure'));
    renderHook(() => useReservationDashboard({ role: 'mentee' }));
    await waitFor(() =>
      expect(mockCaptureFlowFailure).toHaveBeenCalledWith(
        expect.objectContaining({
          flow: 'reservation_initial_fetch',
          message: 'Network failure',
        })
      )
    );
  });

  it('delegates cursor pagination and next_cursor === null guard directly to reservationReadModel.loadNextPage (#939)', async () => {
    const loadNextPageSpy = vi.spyOn(reservationReadModel, 'loadNextPage');
    mockFetch.mockReset();
    mockFetch.mockImplementation(({ state }) => {
      if (state === 'MENTEE_UPCOMING') {
        return Promise.resolve({
          items: [makeReservation('upcoming-1')],
          next_cursor: 'cursor-12345',
        });
      }
      return Promise.resolve({ items: [], next_cursor: null });
    });

    const { result } = renderHook(() =>
      useReservationDashboard({ role: 'mentee' })
    );
    await waitFor(() =>
      expect(result.current.tabs.upcoming.isInitialLoading).toBe(false)
    );
    expect(result.current.tabs.upcoming.hasMore).toBe(true);
    expect(result.current.tabs.pending.hasMore).toBe(false);

    mockFetch.mockResolvedValueOnce({
      items: [makeReservation('upcoming-2')],
      next_cursor: null,
    });

    await act(async () => {
      await result.current.tabs.upcoming.loadMore();
    });

    expect(mockFetch).toHaveBeenLastCalledWith(
      expect.objectContaining({
        userId: mockSession.user.id,
        state: 'MENTEE_UPCOMING',
        cursor: 'cursor-12345',
      })
    );
    expect(result.current.tabs.upcoming.hasMore).toBe(false);

    mockFetch.mockClear();
    loadNextPageSpy.mockClear();
    await act(async () => {
      await result.current.tabs.upcoming.loadMore();
    });
    expect(loadNextPageSpy).toHaveBeenCalledTimes(1);
    expect(mockFetch).not.toHaveBeenCalled();
    loadNextPageSpy.mockRestore();
  });

  it('first request per state carries no cursor, and each tab loadMore sends only its own state cursor (#1016)', async () => {
    mockFetch.mockReset();
    mockFetch.mockImplementation(({ state, cursor }) => {
      if (cursor === undefined) {
        return Promise.resolve({
          items: [makeReservation(`${state}-p1`)],
          next_cursor:
            state === 'MENTEE_UPCOMING' ? 'cur-upcoming' : 'cur-pending',
        });
      }
      return Promise.resolve({
        items: [makeReservation(`${state}-p2`)],
        next_cursor: null,
      });
    });

    const { result } = renderHook(() =>
      useReservationDashboard({ role: 'mentee' })
    );
    await waitFor(() =>
      expect(result.current.tabs.pending.isInitialLoading).toBe(false)
    );

    // Initial per-state requests: no cursor / no legacy next_dtend.
    expect(mockFetch).toHaveBeenCalledTimes(2);
    for (const [arg] of mockFetch.mock.calls) {
      expect(arg.cursor).toBeUndefined();
      expect(arg).not.toHaveProperty('nextDtend');
    }

    await act(async () => {
      await result.current.tabs.pending.loadMore();
    });
    expect(mockFetch).toHaveBeenLastCalledWith(
      expect.objectContaining({
        state: 'MENTEE_PENDING',
        cursor: 'cur-pending',
      })
    );
    expect(result.current.tabs.pending.hasMore).toBe(false);
    // Sibling tab keeps its own cursor untouched.
    expect(result.current.tabs.upcoming.hasMore).toBe(true);

    await act(async () => {
      await result.current.tabs.upcoming.loadMore();
    });
    expect(mockFetch).toHaveBeenLastCalledWith(
      expect.objectContaining({
        state: 'MENTEE_UPCOMING',
        cursor: 'cur-upcoming',
      })
    );
    expect(result.current.tabs.upcoming.hasMore).toBe(false);

    // Never mixed: no MENTEE_PENDING call carried the upcoming cursor, or vice versa.
    for (const [arg] of mockFetch.mock.calls) {
      if (arg.state === 'MENTEE_PENDING') {
        expect(arg.cursor).not.toBe('cur-upcoming');
      }
      if (arg.state === 'MENTEE_UPCOMING') {
        expect(arg.cursor).not.toBe('cur-pending');
      }
    }
  });

  it('switching to the history tab starts it with no cursor, never reusing another tab cursor (#1016)', async () => {
    mockFetch.mockReset();
    mockFetch.mockImplementation(({ state, cursor }) =>
      Promise.resolve({
        items: [makeReservation(`${state}-${cursor ?? 'first'}`)],
        next_cursor: cursor ? null : `cur-${state}`,
      })
    );

    const { result } = renderHook(() =>
      useReservationDashboard({ role: 'mentee' })
    );
    await waitFor(() =>
      expect(result.current.tabs.pending.isInitialLoading).toBe(false)
    );

    await act(async () => {
      void result.current.loadHistory();
    });
    await waitFor(() =>
      expect(result.current.tabs.history.isLoaded).toBe(true)
    );

    const historyCalls = mockFetch.mock.calls.filter(
      ([arg]) => arg.state === 'MENTEE_HISTORY'
    );
    expect(historyCalls).toHaveLength(1);
    expect(historyCalls[0][0].cursor).toBeUndefined();
  });

  it('keeps history in server order (newest first) across load-more pages and stops at next_cursor null (#1016)', async () => {
    setQueryParams({ tab: 'history' });
    const history = (id: string, dtend: number) => ({
      ...makeReservation(id),
      dtstart: dtend - 3600,
      dtend,
    });
    mockFetch.mockReset();
    mockFetch.mockImplementation(({ state, cursor }) => {
      if (state !== 'MENTEE_HISTORY') {
        return Promise.resolve({ items: [], next_cursor: null });
      }
      if (cursor === undefined) {
        return Promise.resolve({
          items: [history('h-new', 5000), history('h-mid', 4000)],
          next_cursor: 'history-page-2',
        });
      }
      return Promise.resolve({
        items: [history('h-old', 1000)],
        next_cursor: null,
      });
    });

    const { result } = renderHook(() =>
      useReservationDashboard({ role: 'mentee' })
    );
    await waitFor(() =>
      expect(result.current.tabs.history.isInitialLoading).toBe(false)
    );
    expect(result.current.tabs.history.items.map((it) => it.id)).toEqual([
      'h-new',
      'h-mid',
    ]);
    expect(result.current.tabs.history.hasMore).toBe(true);

    await act(async () => {
      await result.current.tabs.history.loadMore();
    });

    expect(mockFetch).toHaveBeenLastCalledWith(
      expect.objectContaining({
        state: 'MENTEE_HISTORY',
        cursor: 'history-page-2',
      })
    );
    // Newest first, never re-sorted ascending.
    expect(result.current.tabs.history.items.map((it) => it.id)).toEqual([
      'h-new',
      'h-mid',
      'h-old',
    ]);
    expect(result.current.tabs.history.hasMore).toBe(false);

    const callsBefore = mockFetch.mock.calls.length;
    await act(async () => {
      await result.current.tabs.history.loadMore();
    });
    expect(mockFetch.mock.calls.length).toBe(callsBefore);
  });
});

describe('useReservationDashboard (mentor)', () => {
  it('derives cancelled pending and upcoming reservations into history slice (#881)', async () => {
    mockFetch.mockImplementation(({ state }) => {
      if (state === 'MENTOR_PENDING') {
        return Promise.resolve({
          items: [
            {
              ...makeReservation('stale-pending'),
              cancelledBy: 'SYSTEM' as const,
            },
            makeReservation('active-pending'),
          ],
          next_cursor: null,
        });
      }
      if (state === 'MENTOR_UPCOMING') {
        return Promise.resolve({
          items: [
            {
              ...makeReservation('upcoming-later'),
              dtstart: 1700007200,
            },
            {
              ...makeReservation('stale-upcoming-cancelled'),
              dtstart: 1700001800,
              cancelledBy: 'MENTEE' as const,
            },
            {
              ...makeReservation('upcoming-sooner'),
              dtstart: 1700003600,
            },
          ],
          next_cursor: null,
        });
      }
      return Promise.resolve({ items: [], next_cursor: null });
    });

    const { result } = renderHook(() =>
      useReservationDashboard({ role: 'mentor' })
    );
    await waitFor(() =>
      expect(result.current.tabs.pending.isInitialLoading).toBe(false)
    );

    expect(result.current.tabs.pending.items.map((it) => it.id)).toEqual([
      'active-pending',
    ]);
    expect(result.current.tabs.upcoming.items.map((it) => it.id)).toEqual([
      'upcoming-sooner',
      'upcoming-later',
    ]);
    expect(result.current.tabs.history.items.map((it) => it.id)).toEqual([
      'stale-upcoming-cancelled',
      'stale-pending',
    ]);
  });

  it('aborts in-flight loadMore via reservationReadModel.loadNextPage when clear() runs on account switch (#899)', async () => {
    let capturedSignal: AbortSignal | undefined;
    mockFetch.mockImplementation(({ state, cursor, signal }) => {
      if (state === 'MENTEE_UPCOMING' && cursor === 'cursor-777') {
        capturedSignal = signal;
        return new Promise(() => {});
      }
      return Promise.resolve({
        items: [makeReservation('initial-upcoming')],
        next_cursor: state === 'MENTEE_UPCOMING' ? 'cursor-777' : null,
      });
    });

    const { result } = renderHook(() =>
      useReservationDashboard({ role: 'mentee' })
    );
    await waitFor(() =>
      expect(result.current.tabs.upcoming.isInitialLoading).toBe(false)
    );

    let loadMoreDone = false;
    act(() => {
      void result.current.tabs.upcoming.loadMore().then(() => {
        loadMoreDone = true;
      });
    });

    expect(capturedSignal).toBeDefined();
    expect(capturedSignal?.aborted).toBe(false);

    await act(async () => {
      reservationReadModel.clear();
      await Promise.resolve();
    });

    expect(capturedSignal?.aborted).toBe(true);
    expect(loadMoreDone).toBe(true);
    // An aborted page (account switch / clear) is not a failure (#1018).
    expect(result.current.tabs.upcoming.loadMoreError).toBe(false);
  });
});

describe('useReservationDashboard load errors (#1018)', () => {
  it('flags pending as loadError (not an empty list) when its first fetch fails, hides its badge, and retry() refetches', async () => {
    mockFetch.mockImplementation(({ state }) =>
      state === 'MENTEE_PENDING'
        ? Promise.reject(new Error('Request failed with status 500'))
        : stubFor(state)
    );

    const { result } = renderHook(() =>
      useReservationDashboard({ role: 'mentee' })
    );

    await waitFor(() => {
      expect(result.current.tabs.pending.loadError).toBe(true);
    });
    expect(result.current.tabs.pending.isInitialLoading).toBe(false);
    expect(result.current.tabs.pending.items).toHaveLength(0);
    expect(result.current.tabs.pending.showBadge).toBe(false);
    expect(result.current.tabs.upcoming.loadError).toBe(false);
    expect(result.current.tabs.upcoming.showBadge).toBe(true);

    mockFetch.mockImplementation(({ state }) => stubFor(state));
    act(() => {
      result.current.tabs.pending.retry();
    });

    await waitFor(() => {
      expect(result.current.tabs.pending.loadError).toBe(false);
      expect(result.current.tabs.pending.items).toHaveLength(1);
    });
    expect(result.current.tabs.pending.showBadge).toBe(true);
    expect(result.current.tabs.pending.badgeCount).toBe(1);
  });

  it('flags history as loadError when the mentor history fetch fails and retry() recovers it', async () => {
    setQueryParams({ tab: 'history' });
    mockFetch.mockImplementation(({ state }) =>
      state === 'MENTOR_HISTORY'
        ? Promise.reject(new Error('Request failed with status 500'))
        : stubFor(state)
    );

    const { result } = renderHook(() =>
      useReservationDashboard({ role: 'mentor' })
    );

    await waitFor(() => {
      expect(result.current.tabs.history.loadError).toBe(true);
    });
    expect(result.current.tabs.history.isInitialLoading).toBe(false);
    expect(result.current.tabs.history.isLoaded).toBe(false);
    expect(result.current.tabs.history.showBadge).toBe(false);

    mockFetch.mockImplementation(({ state }) => stubFor(state));
    act(() => {
      result.current.tabs.history.retry();
    });

    await waitFor(() => {
      expect(result.current.tabs.history.loadError).toBe(false);
      expect(result.current.tabs.history.isLoaded).toBe(true);
      expect(result.current.tabs.history.items).toHaveLength(1);
    });
  });

  it.each([
    ['mentor' as const, 'upcoming' as const, 'MENTOR_UPCOMING'],
    ['mentee' as const, 'upcoming' as const, 'MENTEE_UPCOMING'],
    ['mentor' as const, 'pending' as const, 'MENTOR_PENDING'],
    ['mentee' as const, 'history' as const, 'MENTEE_HISTORY'],
  ])(
    '%s %s tab: first-page failure sets loadError only on that tab and retry() recovers it',
    async (role, tab, failingState) => {
      if (tab === 'history') setQueryParams({ tab: 'history' });
      mockFetch.mockImplementation(({ state }) =>
        state === failingState
          ? Promise.reject(new Error('Request failed with status 500'))
          : stubFor(state)
      );

      const { result } = renderHook(() => useReservationDashboard({ role }));

      await waitFor(() => {
        expect(result.current.tabs[tab].loadError).toBe(true);
      });
      expect(result.current.tabs[tab].items).toHaveLength(0);
      expect(result.current.tabs[tab].showBadge).toBe(false);
      for (const other of ['pending', 'upcoming'] as const) {
        if (other !== tab) {
          expect(result.current.tabs[other].loadError).toBe(false);
        }
      }

      mockFetch.mockImplementation(({ state }) => stubFor(state));
      act(() => {
        result.current.tabs[tab].retry();
      });

      await waitFor(() => {
        expect(result.current.tabs[tab].loadError).toBe(false);
        expect(result.current.tabs[tab].items.length).toBeGreaterThan(0);
      });
      expect(result.current.tabs[tab].showBadge).toBe(true);
    }
  );

  it('keeps showing cached cards (no loadError, badge kept) when a refetch of already-loaded data fails', async () => {
    setQueryParams({ tab: 'history' });
    const { result } = renderHook(() =>
      useReservationDashboard({ role: 'mentee' })
    );
    await waitFor(() => {
      expect(result.current.tabs.pending.items).toHaveLength(1);
      expect(result.current.tabs.history.isLoaded).toBe(true);
    });
    const historyCount = result.current.tabs.history.items.length;

    mockFetch.mockRejectedValue(new Error('Request failed with status 500'));
    act(() => {
      result.current.tabs.pending.retry();
    });
    await waitFor(() => {
      expect(result.current.tabs.pending.isFetching).toBe(false);
    });

    expect(result.current.tabs.pending.loadError).toBe(false);
    expect(result.current.tabs.pending.items).toHaveLength(1);
    expect(result.current.tabs.pending.showBadge).toBe(true);
    expect(result.current.tabs.pending.badgeCount).toBe(1);
    expect(result.current.tabs.history.loadError).toBe(false);
    expect(result.current.tabs.history.showBadge).toBe(true);
    expect(result.current.tabs.history.items).toHaveLength(historyCount);
  });

  it('clears loadMoreError as soon as a retry starts and sets it again if the retry also fails', async () => {
    let rejectSecond: ((err: Error) => void) | undefined;
    let pageCalls = 0;
    mockFetch.mockImplementation(({ state, cursor }) => {
      if (state === 'MENTEE_UPCOMING' && !cursor) {
        return Promise.resolve({
          items: [makeReservation('upcoming-1')],
          next_cursor: 'cursor-2',
        });
      }
      if (state === 'MENTEE_UPCOMING' && cursor === 'cursor-2') {
        pageCalls += 1;
        if (pageCalls === 1) {
          return Promise.reject(new Error('Request failed with status 500'));
        }
        return new Promise((_, reject) => {
          rejectSecond = reject;
        });
      }
      return stubFor(state);
    });

    const { result } = renderHook(() =>
      useReservationDashboard({ role: 'mentee' })
    );
    await waitFor(() =>
      expect(result.current.tabs.upcoming.items).toHaveLength(1)
    );

    await act(async () => {
      await result.current.tabs.upcoming.loadMore();
    });
    expect(result.current.tabs.upcoming.loadMoreError).toBe(true);

    let retryDone: Promise<void> | undefined;
    act(() => {
      retryDone = result.current.tabs.upcoming.loadMore();
    });
    expect(result.current.tabs.upcoming.isLoadingMore).toBe(true);
    expect(result.current.tabs.upcoming.loadMoreError).toBe(false);

    await act(async () => {
      rejectSecond?.(new Error('Request failed with status 500'));
      await retryDone;
    });
    expect(result.current.tabs.upcoming.isLoadingMore).toBe(false);
    expect(result.current.tabs.upcoming.loadMoreError).toBe(true);
    expect(result.current.tabs.upcoming.items).toHaveLength(1);
  });

  it('drops a stale loadMoreError once the tab data is rewritten (e.g. accept/cancel refresh) or the role switches', async () => {
    mockFetch.mockImplementation(({ state, cursor }) => {
      if (state.endsWith('_UPCOMING') && !cursor) {
        return Promise.resolve({
          items: [makeReservation(`${state}-1`)],
          next_cursor: 'cursor-2',
        });
      }
      if (cursor === 'cursor-2') {
        return Promise.reject(new Error('Request failed with status 500'));
      }
      return stubFor(state);
    });

    const { result, rerender } = renderHook(
      ({ role }: { role: 'mentee' | 'mentor' }) =>
        useReservationDashboard({ role }),
      { initialProps: { role: 'mentee' as 'mentee' | 'mentor' } }
    );
    await waitFor(() =>
      expect(result.current.tabs.upcoming.items).toHaveLength(1)
    );

    await act(async () => {
      await result.current.tabs.upcoming.loadMore();
    });
    expect(result.current.tabs.upcoming.loadMoreError).toBe(true);

    act(() => {
      reservationReadModel.set(
        { userId: String(mockSession.user.id), state: 'MENTEE_UPCOMING' },
        {
          items: [makeReservation('MENTEE_UPCOMING-refreshed')],
          next_cursor: 'cursor-2',
        }
      );
    });
    await waitFor(() =>
      expect(result.current.tabs.upcoming.items[0]?.id).toBe(
        'MENTEE_UPCOMING-refreshed'
      )
    );
    expect(result.current.tabs.upcoming.hasMore).toBe(true);
    expect(result.current.tabs.upcoming.loadMoreError).toBe(false);

    await act(async () => {
      await result.current.tabs.upcoming.loadMore();
    });
    expect(result.current.tabs.upcoming.loadMoreError).toBe(true);

    rerender({ role: 'mentor' });
    await waitFor(() =>
      expect(result.current.tabs.upcoming.items[0]?.id).toBe(
        'MENTOR_UPCOMING-1'
      )
    );
    expect(result.current.tabs.upcoming.loadMoreError).toBe(false);
  });

  it('keeps loadError false when the backend genuinely returns no reservations', async () => {
    setQueryParams({ tab: 'history' });
    mockFetch.mockResolvedValue({ items: [], next_cursor: null });

    const { result } = renderHook(() =>
      useReservationDashboard({ role: 'mentee' })
    );

    await waitFor(() => {
      expect(result.current.tabs.history.isLoaded).toBe(true);
      expect(result.current.tabs.pending.isInitialLoading).toBe(false);
      expect(result.current.tabs.upcoming.isInitialLoading).toBe(false);
    });
    expect(result.current.tabs.pending.loadError).toBe(false);
    expect(result.current.tabs.upcoming.loadError).toBe(false);
    expect(result.current.tabs.history.loadError).toBe(false);
  });

  it('sets loadMoreError when a later page fails, keeps loaded cards, and clears it once a retry succeeds', async () => {
    mockFetch.mockImplementation(({ state, cursor }) => {
      if (state === 'MENTEE_UPCOMING' && !cursor) {
        return Promise.resolve({
          items: [makeReservation('upcoming-1')],
          next_cursor: 'cursor-2',
        });
      }
      if (state === 'MENTEE_UPCOMING' && cursor === 'cursor-2') {
        return Promise.reject(new Error('Request failed with status 500'));
      }
      return stubFor(state);
    });

    const { result } = renderHook(() =>
      useReservationDashboard({ role: 'mentee' })
    );
    await waitFor(() =>
      expect(result.current.tabs.upcoming.items).toHaveLength(1)
    );
    expect(result.current.tabs.upcoming.loadMoreError).toBe(false);

    await act(async () => {
      await result.current.tabs.upcoming.loadMore();
    });

    expect(result.current.tabs.upcoming.loadMoreError).toBe(true);
    expect(result.current.tabs.upcoming.items).toHaveLength(1);
    expect(result.current.tabs.upcoming.hasMore).toBe(true);
    expect(result.current.tabs.upcoming.loadError).toBe(false);

    mockFetch.mockImplementation(({ state, cursor }) => {
      if (state === 'MENTEE_UPCOMING' && cursor === 'cursor-2') {
        return Promise.resolve({
          items: [makeReservation('upcoming-2')],
          next_cursor: null,
        });
      }
      return stubFor(state);
    });

    await act(async () => {
      await result.current.tabs.upcoming.loadMore();
    });

    expect(result.current.tabs.upcoming.loadMoreError).toBe(false);
    expect(result.current.tabs.upcoming.items).toHaveLength(2);
  });
});
