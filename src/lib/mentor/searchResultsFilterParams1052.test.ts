import { describe, expect, it } from 'vitest';

import {
  buildSearchResultsFilterParams,
  type FilterOptions,
  GA4_EVENT_PARAM_VALUE_MAX_LENGTH,
} from './mentorPoolQuery';

// X-Tracker #1052: view_search_results / mentor_search_zero_results carry the
// active filter codes per dimension, catalog-validated and fail-closed.

const catalog: FilterOptions = {
  filter_skills: {
    name: '技能',
    options: [
      { label: 'React', value: 'skill_react' },
      { label: 'Go', value: 'skill_go' },
    ],
  },
  filter_topics: {
    name: '主題',
    options: [{ label: '轉職', value: 'topic_career' }],
  },
  filter_industries: {
    name: '產業',
    options: [{ label: '軟體', value: 'industry_software' }],
  },
};

describe('buildSearchResultsFilterParams (#1052)', () => {
  it('returns no params when no filter is active', () => {
    expect(buildSearchResultsFilterParams({}, catalog)).toEqual({});
    expect(
      buildSearchResultsFilterParams({ search_pattern: 'react' }, catalog)
    ).toEqual({});
  });

  it('sends a single catalog code for its dimension', () => {
    expect(
      buildSearchResultsFilterParams({ filter_skills: 'skill_react' }, catalog)
    ).toEqual({ filter_skills: 'skill_react' });
  });

  it('joins multiple codes with commas and keeps all three dimensions', () => {
    expect(
      buildSearchResultsFilterParams(
        {
          filter_skills: 'skill_react,skill_go',
          filter_topics: 'topic_career',
          filter_industries: 'industry_software',
        },
        catalog
      )
    ).toEqual({
      filter_skills: 'skill_react,skill_go',
      filter_topics: 'topic_career',
      filter_industries: 'industry_software',
    });
  });

  it('drops a whole dimension when any value is not in its catalog, keeping other dimensions', () => {
    expect(
      buildSearchResultsFilterParams(
        {
          filter_skills: 'skill_react,synthetic_free_text',
          filter_topics: 'topic_career',
        },
        catalog
      )
    ).toEqual({ filter_topics: 'topic_career' });
  });

  it('drops a code that belongs to a different dimension', () => {
    expect(
      buildSearchResultsFilterParams({ filter_topics: 'skill_react' }, catalog)
    ).toEqual({});
  });

  it('sends nothing when the catalog is empty or missing', () => {
    expect(
      buildSearchResultsFilterParams({ filter_skills: 'skill_react' }, {})
    ).toEqual({});
    expect(
      buildSearchResultsFilterParams({ filter_skills: 'skill_react' })
    ).toEqual({});
  });

  it('drops a dimension whose joined value exceeds the GA4 100-char limit', () => {
    const codes = Array.from({ length: 12 }, (_, i) => `skill_code_${i}`);
    const longCatalog: FilterOptions = {
      filter_skills: {
        name: '技能',
        options: codes.map((value) => ({ label: value, value })),
      },
    };
    const joined = codes.join(',');
    expect(joined.length).toBeGreaterThan(GA4_EVENT_PARAM_VALUE_MAX_LENGTH);
    expect(
      buildSearchResultsFilterParams({ filter_skills: joined }, longCatalog)
    ).toEqual({});

    const fits = codes.slice(0, 3).join(',');
    expect(
      buildSearchResultsFilterParams({ filter_skills: fits }, longCatalog)
    ).toEqual({ filter_skills: fits });
  });

  it('exposes the GA4 limit as 100', () => {
    expect(GA4_EVENT_PARAM_VALUE_MAX_LENGTH).toBe(100);
  });
});
