import { fromPartial } from '@total-typescript/shoehorn';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import type { AsyncReadResult } from '@/lib/asyncReadManager';
import type { Reservation } from '@/types/reservation';

import {
  type FetchReservationsResult,
  MENTOR_SCHEDULE_RESERVATIONS_TTL_MS,
  type ReservationPageFetcher,
  type ReservationReadKey,
  reservationReadModel,
} from './reservationReadModel';

const upcoming: ReservationReadKey = {
  userId: 'user-1',
  state: 'MENTEE_UPCOMING',
};
const pending: ReservationReadKey = {
  userId: 'user-1',
  state: 'MENTEE_PENDING',
};
const upcomingOtherUser: ReservationReadKey = {
  userId: 'user-2',
  state: 'MENTEE_UPCOMING',
};

function makeReservation(
  id: string,
  overrides: Partial<Reservation> = {}
): Reservation {
  return fromPartial<Reservation>({
    id,
    name: `User ${id}`,
    date: '2026-07-15',
    time: '14:00 - 14:30',
    messages: [],
    scheduleId: 1,
    dtstart: 1784124000,
    dtend: 1784125800,
    ...overrides,
  });
}

function page(
  nextCursor: string | null,
  ids: string[] = []
): FetchReservationsResult {
  return {
    items: ids.map((id) => makeReservation(id)),
    next_cursor: nextCursor,
  };
}

