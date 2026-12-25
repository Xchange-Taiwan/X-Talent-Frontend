import { act, renderHook, waitFor } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';

vi.mock('next/navigation', async () => {
  const { navigationMockFactory } = await import('@/test/mocks/navigation');
  return navigationMockFactory();
});

vi.mock('@/components/ui/use-toast', async () => {
  const { useToastMockFactory } = await import('@/test/mocks/useToast');
  return useToastMockFactory();
});

vi.mock('@/services/search-mentor/mentors', () => ({
  fetchMentors: vi.fn(),
}));

vi.mock('@/lib/analytics', () => ({
  trackEvent: vi.fn(),
}));

import { trackEvent } from '@/lib/analytics';
import {
  type MentorPoolQuery,
  normalizeMentorPoolQuery,
  serializeMentorPoolQuery,
} from '@/lib/mentor/mentorPoolQuery';
import { mentorPoolReadModel } from '@/lib/mentor/mentorPoolReadModel';
import { fetchMentors } from '@/services/search-mentor/mentors';
import type { MentorType } from '@/types/mentor';

import { useMentorPool } from './useMentorPool';

// X-Tracker #1056: one mentor_pool_load_more per batch that actually grows the list.

const mockTrackEvent = vi.mocked(trackEvent);
const mockFetchMentors = vi.mocked(fetchMentors);

function mentors(from: number, count: number): MentorType[] {
  return Array.from(
    { length: count },
    (_, i) =>
      ({
        user_id: from + i,
        name: 'Synthetic Mentor',
        have_skill: [],
        have_topic: [],
      }) as unknown as MentorType
  );
}

function renderPool(rawQuery: MentorPoolQuery = {}, initialMentorCount = 9) {
  const query = normalizeMentorPoolQuery(rawQuery);
  return renderHook(() =>
    useMentorPool({
      initialMentors: mentors(1, 9),
      initialNextCursor: 'cursor-1',
      initialMentorCount,
      query,
      queryKey: serializeMentorPoolQuery(query),
    })
  );
}

function loadMoreCalls() {
  return mockTrackEvent.mock.calls.filter(
    ([event]) => event.name === 'mentor_pool_load_more'
  );
}

describe('useMentorPool load more analytics (#1056)', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mentorPoolReadModel.clear();
  });

  it('sends one event with the loaded count after a batch appends', async () => {
    mockFetchMentors.mockResolvedValue({
      mentors: mentors(10, 9),
      nextCursor: 'cursor-2',
    });
    const { result } = renderPool();

    await act(async () => {
      await result.current.handleScrollToBottom();
    });

    expect(loadMoreCalls()).toHaveLength(1);
    expect(loadMoreCalls()[0][0]).toEqual({
      name: 'mentor_pool_load_more',
      feature: 'mentor_pool',
      metadata: {
        loaded_count: 18,
        has_keyword: false,
        active_filter_count: 0,
      },
    });
  });

  it('carries the active filter count', async () => {
    mockFetchMentors
      .mockResolvedValueOnce({ mentors: mentors(1, 9), nextCursor: 'cursor-1' })
      .mockResolvedValue({ mentors: mentors(10, 3), nextCursor: null });
    const { result } = renderPool({
      filter_skills: 'skill_react',
      filter_topics: 'topic_career',
    });
    await waitFor(() => expect(result.current.mentors).toHaveLength(9));
    await waitFor(() => expect(result.current.isLoading).toBe(false));

    await act(async () => {
      await result.current.handleScrollToBottom();
    });

    expect(loadMoreCalls()).toHaveLength(1);
    expect(loadMoreCalls()[0][0].metadata).toEqual({
      loaded_count: 12,
      has_keyword: false,
      active_filter_count: 2,
    });
  });

  it('sends nothing when the batch fails', async () => {
    mockFetchMentors.mockRejectedValue(new Error('network'));
    const { result } = renderPool();

    await act(async () => {
      await result.current.handleScrollToBottom();
    });

    expect(loadMoreCalls()).toHaveLength(0);
  });

  it('sends nothing when the batch only repeats mentors already shown', async () => {
    mockFetchMentors.mockResolvedValue({
      mentors: mentors(1, 9),
      nextCursor: 'cursor-2',
    });
    const { result } = renderPool();

    await act(async () => {
      await result.current.handleScrollToBottom();
    });

    expect(loadMoreCalls()).toHaveLength(0);
  });

  it('sends one event when the bottom is hit twice for the same batch', async () => {
    mockFetchMentors.mockResolvedValue({
      mentors: mentors(10, 9),
      nextCursor: 'cursor-2',
    });
    const { result } = renderPool();

    await act(async () => {
      await Promise.all([
        result.current.handleScrollToBottom(),
        result.current.handleScrollToBottom(),
      ]);
    });

    expect(loadMoreCalls()).toHaveLength(1);
  });

  it('counts the mentors on screen, not the total result count', async () => {
    mockFetchMentors.mockResolvedValue({
      mentors: mentors(10, 9),
      nextCursor: 'cursor-2',
    });
    const { result } = renderPool({}, 40);

    await act(async () => {
      await result.current.handleScrollToBottom();
    });

    expect(loadMoreCalls()[0][0].metadata?.loaded_count).toBe(18);
  });

  it('sends nothing when an earlier callback loads a batch of repeats', async () => {
    mockFetchMentors
      .mockResolvedValueOnce({
        mentors: mentors(10, 9),
        nextCursor: 'cursor-2',
      })
      .mockResolvedValueOnce({
        mentors: mentors(10, 9),
        nextCursor: 'cursor-3',
      });
    const { result } = renderPool();
    const staleHandleScrollToBottom = result.current.handleScrollToBottom;

    await act(async () => {
      await result.current.handleScrollToBottom();
    });
    expect(result.current.mentors).toHaveLength(18);

    await act(async () => {
      await staleHandleScrollToBottom();
    });

    expect(mockFetchMentors).toHaveBeenCalledTimes(2);
    expect(loadMoreCalls()).toHaveLength(1);
  });
});
