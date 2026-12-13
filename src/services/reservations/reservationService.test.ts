import dayjs from 'dayjs';
import { beforeEach, describe, expect, it, vi } from 'vitest';

vi.mock('@/lib/apiClient', async (importActual) => {
  const actual = await importActual<typeof import('@/lib/apiClient')>();
  return {
    ...actual,
    apiClient: {
      getUnwrapped: vi.fn(),
      putUnwrapped: vi.fn(),
      postUnwrapped: vi.fn(),
    },
  };
});

vi.mock('@/lib/monitoring', () => ({
  captureFlowFailure: vi.fn(),
  captureApiFailure: vi.fn(),
}));

import { apiClient, ApiError } from '@/lib/apiClient';
import { captureFlowFailure } from '@/lib/monitoring';
import { components } from '@/types/api';

import {
  fetchAllReservationsForState,
  fetchPendingFeedbackReservations,
  fetchReservationMeetLink,
  fetchReservations,
  formatPendingFeedbackDateTime,
  isNewestFirstState,
  mapToReservation,
  NEWEST_FIRST_RESERVATION_STATES,
  type ReservationState,
} from './reservationService';

const mockGet = vi.mocked(apiClient.getUnwrapped);
const mockCaptureFlowFailure = vi.mocked(captureFlowFailure);

function makeApiReservation(
  overrides: Partial<components['schemas']['ReservationInfoVO']> = {}
): components['schemas']['ReservationInfoVO'] {
  return {
    id: 1,
    sender: {
      user_id: 1,
      role: 'MENTEE',
      status: 'ACCEPT',
      name: 'Mentee',
      avatar: '',
      job_title: '',
      years_of_experience: '',
    },
    participant: {
      user_id: 2,
      role: 'MENTOR',
      status: 'ACCEPT',
      name: 'Mentor',
      avatar: '',
      job_title: '',
      years_of_experience: '',
    },
    schedule_id: 1,
    dtstart: 100,
    dtend: 200,
    previous_reserve: null,
    messages: [],
    ...overrides,
  };
}

