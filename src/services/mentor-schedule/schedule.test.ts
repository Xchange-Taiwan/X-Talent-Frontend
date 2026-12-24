import { fromPartial } from '@total-typescript/shoehorn';
import { beforeEach, describe, expect, it, vi } from 'vitest';

import { apiClient, ApiError } from '@/lib/apiClient';

import {
  deleteMentorSchedule,
  fetchMentorSchedule,
  saveMentorSchedule,
  type TimeSlotDTO,
  utcYearMonth,
} from './schedule';

vi.mock('@/lib/apiClient', async (importActual) => {
  const actual = await importActual<typeof import('@/lib/apiClient')>();
  return {
    ...actual,
    apiClient: {
      ...actual.apiClient,
      putUnwrapped: vi.fn(),
      getUnwrapped: vi.fn(),
      delete: vi.fn(),
    },
  };
});

describe('saveMentorSchedule', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    vi.mocked(apiClient.putUnwrapped).mockResolvedValue(null);
  });

  it('bubbles up ApiError unmodified', async () => {
    const apiError = new ApiError(400, 'Custom error message');
    vi.mocked(apiClient.putUnwrapped).mockRejectedValueOnce(apiError);

    await expect(
      saveMentorSchedule({
        userId: '42',
        timeslots: [],
      })
    ).rejects.toThrowError(apiError);
  });

  it('bubbles up other errors unmodified', async () => {
    const standardError = new Error('Some other error');
    vi.mocked(apiClient.putUnwrapped).mockRejectedValueOnce(standardError);

    await expect(
      saveMentorSchedule({
        userId: '42',
        timeslots: [],
      })
    ).rejects.toThrowError('Some other error');
  });

  it('serializes pure domain ScheduleUpsertSlot items into TimeSlotDTO payload in a single place', async () => {
    await saveMentorSchedule({
      userId: '42',
      until: 1769903999,
      timeslots: [
        {
          id: 77,
          dtstart: 1767226200, // 2026-01-01T00:10:00Z
          dtend: 1767229800,
          rrule: 'FREQ=WEEKLY;COUNT=2',
          exdate: [1767831000],
        },
        {
          dtstart: 1767312600,
          dtend: 1767314400,
          exdate: [],
        },
      ],
    });

    expect(apiClient.putUnwrapped).toHaveBeenCalledWith(
      '/v1/mentors/42/schedule',
      {
        until: 1769903999,
        timeslots: [
          {
            id: 77,
            user_id: 42,
            dt_type: 'ALLOW',
            dt_year: 2026,
            dt_month: 1,
            dtstart: 1767226200,
            dtend: 1767229800,
            rrule: 'FREQ=WEEKLY;COUNT=2',
            timezone: 'UTC',
            exdate: [1767831000],
          },
          {
            user_id: 42,
            dt_type: 'ALLOW',
            dt_year: 2026,
            dt_month: 1,
            dtstart: 1767312600,
            dtend: 1767314400,
            timezone: 'UTC',
            exdate: [],
          },
        ],
      }
    );
  });

  it('derives the API-required UTC year and month from dtstart', async () => {
    await saveMentorSchedule({
      userId: '42',
      timeslots: [
        fromPartial<TimeSlotDTO>({
          dt_type: 'ALLOW',
          dt_year: 2025,
          dt_month: 12,
          dtstart: 1767226200, // 2026-01-01T00:10:00Z
          dtend: 1767229800,
          exdate: [],
          timezone: 'UTC',
          user_id: 42,
        }),
      ],
    });

    expect(apiClient.putUnwrapped).toHaveBeenCalledWith(
      '/v1/mentors/42/schedule',
      {
        timeslots: [
          {
            user_id: 42,
            dt_type: 'ALLOW',
            dt_year: 2026,
            dt_month: 1,
            dtstart: 1767226200,
            dtend: 1767229800,
            timezone: 'UTC',
            exdate: [],
          },
        ],
      }
    );
  });

  it('filters out null, undefined, and empty string properties from payload and timeslots', async () => {
    await saveMentorSchedule({
      userId: '42',
      timeslots: [
        fromPartial<TimeSlotDTO>({
          id: 123,
          dt_type: 'ALLOW',
          dtstart: 1767226200,
          dtend: 1767229800,
          timezone: 'UTC',
          rrule: null,
          exdate: undefined,
          user_id: 42,
        }),
      ],
      until: null,
    });

    expect(apiClient.putUnwrapped).toHaveBeenCalledWith(
      '/v1/mentors/42/schedule',
      {
        timeslots: [
          {
            id: 123,
            user_id: 42,
            dt_type: 'ALLOW',
            dt_year: 2026,
            dt_month: 1,
            dtstart: 1767226200,
            dtend: 1767229800,
            timezone: 'UTC',
          },
        ],
      }
    );
  });
});

