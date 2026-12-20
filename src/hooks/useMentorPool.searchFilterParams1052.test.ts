import { renderHook, waitFor } from '@testing-library/react';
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

// X-Tracker #1052: search result events carry the applied filter codes.

const mockTrackEvent = vi.mocked(trackEvent);
const mockFetchMentors = vi.mocked(fetchMentors);

const mentor = {
  user_id: 1,
  name: 'Synthetic Mentor',
  have_skill: ['skill_react'],
  have_topic: [],
} as unknown as MentorType;

function renderPool(rawQuery: MentorPoolQuery, mentors: MentorType[]) {
  mockFetchMentors.mockResolvedValue({ mentors, nextCursor: null });
  const query = normalizeMentorPoolQuery(rawQuery);
  return renderHook(() =>
    useMentorPool({
      initialMentors: mentors,
      initialMentorCount: mentors.length,
      query,
      queryKey: serializeMentorPoolQuery(query),
    })
  );
}

function eventCall(name: string) {
  return mockTrackEvent.mock.calls.find(([event]) => event.name === name)?.[0];
}

describe('useMentorPool search result filter params (#1052)', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mentorPoolReadModel.clear();
  });

  it('adds the applied filter codes to view_search_results, keeping existing params', async () => {
    renderPool(
      { filter_skills: 'skill_react', filter_topics: 'topic_career' },
      [mentor]
    );

    await waitFor(() => expect(eventCall('view_search_results')).toBeTruthy());
    const metadata = eventCall('view_search_results')?.metadata;
    expect(metadata).toEqual(
      expect.objectContaining({
        has_keyword: false,
        active_filter_count: 2,
        filter_skills: 'skill_react',
        filter_topics: 'topic_career',
      })
    );
    expect(metadata).toHaveProperty('result_count');
    expect(metadata).not.toHaveProperty('filter_industries');
  });

  it('adds the same params to mentor_search_zero_results', async () => {
    renderPool({ filter_skills: 'skill_react' }, []);

    await waitFor(() =>
      expect(eventCall('mentor_search_zero_results')).toBeTruthy()
    );
    expect(eventCall('mentor_search_zero_results')?.metadata).toEqual({
      has_keyword: false,
      active_filter_count: 1,
      filter_skills: 'skill_react',
    });
  });

  it('keeps codes outside any catalog so analysis sees what was applied', async () => {
    renderPool({ filter_skills: 'legacy_code' }, [mentor]);

    await waitFor(() => expect(eventCall('view_search_results')).toBeTruthy());
    expect(eventCall('view_search_results')?.metadata?.filter_skills).toBe(
      'legacy_code'
    );
  });

  it('sends view_search_results only once per query across rerenders', async () => {
    const { rerender } = renderPool({ filter_skills: 'skill_react' }, [mentor]);

    await waitFor(() => expect(eventCall('view_search_results')).toBeTruthy());
    rerender();
    await new Promise((resolve) => setTimeout(resolve, 20));

    expect(
      mockTrackEvent.mock.calls.filter(
        ([event]) => event.name === 'view_search_results'
      )
    ).toHaveLength(1);
  });
});
