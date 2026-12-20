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
  type FilterOptions,
  type MentorPoolQuery,
  normalizeMentorPoolQuery,
  serializeMentorPoolQuery,
} from '@/lib/mentor/mentorPoolQuery';
import { mentorPoolReadModel } from '@/lib/mentor/mentorPoolReadModel';
import { fetchMentors } from '@/services/search-mentor/mentors';
import type { MentorType } from '@/types/mentor';

import { useMentorPool } from './useMentorPool';

// X-Tracker #1052: search result events carry catalog-validated filter codes.

const mockTrackEvent = vi.mocked(trackEvent);
const mockFetchMentors = vi.mocked(fetchMentors);

const catalog: FilterOptions = {
  filter_skills: {
    name: '技能',
    options: [{ label: 'React', value: 'skill_react' }],
  },
  filter_topics: {
    name: '主題',
    options: [{ label: '轉職', value: 'topic_career' }],
  },
  filter_industries: { name: '產業', options: [] },
};

const mentor = {
  user_id: 1,
  name: 'Synthetic Mentor',
  have_skill: ['skill_react'],
  have_topic: [],
} as unknown as MentorType;

function renderPool(
  rawQuery: MentorPoolQuery,
  mentors: MentorType[],
  filterOptions?: FilterOptions
) {
  mockFetchMentors.mockResolvedValue({ mentors, nextCursor: null });
  const query = normalizeMentorPoolQuery(rawQuery);
  return renderHook(() =>
    useMentorPool({
      initialMentors: mentors,
      initialMentorCount: mentors.length,
      query,
      queryKey: serializeMentorPoolQuery(query),
      filterOptions,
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

  it('adds catalog filter codes to view_search_results', async () => {
    renderPool(
      { filter_skills: 'skill_react', filter_topics: 'topic_career' },
      [mentor],
      catalog
    );

    await waitFor(() => expect(eventCall('view_search_results')).toBeTruthy());
    expect(eventCall('view_search_results')?.metadata).toEqual(
      expect.objectContaining({
        has_keyword: false,
        active_filter_count: 2,
        filter_skills: 'skill_react',
        filter_topics: 'topic_career',
      })
    );
    expect(eventCall('view_search_results')?.metadata).not.toHaveProperty(
      'filter_industries'
    );
  });

  it('adds the same params to mentor_search_zero_results', async () => {
    renderPool({ filter_skills: 'skill_react' }, [], catalog);

    await waitFor(() =>
      expect(eventCall('mentor_search_zero_results')).toBeTruthy()
    );
    expect(eventCall('mentor_search_zero_results')?.metadata).toEqual({
      has_keyword: false,
      active_filter_count: 1,
      filter_skills: 'skill_react',
    });
  });

  it('omits a dimension with a non-catalog value but still sends the event', async () => {
    renderPool(
      { filter_skills: 'synthetic_free_text', filter_topics: 'topic_career' },
      [mentor],
      catalog
    );

    await waitFor(() => expect(eventCall('view_search_results')).toBeTruthy());
    const metadata = eventCall('view_search_results')?.metadata ?? {};
    expect(metadata).not.toHaveProperty('filter_skills');
    expect(metadata.filter_topics).toBe('topic_career');
    expect(metadata.active_filter_count).toBe(2);
  });

  it('sends no filter params when no catalog is provided', async () => {
    renderPool({ filter_skills: 'skill_react' }, [mentor]);

    await waitFor(() => expect(eventCall('view_search_results')).toBeTruthy());
    expect(eventCall('view_search_results')?.metadata).not.toHaveProperty(
      'filter_skills'
    );
  });

  it('sends view_search_results only once per query even if the catalog object changes', async () => {
    const query = normalizeMentorPoolQuery({ filter_skills: 'skill_react' });
    const queryKey = serializeMentorPoolQuery(query);
    mockFetchMentors.mockResolvedValue({ mentors: [mentor], nextCursor: null });
    const { rerender } = renderHook(
      ({ options }: { options: FilterOptions }) =>
        useMentorPool({
          initialMentors: [mentor],
          initialMentorCount: 1,
          query,
          queryKey,
          filterOptions: options,
        }),
      { initialProps: { options: catalog } }
    );

    await waitFor(() => expect(eventCall('view_search_results')).toBeTruthy());
    rerender({ options: { ...catalog } });
    await new Promise((resolve) => setTimeout(resolve, 20));

    expect(
      mockTrackEvent.mock.calls.filter(
        ([event]) => event.name === 'view_search_results'
      )
    ).toHaveLength(1);
  });
});