describe('ReservationReadModel', () => {
  afterEach(() => {
    reservationReadModel.clear();
    vi.useRealTimers();
  });

  it('does not expose shallow leak methods (hasSubscribers / getMatchingKeys) on its public interface', () => {
    expect('hasSubscribers' in reservationReadModel).toBe(false);
    expect('getMatchingKeys' in reservationReadModel).toBe(false);
  });

  it('get() returns undefined before any read or write', () => {
    expect(reservationReadModel.get(upcoming)).toBeUndefined();
  });

  it('subscribe() fetches through the model and caches at (userId, state)', async () => {
    const fetcher = vi.fn().mockResolvedValue(page('cur-42'));
    const updates: AsyncReadResult<FetchReservationsResult>[] = [];

    const unsubscribe = reservationReadModel.subscribe(
      upcoming,
      fetcher,
      (res) => updates.push(res)
    );

    expect(updates[0]).toEqual({ data: null, isLoading: true, error: null });

    await vi.waitFor(() => expect(updates).toHaveLength(2));

    expect(updates[1]).toEqual({
      data: page('cur-42'),
      isLoading: false,
      error: null,
    });
    expect(reservationReadModel.get(upcoming)).toEqual(page('cur-42'));
    expect(fetcher).toHaveBeenCalledOnce();

    unsubscribe();
  });

  it('isolates states and users into distinct cache slots', () => {
    reservationReadModel.set(upcoming, page('cur-1'));

    expect(reservationReadModel.get(upcoming)).toEqual(page('cur-1'));
    expect(reservationReadModel.get(pending)).toBeUndefined();
    expect(reservationReadModel.get(upcomingOtherUser)).toBeUndefined();
  });

  it('isolates month-scoped keys from the unscoped slot and from other months', () => {
    const julyScoped: ReservationReadKey = {
      userId: 'mentor-1',
      state: 'MENTOR_UPCOMING',
      endOfMonthUnix: 1785542400,
    };
    const augustScoped: ReservationReadKey = {
      userId: 'mentor-1',
      state: 'MENTOR_UPCOMING',
      endOfMonthUnix: 1788220800,
    };
    const unscoped: ReservationReadKey = {
      userId: 'mentor-1',
      state: 'MENTOR_UPCOMING',
    };

    reservationReadModel.set(julyScoped, page('cur-7'));
    reservationReadModel.set(unscoped, page('cur-99'));

    expect(reservationReadModel.get(julyScoped)).toEqual(page('cur-7'));
    expect(reservationReadModel.get(unscoped)).toEqual(page('cur-99'));
    expect(reservationReadModel.get(augustScoped)).toBeUndefined();
  });

  it('clear() resets every cached entry', () => {
    reservationReadModel.set(upcoming, page('cur-1'));
    reservationReadModel.set(pending, page('cur-2'));

    reservationReadModel.clear();

    expect(reservationReadModel.get(upcoming)).toBeUndefined();
    expect(reservationReadModel.get(pending)).toBeUndefined();
  });

  describe('patchItem', () => {
    it('patches matching reservation in place across unscoped and month-scoped slices without dropping Pages 2..N or next_cursor', () => {
      const unscopedHistory: ReservationReadKey = {
        userId: 'user-1',
        state: 'MENTEE_HISTORY',
      };
      const monthHistory: ReservationReadKey = {
        userId: 'user-1',
        state: 'MENTEE_HISTORY',
        endOfMonthUnix: 1785542400,
      };
      const untouchedPending: ReservationReadKey = {
        userId: 'user-1',
        state: 'MENTEE_PENDING',
      };

      // Simulate 2 loaded pages (12 items total) with a non-null next_cursor
      const page1Ids = Array.from({ length: 10 }, (_, i) => `p1-${i + 1}`);
      const page2Ids = ['p2-11', 'p2-target-12'];
      reservationReadModel.set(unscopedHistory, {
        items: [...page1Ids, ...page2Ids].map((id) =>
          makeReservation(id, {
            feedback: {
              meetingHappened: true,
              rating: {
                rating: 7,
                content: 'old',
                createdAt: 1000,
                updatedAt: 1000,
                authorName: 'A',
                isPublic: true,
              },
              nextStep: null,
            },
          })
        ),
        next_cursor: 'cur-1700000500',
      });
      reservationReadModel.set(
        monthHistory,
        {
          items: [makeReservation('p2-target-12')],
          next_cursor: null,
        },
        MENTOR_SCHEDULE_RESERVATIONS_TTL_MS
      );
      reservationReadModel.set(untouchedPending, page(null, ['pending-1']));

      reservationReadModel.patchItem(
        unscopedHistory,
        'p2-target-12',
        (item) => ({
          ...item,
          feedback: {
            meetingHappened: true,
            rating: {
              rating: 10,
              content: 'updated on page 2',
              createdAt: 1000,
              updatedAt: 2000,
              authorName: 'A',
              isPublic: true,
            },
            nextStep: null,
          },
        })
      );

      const updatedUnscoped = reservationReadModel.get(unscopedHistory);
      expect(updatedUnscoped?.items).toHaveLength(12);
      expect(updatedUnscoped?.next_cursor).toBe('cur-1700000500');
      expect(updatedUnscoped?.items[11]?.feedback?.rating?.content).toBe(
        'updated on page 2'
      );
      expect(updatedUnscoped?.items[0]?.id).toBe('p1-1');

      const updatedMonth = reservationReadModel.get(monthHistory);
      expect(updatedMonth?.items[0]?.feedback?.rating?.content).toBe(
        'updated on page 2'
      );
      expect(reservationReadModel.get(untouchedPending)?.items[0]?.id).toBe(
        'pending-1'
      );
    });
  });

  describe('loadNextPage', () => {
    it('appends the next cursor page, deduplicates concurrent calls, and updates next_cursor', async () => {
      const historyKey: ReservationReadKey = {
        userId: 'user-1',
        state: 'MENTEE_HISTORY',
      };
      reservationReadModel.set(historyKey, page('cur-500', ['res-1', 'res-2']));

      let resolvePage!: (res: FetchReservationsResult) => void;
      const fetchPage = vi.fn(
        () =>
          new Promise<FetchReservationsResult>((resolve) => {
            resolvePage = resolve;
          })
      );

      const p1 = reservationReadModel.loadNextPage(historyKey, fetchPage);
      const p2 = reservationReadModel.loadNextPage(historyKey, fetchPage);

      expect(fetchPage).toHaveBeenCalledTimes(1);
      expect(fetchPage).toHaveBeenCalledWith(
        'cur-500',
        expect.any(AbortSignal)
      );

      resolvePage(page(null, ['res-2', 'res-3']));
      const [r1, r2] = await Promise.all([p1, p2]);

      expect(r1?.items.map((it) => it.id)).toEqual(['res-1', 'res-2', 'res-3']);
      expect(r1?.next_cursor).toBeNull();
      expect(r2).toEqual(r1);
      expect(
        reservationReadModel.get(historyKey)?.items.map((it) => it.id)
      ).toEqual(['res-1', 'res-2', 'res-3']);
    });

    it('returns null without fetching when uncached or next_cursor is null', async () => {
      const fetchPage = vi.fn();
      expect(
        await reservationReadModel.loadNextPage(upcoming, fetchPage)
      ).toBeNull();

      reservationReadModel.set(upcoming, page(null, ['res-1']));
      expect(
        await reservationReadModel.loadNextPage(upcoming, fetchPage)
      ).toBeNull();
      expect(fetchPage).not.toHaveBeenCalled();
    });

    it('passes the opaque cursor verbatim and keeps cursors isolated per (user, state) key (#1016)', async () => {
      const pending: ReservationReadKey = {
        userId: 'user-1',
        state: 'MENTEE_PENDING',
      };
      const history: ReservationReadKey = {
        userId: 'user-1',
        state: 'MENTEE_HISTORY',
      };
      reservationReadModel.set(pending, page('Pending==/+cursor', ['p-1']));
      reservationReadModel.set(history, page('History==/+cursor', ['h-2']));

      const pendingFetch = vi.fn(async () => page(null, ['p-2']));
      const historyFetch = vi.fn(async () => page('History-next', ['h-1']));

      await reservationReadModel.loadNextPage(pending, pendingFetch);
      expect(pendingFetch).toHaveBeenCalledWith(
        'Pending==/+cursor',
        expect.any(AbortSignal)
      );
      expect(reservationReadModel.get(pending)?.next_cursor).toBeNull();
      // Sibling state's cursor is untouched by the other key's paging.
      expect(reservationReadModel.get(history)?.next_cursor).toBe(
        'History==/+cursor'
      );

      await reservationReadModel.loadNextPage(history, historyFetch);
      expect(historyFetch).toHaveBeenCalledWith(
        'History==/+cursor',
        expect.any(AbortSignal)
      );
      expect(reservationReadModel.get(history)?.next_cursor).toBe(
        'History-next'
      );
      // History stays in the order the server returned (newest first) with
      // the appended older page after it.
      expect(
        reservationReadModel.get(history)?.items.map((it) => it.id)
      ).toEqual(['h-2', 'h-1']);
    });

    it('does not request another page once the last page set next_cursor to null', async () => {
      reservationReadModel.set(upcoming, page('cur-a', ['res-1']));
      const fetchPage = vi
        .fn<ReservationPageFetcher>()
        .mockResolvedValueOnce(page(null, ['res-2']));

      await reservationReadModel.loadNextPage(upcoming, fetchPage);
      await reservationReadModel.loadNextPage(upcoming, fetchPage);
      await reservationReadModel.loadNextPage(upcoming, fetchPage);

      expect(fetchPage).toHaveBeenCalledTimes(1);
    });

    it('aborts in-flight loadNextPage on clear() and never writes stale items into cache', async () => {
      reservationReadModel.set(upcoming, page('cur-888', ['res-1']));

      let capturedSignal: AbortSignal | undefined;
      let resolvePage!: (res: FetchReservationsResult) => void;
      const fetchPage = vi.fn((_cursor: string, signal: AbortSignal) => {
        capturedSignal = signal;
        return new Promise<FetchReservationsResult>((resolve) => {
          resolvePage = resolve;
        });
      });

      const pendingPage = reservationReadModel.loadNextPage(
        upcoming,
        fetchPage
      );
      expect(capturedSignal?.aborted).toBe(false);

      reservationReadModel.clear();
      expect(capturedSignal?.aborted).toBe(true);

      // Resolves immediately to null on abort without waiting for the
      // underlying transport promise to settle.
      const outcome = await pendingPage;
      expect(outcome).toBeNull();

      // Even if the underlying transport ignores signal and resolves late,
      // cleared cache must remain empty.
      resolvePage(page(null, ['leaked-after-clear']));
      await Promise.resolve();
      expect(reservationReadModel.get(upcoming)).toBeUndefined();
    });

    it('refreshOrJoin aborts an in-flight loadNextPage for the same slice so a stale page is never appended', async () => {
      reservationReadModel.set(upcoming, page('cur-888', ['res-1']));

      let capturedSignal: AbortSignal | undefined;
      let resolvePage!: (res: FetchReservationsResult) => void;
      const pendingPage = reservationReadModel.loadNextPage(
        upcoming,
        (_cursor: string, signal: AbortSignal) => {
          capturedSignal = signal;
          return new Promise<FetchReservationsResult>((resolve) => {
            resolvePage = resolve;
          });
        }
      );
      expect(capturedSignal?.aborted).toBe(false);

      await reservationReadModel.refreshOrJoin(upcoming, async () =>
        page(null, ['res-1', 'res-2'])
      );
      expect(capturedSignal?.aborted).toBe(true);
      await expect(pendingPage).resolves.toBeNull();

      resolvePage(page(null, ['stale-page-item']));
      await Promise.resolve();
      expect(
        reservationReadModel.get(upcoming)?.items.map((r) => r.id)
      ).toEqual(['res-1', 'res-2']);
    });

    it('absorbs late post-abort rejections and propagates non-aborted errors', async () => {
      reservationReadModel.set(upcoming, page('cur-888', ['res-1']));

      let rejectAborted!: (err: Error) => void;
      const abortedPage = reservationReadModel.loadNextPage(
        upcoming,
        () =>
          new Promise<FetchReservationsResult>((_resolve, reject) => {
            rejectAborted = reject;
          })
      );

      reservationReadModel.clear();
      await expect(abortedPage).resolves.toBeNull();

      const abortErr = new Error('The operation was aborted.');
      abortErr.name = 'AbortError';
      rejectAborted(abortErr);
      await Promise.resolve();

      reservationReadModel.set(upcoming, page('cur-999', ['res-1']));
      await expect(
        reservationReadModel.loadNextPage(upcoming, () =>
          Promise.reject(new Error('network boom'))
        )
      ).rejects.toThrow('network boom');
    });
  });

  describe('invalidateOrRefresh', () => {
    it('drops unsubscribed slices with zero network calls and refreshes subscribed unscoped + month-scoped slices in place', async () => {
      const unscoped: ReservationReadKey = {
        userId: 'mentor-1',
        state: 'MENTOR_PENDING',
      };
      const subscribedMonth: ReservationReadKey = {
        userId: 'mentor-1',
        state: 'MENTOR_PENDING',
        endOfMonthUnix: 1785542400,
      };
      const unsubscribedMonth: ReservationReadKey = {
        userId: 'mentor-1',
        state: 'MENTOR_PENDING',
        endOfMonthUnix: 1788220800,
      };

      reservationReadModel.set(unscoped, page(null, ['stale-unscoped']));
      reservationReadModel.set(
        subscribedMonth,
        page(null, ['stale-month']),
        MENTOR_SCHEDULE_RESERVATIONS_TTL_MS
      );
      reservationReadModel.set(
        unsubscribedMonth,
        page(null, ['stale-aug']),
        MENTOR_SCHEDULE_RESERVATIONS_TTL_MS
      );

      const unsub = reservationReadModel.subscribe(
        subscribedMonth,
        () => new Promise(() => {}),
        () => {},
        { ttlMs: MENTOR_SCHEDULE_RESERVATIONS_TTL_MS }
      );

      const refreshFetcher = vi
        .fn()
        .mockResolvedValue(page(null, ['fresh-july']));

      await reservationReadModel.invalidateOrRefresh(unscoped, refreshFetcher);

      // Unsubscribed slices were dropped with 0 fetches for them
      expect(reservationReadModel.get(unscoped)).toBeUndefined();
      expect(reservationReadModel.get(unsubscribedMonth)).toBeUndefined();

      // Subscribed month slice was refreshed in place once with an AbortSignal
      expect(refreshFetcher).toHaveBeenCalledTimes(1);
      expect(refreshFetcher).toHaveBeenCalledWith(
        subscribedMonth,
        expect.any(AbortSignal)
      );
      expect(
        reservationReadModel.get(subscribedMonth)?.items.map((it) => it.id)
      ).toEqual(['fresh-july']);

      unsub();
    });

    it('aborts in-flight refreshes on account-switch clear() and prevents late writes', async () => {
      const unsub = reservationReadModel.subscribe(
        upcoming,
        vi.fn().mockResolvedValue(page(null, ['initial'])),
        () => {}
      );
      await vi.waitFor(() =>
        expect(reservationReadModel.get(upcoming)).toBeDefined()
      );

      let capturedSignal: AbortSignal | undefined;
      let resolveRefresh!: (val: FetchReservationsResult) => void;
      const refreshFetcher = vi.fn(
        (_targetKey: ReservationReadKey, signal: AbortSignal) => {
          capturedSignal = signal;
          return new Promise<FetchReservationsResult>((resolve) => {
            resolveRefresh = resolve;
          });
        }
      );

      const refreshPromise = reservationReadModel.invalidateOrRefresh(
        upcoming,
        refreshFetcher
      );
      expect(capturedSignal?.aborted).toBe(false);

      // Simulate account switch
      reservationReadModel.clear();
      expect(capturedSignal?.aborted).toBe(true);

      resolveRefresh(page(null, ['stale-old-account']));
      await refreshPromise;

      expect(reservationReadModel.get(upcoming)).toBeUndefined();
      unsub();
    });
  });

  describe('per-key TTL for month-scoped calendar reads', () => {
    const monthKey: ReservationReadKey = {
      userId: 'mentor-1',
      state: 'MENTOR_UPCOMING',
      endOfMonthUnix: 1785542400,
    };

    beforeEach(() => {
      vi.useFakeTimers();
      vi.setSystemTime(new Date('2026-07-10T00:00:00Z'));
    });

    it('serves a fresh month-scoped entry before TTL elapses, then expires it after MENTOR_SCHEDULE_RESERVATIONS_TTL_MS', async () => {
      const first = vi.fn().mockResolvedValue(page('cur-1'));
      const unsub1 = reservationReadModel.subscribe(monthKey, first, () => {}, {
        ttlMs: MENTOR_SCHEDULE_RESERVATIONS_TTL_MS,
      });
      await vi.advanceTimersByTimeAsync(0);
      expect(reservationReadModel.get(monthKey)).toEqual(page('cur-1'));
      unsub1();

      vi.advanceTimersByTime(MENTOR_SCHEDULE_RESERVATIONS_TTL_MS - 1);
      expect(reservationReadModel.get(monthKey)).toEqual(page('cur-1'));

      vi.advanceTimersByTime(2);
      expect(reservationReadModel.get(monthKey)).toBeUndefined();
    });

    it('refreshOrJoin on a month-scoped key caches with the 30s TTL, re-reads only that key, and joins an in-flight invalidateOrRefresh', async () => {
      const otherMonth: ReservationReadKey = {
        ...monthKey,
        endOfMonthUnix: 1788220800,
      };
      const unsub = reservationReadModel.subscribe(
        monthKey,
        vi.fn().mockResolvedValue(page('mount')),
        () => {}
      );
      await vi.advanceTimersByTimeAsync(0);

      // A write-path refresh is in flight for (mentor-1, MENTOR_UPCOMING).
      let resolveWrite: (v: FetchReservationsResult) => void = () => {};
      const writeFetcher = vi.fn(
        () =>
          new Promise<FetchReservationsResult>((resolve) => {
            resolveWrite = resolve;
          })
      );
      const writeRefresh = reservationReadModel.invalidateOrRefresh(
        { userId: 'mentor-1', state: 'MENTOR_UPCOMING' },
        writeFetcher
      );
      const joiningFetcher = vi.fn().mockResolvedValue(page('unused'));
      const joined = reservationReadModel.refreshOrJoin(
        monthKey,
        joiningFetcher
      );
      expect(joiningFetcher).not.toHaveBeenCalled();

      resolveWrite(page('fresh'));
      await writeRefresh;
      await joined;
      expect(reservationReadModel.get(monthKey)).toEqual(page('fresh'));

      // Nothing in flight: refreshOrJoin fetches exactly this key itself,
      // with no fan-out to other month slices.
      reservationReadModel.set(otherMonth, page('other-month'));
      const ownFetcher = vi.fn().mockResolvedValue(page('own'));
      await reservationReadModel.refreshOrJoin(monthKey, ownFetcher);
      expect(reservationReadModel.get(otherMonth)).toEqual(page('other-month'));
      expect(ownFetcher).toHaveBeenCalledOnce();
      expect(ownFetcher.mock.calls[0][0]).toEqual(monthKey);
      expect(reservationReadModel.get(monthKey)).toEqual(page('own'));
      unsub();

      vi.advanceTimersByTime(MENTOR_SCHEDULE_RESERVATIONS_TTL_MS - 1);
      expect(reservationReadModel.get(monthKey)).toEqual(page('own'));
      vi.advanceTimersByTime(2);
      expect(reservationReadModel.get(monthKey)).toBeUndefined();
    });

    it('refreshOrJoin on an unscoped key keeps the dashboard entry permanent', async () => {
      await reservationReadModel.refreshOrJoin(
        upcoming,
        vi.fn().mockResolvedValue(page('dash'))
      );
      vi.advanceTimersByTime(MENTOR_SCHEDULE_RESERVATIONS_TTL_MS * 10);
      expect(reservationReadModel.get(upcoming)).toEqual(page('dash'));
    });

    it('leaves unscoped dashboard entries permanent across the same elapsed time', () => {
      reservationReadModel.set(upcoming, page('cur-10'));

      vi.advanceTimersByTime(MENTOR_SCHEDULE_RESERVATIONS_TTL_MS * 10);

      expect(reservationReadModel.get(upcoming)).toEqual(page('cur-10'));
    });
  });

  describe('evictItem & invalidate across unscoped + month-scoped slices', () => {
    const unscoped: ReservationReadKey = {
      userId: 'mentor-1',
      state: 'MENTOR_PENDING',
    };
    const monthA: ReservationReadKey = {
      userId: 'mentor-1',
      state: 'MENTOR_PENDING',
      endOfMonthUnix: 1785542400,
    };
    const monthB: ReservationReadKey = {
      userId: 'mentor-1',
      state: 'MENTOR_PENDING',
      endOfMonthUnix: 1788220800,
    };
    const otherState: ReservationReadKey = {
      userId: 'mentor-1',
      state: 'MENTOR_UPCOMING',
      endOfMonthUnix: 1785542400,
    };

    it('evictItem() removes the target reservation from both unscoped and month-scoped slices for the same (userId, state)', () => {
      reservationReadModel.set(unscoped, {
        items: [makeReservation('r1'), makeReservation('r2')],
        next_cursor: null,
      });
      reservationReadModel.set(
        monthA,
        {
          items: [makeReservation('r1'), makeReservation('r3')],
          next_cursor: null,
        },
        MENTOR_SCHEDULE_RESERVATIONS_TTL_MS
      );
      reservationReadModel.set(
        otherState,
        { items: [makeReservation('r1')], next_cursor: null },
        MENTOR_SCHEDULE_RESERVATIONS_TTL_MS
      );

      reservationReadModel.evictItem(unscoped, 'r1');

      expect(
        reservationReadModel.get(unscoped)?.items.map((i) => i.id)
      ).toEqual(['r2']);
      expect(reservationReadModel.get(monthA)?.items.map((i) => i.id)).toEqual([
        'r3',
      ]);
      expect(
        reservationReadModel.get(otherState)?.items.map((i) => i.id)
      ).toEqual(['r1']);
    });

    it('invalidate() with an unscoped key invalidates both unscoped and indexed month-scoped slices', () => {
      reservationReadModel.set(unscoped, page('cur-1'));
      reservationReadModel.set(
        monthA,
        page('cur-2'),
        MENTOR_SCHEDULE_RESERVATIONS_TTL_MS
      );
      reservationReadModel.set(
        monthB,
        page('cur-3'),
        MENTOR_SCHEDULE_RESERVATIONS_TTL_MS
      );

      reservationReadModel.invalidate(unscoped);

      expect(reservationReadModel.get(unscoped)).toBeUndefined();
      expect(reservationReadModel.get(monthA)).toBeUndefined();
      expect(reservationReadModel.get(monthB)).toBeUndefined();
    });
  });
});
