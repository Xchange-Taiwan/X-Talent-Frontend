import { apiClient, ApiError } from '@/lib/apiClient';
import { isAbortError } from '@/lib/errorUtils';
import { captureFlowFailure } from '@/lib/monitoring';
import {
  extractRawPendingFeedbackList,
  formatDateTime,
  formatPendingFeedbackDateTime,
  mapPendingFeedbackCandidate,
  mapToReservation,
  type PendingFeedbackCandidate,
  projectPendingFeedbackList,
  projectReservation,
  type ReservationInfoVOWithVersion,
} from '@/lib/reservation/reservationProjection';
import { components } from '@/types/api';
import { Reservation } from '@/types/reservation';
import type { RawPendingFeedbackResponse } from '@/types/reservationFeedback';

export {
  extractRawPendingFeedbackList,
  formatDateTime,
  formatPendingFeedbackDateTime,
  mapPendingFeedbackCandidate,
  mapToReservation,
  type PendingFeedbackCandidate,
  projectPendingFeedbackList,
  projectReservation,
  type ReservationInfoVOWithVersion,
};

export type ReservationState =
  | 'MENTOR_UPCOMING'
  | 'MENTOR_PENDING'
  | 'MENTEE_UPCOMING'
  | 'MENTEE_PENDING'
  | 'MENTOR_HISTORY'
  | 'MENTEE_HISTORY';

/**
 * States whose list the backend returns newest-first (`dtend` descending, then
 * id descending): the history tabs. Every other state is returned oldest-first
 * (X-Tracker #1016). Single source for any logic that depends on list order.
 */
export const NEWEST_FIRST_RESERVATION_STATES: ReadonlySet<ReservationState> =
  new Set<ReservationState>(['MENTOR_HISTORY', 'MENTEE_HISTORY']);

export function isNewestFirstState(state: ReservationState): boolean {
  return NEWEST_FIRST_RESERVATION_STATES.has(state);
}

export type FetchOptions = {
  userId: string | number;
  state: ReservationState;
  batch?: number;
  /** Opaque `next_cursor` from the previous page of the SAME `state`. Omit for the first page. */
  cursor?: string | null;
  debug?: boolean;
  signal?: AbortSignal;
};

/* ================================
 * Queries
 * ================================ */

// Backend accepts `batch` in [1, 100]; anything else is a 422.
const MIN_BATCH = 1;
const MAX_BATCH = 100;

export async function fetchReservations(
  opts: FetchOptions
): Promise<{ items: Reservation[]; next_cursor: string | null }> {
  const { userId, state, batch = 10, cursor, debug, signal } = opts;
  const safeBatch = Math.min(
    MAX_BATCH,
    Math.max(MIN_BATCH, Math.trunc(batch) || MIN_BATCH)
  );

  if (debug)
    console.debug('[reservations] GET', {
      userId,
      state,
      batch: safeBatch,
      cursor,
    });

  const path = `/v1/users/${userId}/reservations`;
  const data = await apiClient.getUnwrapped<
    components['schemas']['ReservationInfoListVO']
  >(path, {
    params: { state, batch: safeBatch, cursor: cursor || undefined },
    signal,
  });

  if (debug) console.debug('[reservations] GET parsed', data);

  const items = (data?.reservations ?? []).map((reservation) =>
    projectReservation(reservation, userId)
  );
  return { items, next_cursor: data?.next_cursor ?? null };
}

// Hard ceiling on pages fetched per state (batch=20 → up to 1,000
// reservations for one month, far beyond any realistic mentor's booking
// volume). Backstops the next_cursor-based guards below in case the backend
// ever returns a cursor that keeps changing without ever becoming `null` or
// crossing endOfMonthUnix, which would otherwise page indefinitely.
const MAX_PAGES = 50;

/**
 * Fetch every reservation for `state`, paging with the opaque `next_cursor`
 * (passed back verbatim as `cursor`). Paging stops at the first of:
 * - `next_cursor === null` (the backend says this was the last page)
 * - an empty page
 * - a repeated cursor (stuck-cursor guard against an infinite loop)
 * - MAX_PAGES reached (reported via captureFlowFailure)
 * - oldest-first states only (see `isNewestFirstState`): the last item of
 *   the page already ends at/after `endOfMonthUnix`, so later pages can only
 *   be later still. Newest-first states have no month cutoff.
 *
 * Non-abort failures are reported via captureFlowFailure and rethrown so
 * callers (`useMentorSchedule`) hold `reservationsLoaded === false`.
 */
