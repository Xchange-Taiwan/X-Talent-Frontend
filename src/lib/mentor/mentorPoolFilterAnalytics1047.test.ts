import { describe, expect, it } from 'vitest';

import {
  buildFilterApplyAnalyticsAttrs,
  createFilterDraft,
  type FilterOptions,
  isCatalogFilterValue,
  isKnownFilterDimension,
  setFilterDraftValue,
} from './mentorPoolQuery';

// X-Tracker #1047: arbitrary URL filter values must never reach GA. Only codes
// that belong to the trusted catalog of their own dimension are sent.

const CATALOG: FilterOptions = {
  filter_skills: {
    name: '技能',
    options: [
      { label: '前端', value: 'frontend' },
      { label: '利害關係人管理', value: 'stakeholder_management' },
    ],
  },
  filter_topics: {
    name: '主題',
    options: [
      { label: '職涯', value: 'career' },
      { label: '履歷', value: 'resume' },
    ],
  },
  filter_industries: {
    name: '產業',
    options: [{ label: '軟體', value: 'software_internet' }],
  },
};

const EMPTY_CATALOG: FilterOptions = {
  filter_skills: { name: '技能', options: [] },
  filter_topics: { name: '主題', options: [] },
  filter_industries: { name: '產業', options: [] },
};

const SYNTHETIC_NAME = '測試姓名甲';
const SYNTHETIC_PHONE = '0900000000';

function filterParams(
  attrs: ReturnType<typeof buildFilterApplyAnalyticsAttrs>
) {
  return {
    type: attrs['data-analytics-param-filter-type'],
    value: attrs['data-analytics-param-filter-value'],
  };
}

describe('isKnownFilterDimension (X-Tracker #1047)', () => {
  it('accepts only the registered dimension keys', () => {
    expect(isKnownFilterDimension('filter_skills')).toBe(true);
    expect(isKnownFilterDimension('filter_topics')).toBe(true);
    expect(isKnownFilterDimension('filter_industries')).toBe(true);
    expect(isKnownFilterDimension('filter_names')).toBe(false);
    expect(isKnownFilterDimension('FILTER_SKILLS')).toBe(false);
    expect(isKnownFilterDimension('')).toBe(false);
  });
});

describe('isCatalogFilterValue (X-Tracker #1047)', () => {
  it('accepts a code only within its own dimension catalog', () => {
    expect(isCatalogFilterValue(CATALOG, 'filter_skills', 'frontend')).toBe(
      true
    );
    expect(isCatalogFilterValue(CATALOG, 'filter_topics', 'frontend')).toBe(
      false
    );
  });

  it('rejects free text, unknown dimensions, empty and missing catalogs', () => {
    expect(isCatalogFilterValue(CATALOG, 'filter_skills', SYNTHETIC_NAME)).toBe(
      false
    );
    expect(isCatalogFilterValue(CATALOG, 'filter_names', 'frontend')).toBe(
      false
    );
    expect(
      isCatalogFilterValue(EMPTY_CATALOG, 'filter_skills', 'frontend')
    ).toBe(false);
    expect(isCatalogFilterValue(undefined, 'filter_skills', 'frontend')).toBe(
      false
    );
  });
});

