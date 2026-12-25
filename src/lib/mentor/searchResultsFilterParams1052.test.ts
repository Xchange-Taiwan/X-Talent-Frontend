import { describe, expect, it } from 'vitest';

import {
  buildSearchResultsFilterParams,
  GA4_EVENT_PARAM_VALUE_MAX_LENGTH,
} from './mentorPoolQuery';

// X-Tracker #1052: view_search_results / mentor_search_zero_results carry the
// active filter codes per dimension exactly as applied (no catalog filtering),
// truncated on a comma boundary to fit the GA4 100-char value limit.

describe('buildSearchResultsFilterParams (#1052)', () => {
  it('returns no params when no filter is active', () => {
    expect(buildSearchResultsFilterParams({})).toEqual({});
    expect(buildSearchResultsFilterParams({ search_pattern: 'react' })).toEqual(
      {}
    );
  });

  it('sends a single code for its dimension', () => {
    expect(
      buildSearchResultsFilterParams({ filter_skills: 'skill_react' })
    ).toEqual({ filter_skills: 'skill_react' });
  });

  it('joins multiple codes with commas and keeps all three dimensions', () => {
    expect(
      buildSearchResultsFilterParams({
        filter_skills: 'skill_react,skill_go',
        filter_topics: 'topic_career',
        filter_industries: 'industry_software',
      })
    ).toEqual({
      filter_skills: 'skill_react,skill_go',
      filter_topics: 'topic_career',
      filter_industries: 'industry_software',
    });
  });

  it('keeps values that are not in any catalog, as the product applies them', () => {
    expect(
      buildSearchResultsFilterParams({
        filter_skills: 'skill_react,legacy_code',
      })
    ).toEqual({ filter_skills: 'skill_react,legacy_code' });
  });

  it('truncates on a comma boundary to at most 100 chars without a partial code', () => {
    const codes = Array.from({ length: 12 }, (_, i) => `skill_code_${i}`);
    const joined = codes.join(',');
    expect(joined.length).toBeGreaterThan(GA4_EVENT_PARAM_VALUE_MAX_LENGTH);

    const value = buildSearchResultsFilterParams({ filter_skills: joined })
      .filter_skills as string;

    expect(value.length).toBeLessThanOrEqual(GA4_EVENT_PARAM_VALUE_MAX_LENGTH);
    expect(joined.startsWith(value)).toBe(true);
    expect(value.split(',').every((code) => codes.includes(code))).toBe(true);
    // greedy: the next whole code would not fit
    const next = codes[value.split(',').length];
    expect(`${value},${next}`.length).toBeGreaterThan(
      GA4_EVENT_PARAM_VALUE_MAX_LENGTH
    );
  });

  it('keeps a value of exactly 100 chars untouched', () => {
    const exact = `${'a'.repeat(49)},${'b'.repeat(50)}`;
    expect(exact.length).toBe(100);
    expect(buildSearchResultsFilterParams({ filter_topics: exact })).toEqual({
      filter_topics: exact,
    });
  });

  it('omits a dimension whose first code alone exceeds 100 chars', () => {
    expect(
      buildSearchResultsFilterParams({
        filter_skills: `${'x'.repeat(101)},skill_react`,
        filter_topics: 'topic_career',
      })
    ).toEqual({ filter_topics: 'topic_career' });
  });

  it('exposes the GA4 limit as 100', () => {
    expect(GA4_EVENT_PARAM_VALUE_MAX_LENGTH).toBe(100);
  });
});