export async function fetchAllReservationsForState(
  userId: string,
  state: ReservationState,
  endOfMonthUnix: number,
  signal?: AbortSignal
): Promise<Reservation[]> {
  let allItems: Reservation[] = [];
  let cursor: string | undefined = undefined;
  const isOldestFirst = !isNewestFirstState(state);
  try {
    for (let page = 0; page < MAX_PAGES; page++) {
      const res = await fetchReservations({
        userId,
        state,
        cursor,
        batch: 20,
        signal,
      });
      allItems = [...allItems, ...res.items];
      const lastItem = res.items[res.items.length - 1];
      if (
        res.items.length === 0 ||
        res.next_cursor === null ||
        res.next_cursor === cursor ||
        (isOldestFirst &&
          lastItem !== undefined &&
          lastItem.dtend >= endOfMonthUnix)
      ) {
        break;
      }
      cursor = res.next_cursor;
      if (page === MAX_PAGES - 1) {
        captureFlowFailure({
          flow: 'mentor_schedule_reservations_fetch',
          step: `fetch_${state}_max_pages_exceeded`,
          message: `Aborted after ${MAX_PAGES} pages; next_cursor still present.`,
        });
      }
    }
  } catch (err) {
    if (!isAbortError(err, signal)) {
      captureFlowFailure({
        flow: 'mentor_schedule_reservations_fetch',
        step: `fetch_${state}`,
        message: err instanceof Error ? err.message : String(err),
      });
      console.error(
        `[reservationService] Failed to fetch reservations for ${state}:`,
        err
      );
    }
    throw err;
  }
  return allItems;
}

/* ================================
 * GET: Get Google Meet link
 * ================================ */

export async function fetchReservationMeetLink(opts: {
  userId: string | number;
  reservationId: string | number;
  debug?: boolean;
}): Promise<components['schemas']['MeetLinkVO']> {
  const { userId, reservationId, debug } = opts;

  if (debug) {
    console.debug('[reservations] GET Meet Link request', {
      userId,
      reservationId,
    });
  }

  const path = `/v1/users/${encodeURIComponent(userId)}/reservations/${encodeURIComponent(reservationId)}/google-meet`;
  const data =
    await apiClient.getUnwrapped<components['schemas']['MeetLinkVO']>(path);

  if (debug) {
    console.debug('[reservations] GET Meet Link parsed', data);
  }

  if (!data) {
    throw new Error('API error: missing data in response');
  }

  return data;
}

/* ================================
 * GET: Pending meeting feedback queue (#740)
 * ================================ */

export async function fetchPendingFeedbackReservations(opts: {
  userId: string | number;
  fallbackViewerRole?: 'MENTEE' | 'MENTOR';
  signal?: AbortSignal;
  debug?: boolean;
}): Promise<Reservation[]> {
  const { userId, fallbackViewerRole, signal, debug } = opts;

  if (!userId) {
    return [];
  }

  const path = `/v1/users/${encodeURIComponent(userId)}/reservations/pending-feedback`;

  try {
    const data = await apiClient.getUnwrapped<
      RawPendingFeedbackResponse | ReservationInfoVOWithVersion[] | null
    >(path, { signal });

    if (debug) {
      console.debug('[reservations] GET pending-feedback response', data);
    }

    return projectPendingFeedbackList(data, userId, fallbackViewerRole);
  } catch (err) {
    if (isAbortError(err, signal)) {
      return [];
    }

    // Graceful fallback when backend #760 route is not yet deployed (404).
    if (err instanceof ApiError && err.status === 404) {
      return [];
    }

    if (err instanceof ApiError && err.status >= 500) {
      captureFlowFailure({
        flow: 'reservation_pending_feedback',
        step: 'get_pending_feedback',
        level: 'warning',
        message: err.message || 'Failed to fetch pending feedback reservations',
      });
    }

    throw err;
  }
}