describe('buildFilterApplyAnalyticsAttrs catalog validation (X-Tracker #1047)', () => {
  it('keeps the comma-joined value and insertion order when every code is in its catalog', () => {
    const draft = setFilterDraftValue(
      createFilterDraft({ filter_topics: { name: '主題', value: 'resume' } }),
      'filter_skills',
      'frontend'
    );
    expect(
      filterParams(buildFilterApplyAnalyticsAttrs(draft, CATALOG))
    ).toEqual({
      type: 'filter_topics,filter_skills',
      value: 'resume,frontend',
    });
  });

  it('keeps URL multi-values in their original order when all are valid', () => {
    const draft = createFilterDraft(
      new URLSearchParams('filter_topics=resume,career')
    );
    expect(
      filterParams(buildFilterApplyAnalyticsAttrs(draft, CATALOG))
    ).toEqual({ type: 'filter_topics', value: 'resume,career' });
  });

  it('omits filter_value for free text from the URL (synthetic name and phone)', () => {
    const draft = createFilterDraft(
      new URLSearchParams(
        `filter_skills=${encodeURIComponent(`${SYNTHETIC_NAME},${SYNTHETIC_PHONE}`)}`
      )
    );
    expect(
      filterParams(buildFilterApplyAnalyticsAttrs(draft, CATALOG))
    ).toEqual({ type: 'filter_skills', value: undefined });
  });

  it('omits the whole filter_value when valid and invalid codes are mixed', () => {
    const draft = createFilterDraft(
      new URLSearchParams(`filter_skills=frontend,${SYNTHETIC_PHONE}`)
    );
    expect(
      filterParams(buildFilterApplyAnalyticsAttrs(draft, CATALOG))
    ).toEqual({ type: 'filter_skills', value: undefined });
  });

  it('omits filter_value when a code belongs to another dimension', () => {
    const draft = createFilterDraft(
      new URLSearchParams('filter_topics=frontend')
    );
    expect(
      filterParams(buildFilterApplyAnalyticsAttrs(draft, CATALOG))
    ).toEqual({ type: 'filter_topics', value: undefined });
  });

  it('fails closed while the catalog is empty or not passed', () => {
    const draft = createFilterDraft(
      new URLSearchParams('filter_skills=frontend')
    );
    expect(
      filterParams(buildFilterApplyAnalyticsAttrs(draft, EMPTY_CATALOG))
    ).toEqual({ type: 'filter_skills', value: undefined });
    expect(filterParams(buildFilterApplyAnalyticsAttrs(draft))).toEqual({
      type: 'filter_skills',
      value: undefined,
    });
  });

  it('sends the value again once the catalog has loaded', () => {
    const draft = createFilterDraft(
      new URLSearchParams('filter_skills=frontend')
    );
    expect(
      filterParams(buildFilterApplyAnalyticsAttrs(draft, EMPTY_CATALOG)).value
    ).toBeUndefined();
    expect(
      filterParams(buildFilterApplyAnalyticsAttrs(draft, CATALOG)).value
    ).toBe('frontend');
  });

  it('drops unknown dimension keys from filter_type and omits filter_value', () => {
    const draft = createFilterDraft({
      filter_skills: { name: '技能', value: 'frontend' },
      filter_names: { name: '任意', value: SYNTHETIC_NAME },
    });
    expect(
      filterParams(buildFilterApplyAnalyticsAttrs(draft, CATALOG))
    ).toEqual({ type: 'filter_skills', value: undefined });
  });

  it('sends neither param (not none/cleared) when only unknown dimensions are present', () => {
    const draft = createFilterDraft({
      filter_names: { name: '任意', value: SYNTHETIC_NAME },
    });
    expect(
      filterParams(buildFilterApplyAnalyticsAttrs(draft, CATALOG))
    ).toEqual({ type: undefined, value: undefined });
  });

  it('still sends none/cleared for a truly empty apply, with or without a catalog', () => {
    const empty = createFilterDraft(null);
    expect(
      filterParams(buildFilterApplyAnalyticsAttrs(empty, CATALOG))
    ).toEqual({ type: 'none', value: 'cleared' });
    expect(filterParams(buildFilterApplyAnalyticsAttrs(empty))).toEqual({
      type: 'none',
      value: 'cleared',
    });
  });

  it('keeps the static event attributes in every case', () => {
    const draft = createFilterDraft(
      new URLSearchParams(`filter_skills=${SYNTHETIC_PHONE}`)
    );
    expect(buildFilterApplyAnalyticsAttrs(draft, CATALOG)).toMatchObject({
      'data-analytics-click': 'mentor_pool_filter_apply',
      'data-analytics-event': 'mentor_pool_filter_apply',
      'data-analytics-feature': 'mentor_pool',
      'data-analytics-location': 'filter_dropdown',
    });
  });
});