describe('reservationService API Error Handling', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  describe('fetchReservations', () => {
    it('should throw ApiError with correct status and message if API returns non-0 code', async () => {
      mockGet.mockRejectedValue(new ApiError(400, 'Bad Request'));

      await expect(
        fetchReservations({
          userId: 123,
          state: 'MENTEE_PENDING',
        })
      ).rejects.toThrow(ApiError);

      try {
        await fetchReservations({
          userId: 123,
          state: 'MENTEE_PENDING',
        });
      } catch (err) {
        expect(err).toBeInstanceOf(ApiError);
        const apiError = err as ApiError;
        expect(apiError.status).toBe(400);
        expect(apiError.message).toContain('Bad Request');
      }
    });
  });

  describe('fetchReservations cursor pagination (#1016)', () => {
    it('sends no cursor and no next_dtend on the first page and maps next_cursor', async () => {
      mockGet.mockResolvedValue({
        reservations: [makeApiReservation({ id: 7 })],
        next_cursor: 'opaque-1',
      });

      const res = await fetchReservations({
        userId: 123,
        state: 'MENTEE_PENDING',
      });

      expect(res.items).toHaveLength(1);
      expect(res.next_cursor).toBe('opaque-1');
      const params = (
        mockGet.mock.calls[0][1] as { params: Record<string, unknown> }
      ).params;
      expect(params).toEqual({
        state: 'MENTEE_PENDING',
        batch: 10,
        cursor: undefined,
      });
      expect(params).not.toHaveProperty('next_dtend');
    });

    it('sends the cursor verbatim for the next page', async () => {
      mockGet.mockResolvedValue({ reservations: [], next_cursor: null });

      const res = await fetchReservations({
        userId: 123,
        state: 'MENTEE_HISTORY',
        cursor: 'eyJkdGVuZCI6MX0',
      });

      expect(res.next_cursor).toBeNull();
      expect(mockGet).toHaveBeenCalledWith(
        '/v1/users/123/reservations',
        expect.objectContaining({
          params: {
            state: 'MENTEE_HISTORY',
            batch: 10,
            cursor: 'eyJkdGVuZCI6MX0',
          },
        })
      );
    });

    it('treats a missing next_cursor as the last page (null)', async () => {
      mockGet.mockResolvedValue({ reservations: [] });

      const res = await fetchReservations({
        userId: 1,
        state: 'MENTOR_UPCOMING',
      });

      expect(res.next_cursor).toBeNull();
    });

    it('clamps batch into the backend range 1..100', async () => {
      mockGet.mockResolvedValue({ reservations: [], next_cursor: null });

      await fetchReservations({
        userId: 1,
        state: 'MENTOR_UPCOMING',
        batch: 500,
      });
      await fetchReservations({
        userId: 1,
        state: 'MENTOR_UPCOMING',
        batch: 0,
      });

      const batches = mockGet.mock.calls.map(
        (c) => (c[1] as { params: { batch: number } }).params.batch
      );
      expect(batches).toEqual([100, 1]);
    });
  });

  describe('fetchReservationMeetLink', () => {
    it('should throw ApiError with correct status and message if API returns non-0 code', async () => {
      mockGet.mockRejectedValue(new ApiError(404, 'meet link not found'));

      await expect(
        fetchReservationMeetLink({
          userId: 123,
          reservationId: 456,
        })
      ).rejects.toThrow(ApiError);

      try {
        await fetchReservationMeetLink({
          userId: 123,
          reservationId: 456,
        });
      } catch (err) {
        expect(err).toBeInstanceOf(ApiError);
        const apiError = err as ApiError;
        expect(apiError.status).toBe(404);
        expect(apiError.message).toContain('meet link not found');
      }
    });

    it('should return meet_url successfully if code is 0', async () => {
      const mockResult = { meet_url: 'https://meet.google.com/xxx-yyyy-zzz' };
      mockGet.mockResolvedValue(mockResult);

      const res = await fetchReservationMeetLink({
        userId: 123,
        reservationId: 456,
      });

      expect(res).toEqual(mockResult);
    });
  });

  describe('isNewestFirstState (#1016)', () => {
    it('is true only for the *_HISTORY states', () => {
      const all: ReservationState[] = [
        'MENTOR_UPCOMING',
        'MENTOR_PENDING',
        'MENTEE_UPCOMING',
        'MENTEE_PENDING',
        'MENTOR_HISTORY',
        'MENTEE_HISTORY',
      ];
      expect(all.filter(isNewestFirstState)).toEqual([
        'MENTOR_HISTORY',
        'MENTEE_HISTORY',
      ]);
      expect(Array.from(NEWEST_FIRST_RESERVATION_STATES).sort()).toEqual([
        'MENTEE_HISTORY',
        'MENTOR_HISTORY',
      ]);
    });
  });

  describe('fetchAllReservationsForState', () => {
    it('returns the single page when next_cursor is null', async () => {
      mockGet.mockResolvedValue({
        reservations: [makeApiReservation({ id: 1, dtstart: 100, dtend: 200 })],
        next_cursor: null,
      });

      const result = await fetchAllReservationsForState(
        '123',
        'MENTOR_UPCOMING',
        1000
      );

      expect(result).toHaveLength(1);
      expect(mockGet).toHaveBeenCalledTimes(1);
    });

    it('does not send a cursor on the first request and pages via next_cursor until it is null', async () => {
      mockGet
        .mockResolvedValueOnce({
          reservations: [
            makeApiReservation({ id: 1, dtstart: 100, dtend: 200 }),
          ],
          next_cursor: 'cursor-page-2',
        })
        .mockResolvedValueOnce({
          reservations: [
            makeApiReservation({ id: 2, dtstart: 300, dtend: 400 }),
          ],
          next_cursor: null,
        });

      const result = await fetchAllReservationsForState(
        '123',
        'MENTOR_UPCOMING',
        100000
      );

      expect(result.map((r) => r.id)).toEqual(['1', '2']);
      expect(mockGet).toHaveBeenCalledTimes(2);
      const firstParams = (
        mockGet.mock.calls[0][1] as { params: Record<string, unknown> }
      ).params;
      expect(firstParams.cursor).toBeUndefined();
      expect(firstParams).not.toHaveProperty('next_dtend');
      expect(mockGet).toHaveBeenNthCalledWith(
        2,
        expect.any(String),
        expect.objectContaining({
          params: expect.objectContaining({ cursor: 'cursor-page-2' }),
        })
      );
    });

    it('stops when next_cursor repeats the same cursor (stuck-cursor guard)', async () => {
      mockGet
        .mockResolvedValueOnce({
          reservations: [
            makeApiReservation({ id: 1, dtstart: 100, dtend: 200 }),
          ],
          next_cursor: 'stuck',
        })
        .mockResolvedValue({
          reservations: [
            makeApiReservation({ id: 2, dtstart: 100, dtend: 200 }),
          ],
          next_cursor: 'stuck',
        });

      const result = await fetchAllReservationsForState(
        '123',
        'MENTOR_UPCOMING',
        100000
      );

      expect(result).toHaveLength(2);
      // Initial call plus one follow-up that received the repeated cursor
      // and stopped — never a third call.
      expect(mockGet).toHaveBeenCalledTimes(2);
    });

    it('stops when an empty page is returned even if next_cursor is still set', async () => {
      mockGet.mockResolvedValue({ reservations: [], next_cursor: 'abc' });

      const result = await fetchAllReservationsForState(
        '123',
        'MENTOR_PENDING',
        100000
      );

      expect(result).toEqual([]);
      expect(mockGet).toHaveBeenCalledTimes(1);
    });

    it('stops once an oldest-first page already ends at/after the end of the target month', async () => {
      mockGet.mockResolvedValue({
        reservations: [
          makeApiReservation({ id: 1, dtstart: 900, dtend: 1000 }),
        ],
        next_cursor: 'more-but-later-than-month',
      });

      const result = await fetchAllReservationsForState(
        '123',
        'MENTOR_UPCOMING',
        1000
      );

      expect(result).toHaveLength(1);
      expect(mockGet).toHaveBeenCalledTimes(1);
    });

    it('keeps paging newest-first *_HISTORY to the last page (no month cutoff) and preserves server order', async () => {
      mockGet
        .mockResolvedValueOnce({
          reservations: [
            makeApiReservation({ id: 30, dtstart: 4900, dtend: 5000 }),
            makeApiReservation({ id: 20, dtstart: 3900, dtend: 4000 }),
          ],
          next_cursor: 'history-2',
        })
        .mockResolvedValueOnce({
          reservations: [
            makeApiReservation({ id: 10, dtstart: 900, dtend: 1000 }),
          ],
          next_cursor: null,
        });

      const result = await fetchAllReservationsForState(
        '123',
        'MENTOR_HISTORY',
        1000
      );

      expect(result.map((r) => r.id)).toEqual(['30', '20', '10']);
      expect(mockGet).toHaveBeenCalledTimes(2);
    });

    it('propagates a fetch failure after reporting via captureFlowFailure so callers hold reservationsLoaded false', async () => {
      mockGet.mockRejectedValue(new Error('network down'));

      await expect(
        fetchAllReservationsForState('123', 'MENTOR_PENDING', 1000)
      ).rejects.toThrow('network down');

      expect(mockCaptureFlowFailure).toHaveBeenCalledWith(
        expect.objectContaining({
          flow: 'mentor_schedule_reservations_fetch',
          step: 'fetch_MENTOR_PENDING',
        })
      );
    });

    it('skips captureFlowFailure when fetchAllReservationsForState is aborted via AbortSignal', async () => {
      const controller = new AbortController();
      controller.abort();
      const abortErr = new Error('The operation was aborted.');
      abortErr.name = 'AbortError';
      mockGet.mockRejectedValue(abortErr);

      await expect(
        fetchAllReservationsForState(
          '123',
          'MENTOR_PENDING',
          1000,
          controller.signal
        )
      ).rejects.toThrow('aborted');

      expect(mockCaptureFlowFailure).not.toHaveBeenCalled();
    });

    it('stops after MAX_PAGES when the cursor keeps changing without becoming null, repeating, or crossing the month boundary, and reports it', async () => {
      // A fresh cursor every page, never null, never repeats, and items never
      // reach endOfMonthUnix — only the page-count ceiling can end this.
      let counter = 0;
      mockGet.mockImplementation(async () => {
        counter += 1;
        return {
          reservations: [
            makeApiReservation({ id: counter, dtstart: 100, dtend: 200 }),
          ],
          next_cursor: `cursor-${counter}`,
        };
      });

      const result = await fetchAllReservationsForState(
        '123',
        'MENTOR_UPCOMING',
        Number.MAX_SAFE_INTEGER
      );

      expect(result).toHaveLength(50);
      expect(mockGet).toHaveBeenCalledTimes(50);
      expect(mockCaptureFlowFailure).toHaveBeenCalledWith(
        expect.objectContaining({
          flow: 'mentor_schedule_reservations_fetch',
          step: 'fetch_MENTOR_UPCOMING_max_pages_exceeded',
        })
      );
    });
  });

  describe('feedback mapping & pending-feedback queries (#730)', () => {
    it('maps feedback with rating, is_public, and next_step when present and omits feedback gracefully when absent', () => {
      const withoutFeedback = mapToReservation(makeApiReservation(), 1);
      expect(withoutFeedback.feedback).toBeUndefined();

      const withUnpublicizedFeedback = mapToReservation(
        {
          ...makeApiReservation(),
          feedback: {
            meeting_happened: false,
            rating: {
              rating: 8,
              content: '感謝分享',
              created_at: 1760000000,
              updated_at: 1760000500,
              author_name: '王＊明',
              is_public: false,
            },
            next_step: null,
          },
        },
        1
      );

      expect(withUnpublicizedFeedback.feedback).toEqual({
        meetingHappened: false,
        myMeetingHappened: false,
        rating: {
          rating: 8,
          content: '感謝分享',
          createdAt: 1760000000,
          updatedAt: 1760000500,
          authorName: '王＊明',
          isPublic: false,
        },
        nextStep: null,
      });

      const withPendingRateStep = mapToReservation(
        {
          ...makeApiReservation(),
          feedback: {
            meeting_happened: true,
            rating: null,
            next_step: 'RATE',
          },
        },
        1
      );

      expect(withPendingRateStep.feedback).toEqual({
        meetingHappened: true,
        myMeetingHappened: true,
        rating: null,
        nextStep: 'RATE',
      });
    });

    it('fetches GET /v1/users/:userId/reservations/pending-feedback, filters answered/cancelled items, and sorts oldest-first (#740)', async () => {
      mockGet.mockResolvedValueOnce({
        reservations: [
          {
            ...makeApiReservation({
              id: 303,
              dtstart: 1762000000,
              dtend: 1762001800,
            }),
            feedback: {
              meeting_happened: null,
              rating: null,
              next_step: 'ANSWER',
            },
          },
          {
            id: 101,
            dtstart: 1760000000,
            dtend: 1760001800,
            viewer_role: 'MENTOR',
            counterparty: {
              user_id: 88,
              name: 'Emily Chen',
              job_title: 'UI/UX 設計師',
              years_of_experience: 'FIVE_TO_TEN',
            },
          },
          {
            ...makeApiReservation({
              id: 202,
              dtstart: 1761000000,
              dtend: 1761001800,
            }),
            cancelled_by: 'SYSTEM',
          },
          {
            ...makeApiReservation({
              id: 404,
              dtstart: 1761500000,
              dtend: 1761501800,
            }),
            feedback: {
              meeting_happened: true,
              rating: null,
              next_step: null,
            },
          },
        ],
      });

      const items = await fetchPendingFeedbackReservations({ userId: '1' });

      expect(mockGet).toHaveBeenCalledWith(
        '/v1/users/1/reservations/pending-feedback',
        { signal: undefined }
      );
      expect(items.map((it) => it.id)).toEqual(['101', '303']);
      expect(items[0]).toMatchObject({
        id: '101',
        name: 'Emily Chen',
        viewerRole: 'MENTOR',
        date: dayjs.unix(1760000000).format('YYYY/MM/DD'),
        time: `${dayjs.unix(1760000000).format('HH:mm')}–${dayjs.unix(1760001800).format('HH:mm')}`,
      });
      expect(items[1]).toMatchObject({
        id: '303',
        viewerRole: 'MENTEE',
        date: dayjs.unix(1762000000).format('YYYY/MM/DD'),
        time: `${dayjs.unix(1762000000).format('HH:mm')}–${dayjs.unix(1762001800).format('HH:mm')}`,
      });
      expect(formatPendingFeedbackDateTime(1760266800, 1760268600)).toEqual({
        date: dayjs.unix(1760266800).format('YYYY/MM/DD'),
        time: `${dayjs.unix(1760266800).format('HH:mm')}–${dayjs.unix(1760268600).format('HH:mm')}`,
      });
    });

    it('gracefully falls back to [] when pending-feedback endpoint returns 404 or null, and rethrows transient errors (#740)', async () => {
      mockGet.mockRejectedValueOnce(new ApiError(404, 'Not Found', '404'));
      const on404 = await fetchPendingFeedbackReservations({ userId: '1' });
      expect(on404).toEqual([]);
      expect(mockCaptureFlowFailure).not.toHaveBeenCalled();

      mockGet.mockResolvedValueOnce(null);
      const onEmpty = await fetchPendingFeedbackReservations({ userId: '1' });
      expect(onEmpty).toEqual([]);

      mockGet.mockRejectedValueOnce(
        new ApiError(503, 'Service Unavailable', '503')
      );
      await expect(
        fetchPendingFeedbackReservations({ userId: '1' })
      ).rejects.toThrow('Service Unavailable');
      expect(mockCaptureFlowFailure).toHaveBeenCalledWith(
        expect.objectContaining({
          flow: 'reservation_pending_feedback',
          step: 'get_pending_feedback',
          level: 'warning',
        })
      );

      mockGet.mockRejectedValueOnce(new Error('Network timeout'));
      await expect(
        fetchPendingFeedbackReservations({ userId: '1' })
      ).rejects.toThrow('Network timeout');
    });

    it('applies fallbackViewerRole when simplified pending-feedback items omit viewer_role while preserving explicit per-item roles (#740)', async () => {
      mockGet.mockResolvedValueOnce({
        reservations: [
          {
            id: 501,
            dtstart: 1760000000,
            dtend: 1760001800,
            counterparty: {
              user_id: 88,
              name: 'Mentee Without Role Field',
            },
          },
          {
            id: 502,
            dtstart: 1761000000,
            dtend: 1761001800,
            viewer_role: 'MENTEE',
            counterparty: {
              user_id: 99,
              name: 'Explicit Mentee Session',
            },
          },
        ],
      });

      const items = await fetchPendingFeedbackReservations({
        userId: '1',
        fallbackViewerRole: 'MENTOR',
      });

      expect(items).toHaveLength(2);
      expect(items[0]).toMatchObject({
        id: '501',
        viewerRole: 'MENTOR',
        senderUserId: 88,
        participantUserId: 1,
      });
      expect(items[1]).toMatchObject({
        id: '502',
        viewerRole: 'MENTEE',
        senderUserId: 1,
        participantUserId: 99,
      });
    });

    it('maps my_meeting_happened and mentor_meeting_happened into feedback.myMeetingHappened (#735)', async () => {
      mockGet.mockResolvedValueOnce({
        reservations: [
          {
            id: 601,
            sender: {
              user_id: 88,
              role: 'MENTEE',
              status: 'ACCEPT',
              name: 'Mentee A',
              avatar: '',
              job_title: 'Designer',
              years_of_experience: 'ONE_TO_THREE',
            },
            participant: {
              user_id: 1,
              role: 'MENTOR',
              status: 'ACCEPT',
              name: 'Mentor Me',
              avatar: '',
              job_title: 'Staff Designer',
              years_of_experience: 'FIVE_TO_TEN',
            },
            schedule_id: 601,
            dtstart: 1760000000,
            dtend: 1760001800,
            previous_reserve: null,
            messages: [],
            feedback: {
              meeting_happened: false,
              my_meeting_happened: true,
              rating: null,
              next_step: null,
            },
          },
          {
            id: 602,
            sender: {
              user_id: 89,
              role: 'MENTEE',
              status: 'ACCEPT',
              name: 'Mentee B',
              avatar: '',
              job_title: 'Engineer',
              years_of_experience: 'ONE_TO_THREE',
            },
            participant: {
              user_id: 1,
              role: 'MENTOR',
              status: 'ACCEPT',
              name: 'Mentor Me',
              avatar: '',
              job_title: 'Staff Designer',
              years_of_experience: 'FIVE_TO_TEN',
            },
            schedule_id: 602,
            dtstart: 1760100000,
            dtend: 1760101800,
            previous_reserve: null,
            messages: [],
            feedback: {
              meeting_happened: false,
              mentor_meeting_happened: false,
              rating: null,
              next_step: null,
            },
          },
          {
            id: 603,
            sender: {
              user_id: 90,
              role: 'MENTEE',
              status: 'ACCEPT',
              name: 'Mentee C',
              avatar: '',
              job_title: 'PM',
              years_of_experience: 'ONE_TO_THREE',
            },
            participant: {
              user_id: 1,
              role: 'MENTOR',
              status: 'ACCEPT',
              name: 'Mentor Me',
              avatar: '',
              job_title: 'Staff Designer',
              years_of_experience: 'FIVE_TO_TEN',
            },
            schedule_id: 603,
            dtstart: 1760200000,
            dtend: 1760201800,
            previous_reserve: null,
            messages: [],
            feedback: {
              meeting_happened: true,
              my_meeting_happened: null,
              rating: null,
              next_step: null,
            },
          },
        ],
        next_cursor: null,
      });

      const pageResult = await fetchReservations({
        userId: '1',
        state: 'MENTOR_HISTORY',
      });

      expect(pageResult.items[0]?.feedback).toEqual({
        meetingHappened: false,
        myMeetingHappened: true,
        rating: null,
        nextStep: null,
      });
      expect(pageResult.items[1]?.feedback).toEqual({
        meetingHappened: false,
        myMeetingHappened: false,
        rating: null,
        nextStep: null,
      });
      expect(pageResult.items[2]?.feedback).toEqual({
        meetingHappened: true,
        myMeetingHappened: null,
        rating: null,
        nextStep: null,
      });
    });

    it('maps #760 §6 counterpart { name, avatar: "", job_title, company } and §3.1 feedback.meeting_happened fallback', async () => {
      mockGet.mockResolvedValueOnce({
        reservations: [
          {
            reservation_id: 901,
            role: 'MENTEE',
            dtstart: 1760000000,
            dtend: 1760001800,
            cancelled_by: null,
            counterpart: {
              name: 'Zahra Mirzakhani',
              avatar: '',
              job_title: 'Staff UX Researcher',
              company: 'Google Taiwan',
            },
            feedback: {
              next_step: 'ANSWER',
              meeting_happened: null,
              rating: null,
            },
          },
          {
            reservation_id: 902,
            role: 'MENTOR',
            dtstart: 1760000500,
            dtend: 1760001200,
            cancelled_by: null,
            counterpart: {
              name: 'Alex Wang',
              avatar: '   ',
              job_title: 'Product Designer',
              company: '',
              years_of_experience: 'ONE_TO_THREE',
            },
            feedback: {
              next_step: 'ANSWER',
              meeting_happened: null,
              rating: null,
            },
          },
        ],
      });

      const pendingItems = await fetchPendingFeedbackReservations({
        userId: '1',
      });
      // Sorted by dtend ascending (902 dtend=1760001200 < 901 dtend=1760001800)
      expect(pendingItems.map((it) => it.id)).toEqual(['902', '901']);
      expect(pendingItems[0]).toMatchObject({
        id: '902',
        name: 'Alex Wang',
        avatar: undefined,
        roleLine: 'Product Designer, 1~3 年',
        viewerRole: 'MENTOR',
      });
      expect(pendingItems[1]).toMatchObject({
        id: '901',
        name: 'Zahra Mirzakhani',
        avatar: undefined,
        roleLine: 'Staff UX Researcher, Google Taiwan',
        viewerRole: 'MENTEE',
      });

      mockGet.mockResolvedValueOnce({
        reservations: [
          {
            id: 604,
            sender: {
              user_id: 91,
              role: 'MENTEE',
              status: 'ACCEPT',
              name: 'Mentee D',
              avatar: '',
              job_title: 'Designer',
              years_of_experience: 'ONE_TO_THREE',
            },
            participant: {
              user_id: 1,
              role: 'MENTOR',
              status: 'ACCEPT',
              name: 'Mentor Me',
              avatar: '',
              job_title: 'Staff Designer',
              years_of_experience: 'FIVE_TO_TEN',
            },
            schedule_id: 604,
            dtstart: 1760300000,
            dtend: 1760301800,
            previous_reserve: null,
            messages: [],
            feedback: {
              meeting_happened: true,
              rating: null,
              next_step: null,
            },
          },
        ],
        next_cursor: null,
      });

      const listRes = await fetchReservations({
        userId: '1',
        state: 'MENTOR_HISTORY',
      });
      expect(listRes.items[0]?.feedback).toEqual({
        meetingHappened: true,
        myMeetingHappened: true,
        rating: null,
        nextStep: null,
      });
    });
  });
});