describe('utcYearMonth', () => {
  it('correctly maps various unix timestamps to UTC year and month', () => {
    // 2026-01-01T00:10:00Z
    expect(utcYearMonth(1767226200)).toEqual({ year: 2026, month: 1 });

    // Boundary: 2026-12-31T23:59:59Z
    expect(utcYearMonth(1798761599)).toEqual({ year: 2026, month: 12 });

    // Boundary: 2027-01-01T00:00:00Z
    expect(utcYearMonth(1798761600)).toEqual({ year: 2027, month: 1 });
  });
});

describe('fetchMentorSchedule', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('returns schedule data on success', async () => {
    const mockData = { timeslots: [] };
    vi.mocked(apiClient.getUnwrapped).mockResolvedValueOnce(mockData);

    const result = await fetchMentorSchedule({
      userId: '42',
      year: 2025,
      month: 12,
    });

    expect(result).toEqual(mockData);
    expect(apiClient.getUnwrapped).toHaveBeenCalledWith(
      '/v1/mentors/42/schedule/y/2025/m/12',
      { auth: false }
    );
  });

  it('forwards AbortSignal when provided', async () => {
    const controller = new AbortController();
    vi.mocked(apiClient.getUnwrapped).mockResolvedValueOnce({ segments: [] });

    await fetchMentorSchedule(
      { userId: '42', year: 2025, month: 12 },
      controller.signal
    );

    expect(apiClient.getUnwrapped).toHaveBeenCalledWith(
      '/v1/mentors/42/schedule/y/2025/m/12',
      { auth: false, signal: controller.signal }
    );
  });

  it.each([
    ['a 500', new ApiError(500, 'Internal server error')],
    ['a network error', new Error('Network error')],
  ])('retries once after %s (#1068)', async (_label, error) => {
    const mockData = { segments: [] };
    vi.mocked(apiClient.getUnwrapped)
      .mockRejectedValueOnce(error)
      .mockResolvedValueOnce(mockData);

    const result = await fetchMentorSchedule({
      userId: '42',
      year: 2025,
      month: 12,
    });

    expect(result).toBe(mockData);
    expect(apiClient.getUnwrapped).toHaveBeenCalledTimes(2);
  });

  it('gives up after the second failure and returns an empty schedule', async () => {
    vi.mocked(apiClient.getUnwrapped)
      .mockRejectedValueOnce(new ApiError(500, 'Internal server error'))
      .mockRejectedValueOnce(new ApiError(500, 'Internal server error'));

    const result = await fetchMentorSchedule({
      userId: '42',
      year: 2025,
      month: 12,
    });

    expect(result).toEqual({});
    expect(apiClient.getUnwrapped).toHaveBeenCalledTimes(2);
  });

  it('does not retry a 4xx or a request the caller cancelled', async () => {
    const ref = { userId: '42', year: 2025, month: 12 };
    vi.mocked(apiClient.getUnwrapped).mockRejectedValueOnce(
      new ApiError(400, 'Bad request')
    );
    await fetchMentorSchedule(ref);
    expect(apiClient.getUnwrapped).toHaveBeenCalledTimes(1);

    // Cancelled while waiting to retry: the month is no longer on screen.
    const controller = new AbortController();
    vi.mocked(apiClient.getUnwrapped).mockImplementationOnce(async () => {
      setTimeout(() => controller.abort(), 0);
      throw new ApiError(500, 'Internal server error');
    });
    expect(await fetchMentorSchedule(ref, controller.signal)).toEqual({});
    expect(apiClient.getUnwrapped).toHaveBeenCalledTimes(2);
  });

  it('swallows ApiError and returns empty object safely', async () => {
    const apiError = new ApiError(400, 'Custom error message');
    vi.mocked(apiClient.getUnwrapped).mockRejectedValueOnce(apiError);

    const result = await fetchMentorSchedule({
      userId: '42',
      year: 2025,
      month: 12,
    });

    expect(result).toEqual({});
  });

  it('swallows general Error and returns empty object safely', async () => {
    const generalError = new Error('Network error');
    vi.mocked(apiClient.getUnwrapped).mockRejectedValueOnce(generalError);

    const result = await fetchMentorSchedule({
      userId: '42',
      year: 2025,
      month: 12,
    });

    expect(result).toEqual({});
  });
});

describe('deleteMentorSchedule', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    vi.mocked(apiClient.delete).mockResolvedValue(null);
  });

  it('calls apiClient.delete with the correct URL', async () => {
    await deleteMentorSchedule({ userId: '42', scheduleId: '100' });
    expect(apiClient.delete).toHaveBeenCalledWith(
      '/v1/mentors/42/schedule/100'
    );
  });

  it('bubbles up ApiError unmodified', async () => {
    const apiError = new ApiError(404, 'Not Found');
    vi.mocked(apiClient.delete).mockRejectedValueOnce(apiError);

    await expect(
      deleteMentorSchedule({ userId: '42', scheduleId: '100' })
    ).rejects.toThrowError(apiError);
  });
});
