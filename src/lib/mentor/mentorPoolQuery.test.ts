import { fromAny } from '@total-typescript/shoehorn';
import { describe, expect, it } from 'vitest';

import {
  applyFilterDraftToParams,
  buildFilterApplyAnalyticsAttrs,
  buildHref,
  buildMentorFilterOptions,
  buildMentorPoolHref,
  clearAllConditions,
  clearFilterDraft,
  countActiveMentorPoolFilters,
  createFilterDraft,
  DEFAULT_MENTOR_FILTER_OPTIONS,
  deserializeMentorPoolQuery,
  draftToSelectFilters,
  getSearchPatternFromParams,
  hasAnyCondition,
  isUnfilteredMentorPoolQuery,
  MENTOR_POOL_FILTER_DIMENSIONS,
  type MentorPoolFilterDimension,
  normalizeFilterValue,
  normalizeMentorPoolQuery,
  parseFiltersFromParams,
  parseFilterTokens,
  parseMentorPoolQuery,
  projectMentorPoolDiscoveryState,
  removeFilterFromParams,
  resolveActiveFilterBadges,
  serializeMentorPoolQuery,
  setFilterDraftValue,
  setSearchPattern,
  setSelectedFiltersOnParams,
  toggleFilterToken,
  toMentorRequest,
  UNFILTERED_MENTOR_POOL_QUERY,
} from './mentorPoolQuery';

describe('mentorPoolQuery (#897)', () => {
  describe('getSearchPatternFromParams', () => {
    it('returns empty string when params is null or undefined', () => {
      expect(getSearchPatternFromParams(null)).toBe('');
      expect(getSearchPatternFromParams(undefined)).toBe('');
    });

    it('returns empty string when q is missing or whitespace-only', () => {
      expect(getSearchPatternFromParams(new URLSearchParams(''))).toBe('');
      expect(getSearchPatternFromParams('?q=%20%20')).toBe('');
    });

    it('returns trimmed q parameter value when present', () => {
      expect(
        getSearchPatternFromParams(new URLSearchParams('q=frontend'))
      ).toBe('frontend');
      expect(
        getSearchPatternFromParams('?q=%20UIUX%20%E8%A8%AD%E8%A8%88%20')
      ).toBe('UIUX 設計');
    });
  });

  describe('parseFilterTokens & normalizeFilterValue', () => {
    it('splits comma-separated tokens, trims whitespace, drops blanks, and deduplicates', () => {
      expect(parseFilterTokens(null)).toEqual([]);
      expect(parseFilterTokens('   ')).toEqual([]);
      expect(parseFilterTokens(' , , ')).toEqual([]);
      expect(
        parseFilterTokens(' skill_ts , skill_figma , skill_ts , ')
      ).toEqual(['skill_ts', 'skill_figma']);
    });

    it('normalizes multi-token values into sorted canonical strings and whitespace to undefined', () => {
      expect(normalizeFilterValue('   ')).toBeUndefined();
      expect(normalizeFilterValue(' , ')).toBeUndefined();
      expect(normalizeFilterValue(' skill_ts ')).toBe('skill_ts');
      expect(normalizeFilterValue('skill_ts, skill_figma, skill_ts')).toBe(
        'skill_figma,skill_ts'
      );
    });
  });

  describe('parseFiltersFromParams', () => {
    it('returns empty object when params is null, empty, or whitespace-only', () => {
      expect(parseFiltersFromParams(null)).toEqual({});
      expect(parseFiltersFromParams(new URLSearchParams(''))).toEqual({});
      expect(
        parseFiltersFromParams(
          new URLSearchParams('filter_skills=%20&filter_topics=%20,%20')
        )
      ).toEqual({});
    });

    it('parses known single and comma-separated filter keys and ignores unknown keys', () => {
      const params = new URLSearchParams(
        'filter_skills=react,%20typescript&filter_industries=tech&unknown_key=value'
      );
      expect(parseFiltersFromParams(params)).toEqual({
        filter_skills: { name: '技能', value: 'react,typescript' },
        filter_industries: { name: '產業', value: 'tech' },
      });
    });

    it('handles custom options lacking a key or meta gracefully', () => {
      const params = new URLSearchParams('custom_filter=val');
      expect(
        parseFiltersFromParams(params, { custom_filter: fromAny(undefined) })
      ).toEqual({});
    });
  });

  describe('hasAnyCondition', () => {
    it('returns false when params is null, empty, tracking-only, or whitespace-only', () => {
      expect(hasAnyCondition(null)).toBe(false);
      expect(hasAnyCondition(new URLSearchParams(''))).toBe(false);
      expect(hasAnyCondition('?utm_source=discord&fbclid=123')).toBe(false);
      expect(hasAnyCondition('?unknown_key=123')).toBe(false);
      expect(hasAnyCondition('?filter_topics=%20&q=%20')).toBe(false);
    });

    it('returns true when q, valid filter_*, or valid sort_by is present', () => {
      expect(hasAnyCondition(new URLSearchParams('q=john'))).toBe(true);
      expect(hasAnyCondition(new URLSearchParams('filter_topics=vue'))).toBe(
        true
      );
      expect(hasAnyCondition(new URLSearchParams('sort_by=popularity'))).toBe(
        true
      );
      expect(hasAnyCondition(new URLSearchParams('sort_by=invalid'))).toBe(
        false
      );
    });
  });

  describe('round-trip URL mutations and clearAllConditions', () => {
    it('round-trips q, multi-value filters, and sort_by through parseMentorPoolQuery and clearAllConditions', () => {
      let params = new URLSearchParams(
        'utm_source=newsletter&utm_campaign=q4&sort_by=popularity'
      );

      params = setSearchPattern(params, '  React  ');
      params = setSelectedFiltersOnParams(params, {
        filter_skills: {
          name: '技能',
          value: 'skill_typescript, skill_figma',
        },
        filter_topics: {
          name: '主題',
          value: '   ',
        },
      });

      expect(params.get('utm_source')).toBe('newsletter');
      expect(params.get('sort_by')).toBe('popularity');
      expect(params.get('filter_topics')).toBeNull();

      const parsed = parseMentorPoolQuery(params);
      expect(parsed).toEqual({
        search_pattern: 'React',
        filter_skills: 'skill_figma,skill_typescript',
        sort_by: 'popularity',
      });
      expect(toMentorRequest(parsed, { limit: 9 })).toEqual({
        search_pattern: 'React',
        filter_skills: 'skill_figma,skill_typescript',
        sort_by: 'popularity',
        limit: 9,
      });

      // Remove a single token from a comma-separated filter while keeping the rest
      params = removeFilterFromParams(
        params,
        'filter_skills',
        'skill_typescript'
      );
      expect(params.get('filter_skills')).toBe('skill_figma');
      expect(parseMentorPoolQuery(params)).toEqual({
        search_pattern: 'React',
        filter_skills: 'skill_figma',
        sort_by: 'popularity',
      });

      // Remove the final token -> deletes the filter key completely
      params = removeFilterFromParams(params, 'filter_skills', 'skill_figma');
      expect(params.has('filter_skills')).toBe(false);

      // Add a future/custom filter_* key as well and verify clearAllConditions strips ALL filter_*, q, and sort_by
      params.set('filter_skills', 'skill_figma');
      params.set('filter_seniority', 'senior');

      const cleared = clearAllConditions(params);
      expect(cleared.toString()).toBe('utm_source=newsletter&utm_campaign=q4');
      expect(parseMentorPoolQuery(cleared)).toBe(UNFILTERED_MENTOR_POOL_QUERY);
      expect(isUnfilteredMentorPoolQuery(parseMentorPoolQuery(cleared))).toBe(
        true
      );
    });

    it('clears q when setSearchPattern receives empty or whitespace string', () => {
      const base = new URLSearchParams('q=react&other=1');
      expect(setSearchPattern(base, '').toString()).toBe('other=1');
      expect(setSearchPattern(base, '   ').toString()).toBe('other=1');
    });

    it('removes entire filter key when removeFilterFromParams is called without a token value', () => {
      const base = new URLSearchParams(
        'q=hello&filter_skills=skill_a,skill_b&filter_topics=topic_a'
      );
      const res = removeFilterFromParams(base, 'filter_skills');
      expect(res.toString()).toBe('q=hello&filter_topics=topic_a');
    });

    it('handles null base across mutation helpers', () => {
      expect(setSearchPattern(null, 'react').toString()).toBe('q=react');
      expect(
        setSelectedFiltersOnParams(null, {
          filter_skills: { name: '技能', value: 'react' },
        }).toString()
      ).toBe('filter_skills=react');
      expect(removeFilterFromParams(null, 'filter_skills').toString()).toBe('');
      expect(clearAllConditions(null).toString()).toBe('');
    });
  });

  describe('utm_* invariance & canonical normalization', () => {
    it('normalizes utm_*, fbclid, gclid, and reordered params to identical MentorPoolQuery shapes and canonical serialized keys', () => {
      const fromUtm = parseMentorPoolQuery(
        '?utm_source=discord&utm_medium=social&filter_topics=topic_b&q=react&filter_skills=skill_b,skill_a'
      );
      const fromCleanReordered = parseMentorPoolQuery(
        '?filter_skills=skill_a,%20skill_b&q=react&filter_topics=topic_b&fbclid=xyz'
      );

      expect(fromUtm).toEqual(fromCleanReordered);
      expect(serializeMentorPoolQuery(fromUtm)).toBe(
        serializeMentorPoolQuery(fromCleanReordered)
      );
      expect(
        normalizeMentorPoolQuery({
          search_pattern: '   ',
          filter_skills: ' , ',
        })
      ).toBe(UNFILTERED_MENTOR_POOL_QUERY);
      expect(
        serializeMentorPoolQuery({
          search_pattern: '   ',
          filter_skills: ' , ',
        })
      ).toBe('');
      expect(deserializeMentorPoolQuery('')).toBe(UNFILTERED_MENTOR_POOL_QUERY);
    });

    it('percent-encodes delimiters in serializeMentorPoolQuery and round-trips via deserializeMentorPoolQuery without field collision', () => {
      const injected = { search_pattern: 'a&filter_skills=b' };
      const separate = { search_pattern: 'a', filter_skills: 'b' };

      const keyInjected = serializeMentorPoolQuery(injected);
      const keySeparate = serializeMentorPoolQuery(separate);

      expect(keyInjected).not.toBe(keySeparate);
      expect(deserializeMentorPoolQuery(keyInjected)).toEqual(injected);
      expect(deserializeMentorPoolQuery(keySeparate)).toEqual(separate);
    });

    it('counts deduplicated active filter tokens across skills, topics, and industries', () => {
      expect(countActiveMentorPoolFilters(null)).toBe(0);
      expect(countActiveMentorPoolFilters(UNFILTERED_MENTOR_POOL_QUERY)).toBe(
        0
      );
      expect(
        countActiveMentorPoolFilters({
          search_pattern: 'react',
          sort_by: 'popularity',
          filter_skills: ' , ',
        })
      ).toBe(0);
      expect(
        countActiveMentorPoolFilters({
          filter_skills: 'skill_ts, skill_react, skill_ts',
          filter_topics: 'topic_career',
          filter_industries: 'software_internet',
        })
      ).toBe(4);
    });
  });

  describe('resolveActiveFilterBadges', () => {
    const customOptions = {
      ...DEFAULT_MENTOR_FILTER_OPTIONS,
      filter_skills: {
        name: '技能',
        options: [
          { label: 'TypeScript', value: 'skill_typescript' },
          { label: 'Figma', value: 'skill_figma' },
        ],
      },
      filter_industries: {
        name: '產業',
        options: [{ label: '文化教育', value: 'culture_education' }],
      },
    };

    it('splits comma-separated tokens into localized badges and falls back to token when unknown', () => {
      const badges = resolveActiveFilterBadges(
        {
          filter_skills: {
            name: '技能',
            value: 'skill_typescript, skill_figma, unknown_skill',
          },
          filter_industries: {
            name: '產業',
            value: 'culture_education',
          },
        },
        customOptions
      );

      expect(badges).toEqual([
        {
          key: 'filter_skills',
          name: '技能',
          value: 'skill_typescript',
          label: 'TypeScript',
        },
        {
          key: 'filter_skills',
          name: '技能',
          value: 'skill_figma',
          label: 'Figma',
        },
        {
          key: 'filter_skills',
          name: '技能',
          value: 'unknown_skill',
          label: 'unknown_skill',
        },
        {
          key: 'filter_industries',
          name: '產業',
          value: 'culture_education',
          label: '文化教育',
        },
      ]);
    });

    it('omits empty and whitespace-only filter entries instead of producing blank badges', () => {
      const badges = resolveActiveFilterBadges(
        {
          filter_skills: { name: '技能', value: '   ' },
          filter_topics: { name: '主題', value: ' , , ' },
        },
        customOptions
      );

      expect(badges).toEqual([]);
    });
  });

  describe('buildMentorFilterOptions & buildMentorPoolHref', () => {
    it('projects TagCatalogsByBucket leaves and flat industry options while dropping empty subject_group entries', () => {
      const projected = buildMentorFilterOptions({
        have_skill: [
          {
            subject_group: 'group_fe',
            subject: '前端群組',
            language: 'zh_TW',
            leaves: [
              {
                tag_id: 1,
                subject_group: 'skill_react',
                subject: 'React',
                language: 'zh_TW',
              },
              {
                tag_id: 2,
                subject_group: '',
                subject: '無效標籤',
                language: 'zh_TW',
              },
            ],
          },
        ],
        have_topic: [
          {
            subject_group: 'group_career',
            subject: '職涯群組',
            language: 'zh_TW',
            leaves: [
              {
                tag_id: 3,
                subject_group: 'topic_resume',
                subject: '履歷健檢',
                language: 'zh_TW',
              },
            ],
          },
        ],
        industry: [{ subject_group: 'software_internet', subject: '軟體網路' }],
      });

      expect(projected.filter_skills.options).toEqual([
        { label: 'React', value: 'skill_react' },
      ]);
      expect(projected.filter_topics.options).toEqual([
        { label: '履歷健檢', value: 'topic_resume' },
      ]);
      expect(projected.filter_industries.options).toEqual([
        { label: '軟體網路', value: 'software_internet' },
      ]);
    });

    it('builds mentor-pool href with or without query string', () => {
      expect(buildMentorPoolHref(new URLSearchParams(''))).toBe('/mentor-pool');
      expect(buildHref(new URLSearchParams('q=hello'))).toBe(
        '/mentor-pool?q=hello'
      );
    });
  });

  describe('MENTOR_POOL_FILTER_DIMENSIONS & projectMentorPoolDiscoveryState (#976)', () => {
    const sampleCatalog = {
      have_skill: [
        {
          subject_group: 'group_fe',
          subject: '前端群組',
          language: 'zh_TW',
          leaves: [
            {
              tag_id: 1,
              subject_group: 'skill_ts',
              subject: 'TypeScript',
              language: 'zh_TW',
            },
            {
              tag_id: 2,
              subject_group: 'skill_react',
              subject: 'React',
              language: 'zh_TW',
            },
          ],
        },
      ],
      have_topic: [
        {
          subject_group: 'group_career',
          subject: '職涯群組',
          language: 'zh_TW',
          leaves: [
            {
              tag_id: 3,
              subject_group: 'topic_resume',
              subject: '履歷健檢',
              language: 'zh_TW',
            },
          ],
        },
      ],
      industry: [{ subject_group: 'software_internet', subject: '軟體網路' }],
    };

    it('declares filter_skills, filter_topics, and filter_industries in canonical UI order with prioritization flags', () => {
      expect(MENTOR_POOL_FILTER_DIMENSIONS.map((d) => d.key)).toEqual([
        'filter_skills',
        'filter_topics',
        'filter_industries',
      ]);
      expect(
        MENTOR_POOL_FILTER_DIMENSIONS.map((d) => ({
          key: d.key,
          name: d.name,
          prioritizeCardTags: d.prioritizeCardTags,
          sourceKind: d.optionSource.kind,
        }))
      ).toEqual([
        {
          key: 'filter_skills',
          name: '技能',
          prioritizeCardTags: true,
          sourceKind: 'catalog_leaves',
        },
        {
          key: 'filter_topics',
          name: '主題',
          prioritizeCardTags: true,
          sourceKind: 'catalog_leaves',
        },
        {
          key: 'filter_industries',
          name: '產業',
          prioritizeCardTags: false,
          sourceKind: 'catalog_flat',
        },
      ]);
    });

    it('projects unfiltered state in one pass when params are null or contain only utm_* tracking keys', () => {
      const state = projectMentorPoolDiscoveryState(
        '?utm_source=discord&fbclid=abc',
        sampleCatalog
      );

      expect(state.query).toBe(UNFILTERED_MENTOR_POOL_QUERY);
      expect(state.queryKey).toBe('');
      expect(state.searchQuery).toBe('');
      expect(state.hasConditions).toBe(false);
      expect(state.selectedFilters).toEqual({});
      expect(state.selectedTokensByKey).toEqual({
        filter_skills: [],
        filter_topics: [],
        filter_industries: [],
      });
      expect(state.activeBadges).toEqual([]);
      expect(state.prioritizedCardTagCodes.size).toBe(0);
      expect(state.filterOptions.filter_skills.options).toEqual([
        { label: 'TypeScript', value: 'skill_ts' },
        { label: 'React', value: 'skill_react' },
      ]);
    });

    it('projects canonical query, queryKey, selectedTokensByKey, activeBadges, and prioritizedCardTagCodes in one pass', () => {
      const state = projectMentorPoolDiscoveryState(
        '?utm_source=line&q=%20Frontend%20&filter_skills=skill_ts,%20skill_react,%20skill_ts&filter_topics=topic_resume,%20unknown_topic&filter_industries=software_internet&sort_by=popularity',
        sampleCatalog
      );

      expect(state.searchQuery).toBe('Frontend');
      expect(state.hasConditions).toBe(true);
      expect(state.query).toEqual({
        search_pattern: 'Frontend',
        filter_skills: 'skill_react,skill_ts',
        filter_topics: 'topic_resume,unknown_topic',
        filter_industries: 'software_internet',
        sort_by: 'popularity',
      });
      expect(state.queryKey).toBe(serializeMentorPoolQuery(state.query));
      expect(state.selectedTokensByKey).toEqual({
        filter_skills: ['skill_ts', 'skill_react'],
        filter_topics: ['topic_resume', 'unknown_topic'],
        filter_industries: ['software_internet'],
      });
      expect(state.selectedFilters).toEqual({
        filter_skills: { name: '技能', value: 'skill_ts,skill_react' },
        filter_topics: { name: '主題', value: 'topic_resume,unknown_topic' },
        filter_industries: { name: '產業', value: 'software_internet' },
      });
      expect(state.activeBadges).toEqual([
        {
          key: 'filter_skills',
          name: '技能',
          value: 'skill_ts',
          label: 'TypeScript',
        },
        {
          key: 'filter_skills',
          name: '技能',
          value: 'skill_react',
          label: 'React',
        },
        {
          key: 'filter_topics',
          name: '主題',
          value: 'topic_resume',
          label: '履歷健檢',
        },
        {
          key: 'filter_topics',
          name: '主題',
          value: 'unknown_topic',
          label: 'unknown_topic',
        },
        {
          key: 'filter_industries',
          name: '產業',
          value: 'software_internet',
          label: '軟體網路',
        },
      ]);
      // Only skills and topics have prioritizeCardTags: true; industry is excluded
      expect(Array.from(state.prioritizedCardTagCodes).sort()).toEqual([
        'skill_react',
        'skill_ts',
        'topic_resume',
        'unknown_topic',
      ]);
    });

    it('supports declarative static option sources for future dimensions (#839)', () => {
      const customDimensions: readonly MentorPoolFilterDimension[] = [
        ...MENTOR_POOL_FILTER_DIMENSIONS,
        {
          key: fromAny('filter_seniority'),
          name: '職級',
          optionSource: {
            kind: 'static',
            options: [
              { label: '資深 (Senior)', value: 'SENIOR' },
              { label: '專家 (Staff)', value: 'STAFF' },
            ],
          },
          prioritizeCardTags: false,
        },
      ];

      const state = projectMentorPoolDiscoveryState(
        '?filter_seniority=SENIOR',
        sampleCatalog,
        { dimensions: customDimensions }
      );

      expect(state.filterOptions.filter_seniority).toEqual({
        name: '職級',
        options: [
          { label: '資深 (Senior)', value: 'SENIOR' },
          { label: '專家 (Staff)', value: 'STAFF' },
        ],
      });
      expect(state.activeBadges).toEqual([
        {
          key: 'filter_seniority',
          name: '職級',
          value: 'SENIOR',
          label: '資深 (Senior)',
        },
      ]);
      expect(state.prioritizedCardTagCodes.size).toBe(0);
    });
  });

  describe('pure filter draft state transitions (#976)', () => {
    it('creates, updates, toggles, clears, converts, and applies filter drafts immutably', () => {
      const initial = createFilterDraft({
        filter_skills: { name: '技能', value: 'skill_ts, skill_react' },
        filter_topics: { name: '主題', value: '   ' },
      });
      expect(initial).toEqual({
        filter_skills: ['skill_ts', 'skill_react'],
      });

      const fromParams = createFilterDraft('?filter_industries=tech&q=fe');
      expect(fromParams).toEqual({
        filter_industries: ['tech'],
      });

      // Toggle off an existing token and toggle on a new token without mutating previous draft
      const toggled1 = toggleFilterToken(initial, 'filter_skills', 'skill_ts');
      expect(initial).toEqual({ filter_skills: ['skill_ts', 'skill_react'] });
      expect(toggled1).toEqual({ filter_skills: ['skill_react'] });

      const toggled2 = toggleFilterToken(
        toggled1,
        'filter_skills',
        'skill_react'
      );
      expect(toggled2).toEqual({});

      const toggled3 = toggleFilterToken(
        toggled2,
        'filter_topics',
        '  topic_career  '
      );
      expect(toggled3).toEqual({ filter_topics: ['topic_career'] });
      expect(toggleFilterToken(toggled3, 'filter_topics', '   ')).toBe(
        toggled3
      );

      // setFilterDraftValue replaces value or deletes empty entries
      const updated = setFilterDraftValue(
        toggled3,
        'filter_industries',
        'software_internet'
      );
      expect(updated).toEqual({
        filter_topics: ['topic_career'],
        filter_industries: ['software_internet'],
      });
      const clearedSingle = setFilterDraftValue(
        updated,
        'filter_topics',
        '   '
      );
      expect(clearedSingle).toEqual({
        filter_industries: ['software_internet'],
      });

      // Convert back to SelectFilters and apply to URLSearchParams preserving q, sort_by, and utm_*
      expect(draftToSelectFilters(updated)).toEqual({
        filter_topics: { name: '主題', value: 'topic_career' },
        filter_industries: { name: '產業', value: 'software_internet' },
      });

      const nextParams = applyFilterDraftToParams(
        'utm_source=discord&q=react&filter_skills=old_skill&sort_by=recent',
        updated
      );
      expect(nextParams.toString()).toBe(
        'utm_source=discord&q=react&sort_by=recent&filter_topics=topic_career&filter_industries=software_internet'
      );

      expect(clearFilterDraft()).toEqual({});
    });

    it('builds declarative GA4 analytics attributes for populated and cleared drafts', () => {
      expect(buildFilterApplyAnalyticsAttrs(clearFilterDraft())).toEqual({
        'data-analytics-click': 'mentor_pool_filter_apply',
        'data-analytics-event': 'mentor_pool_filter_apply',
        'data-analytics-feature': 'mentor_pool',
        'data-analytics-location': 'filter_dropdown',
        'data-analytics-param-filter-type': 'none',
        'data-analytics-param-filter-value': 'cleared',
      });

      const draft = setFilterDraftValue(
        createFilterDraft({
          filter_skills: { name: '技能', value: 'frontend' },
        }),
        'filter_topics',
        'career,resume'
      );
      expect(buildFilterApplyAnalyticsAttrs(draft)).toEqual({
        'data-analytics-click': 'mentor_pool_filter_apply',
        'data-analytics-event': 'mentor_pool_filter_apply',
        'data-analytics-feature': 'mentor_pool',
        'data-analytics-location': 'filter_dropdown',
        'data-analytics-param-filter-type': 'filter_skills,filter_topics',
        'data-analytics-param-filter-value': 'frontend,career,resume',
      });
    });
  });
});

/**
 * X-Tracker #1041: measure and pin the multi-value filter_type / filter_value
 * strings the dropdown 套用 sends. The send shape is unchanged (comma-joined,
 * flattened); BigQuery splits it. GA4 event parameter values cap at 100
 * characters.
 */
describe('mentor_pool_filter_apply multi-value contract (X-Tracker #1041)', () => {
  // Longest code per dimension in the production zh_TW tag catalog
  // (have_skill / have_topic leaves, industry), read 2026-12-19. The catalog
  // is not in this repo: re-measure when codes are added or renamed.
  const LONGEST_SKILL = 'stakeholder_management'; // 22
  const LONGEST_TOPIC = 'project_management_practice'; // 27
  const LONGEST_INDUSTRY = 'transportation_logistics_warehouse'; // 34
  const GA4_PARAM_VALUE_LIMIT = 100;

  const params = (draft: ReturnType<typeof createFilterDraft>) => {
    const attrs = buildFilterApplyAnalyticsAttrs(draft);
    return {
      type: attrs['data-analytics-param-filter-type'],
      value: attrs['data-analytics-param-filter-value'],
    };
  };

  it('the longest dropdown combination (one per dimension) stays within 100 characters', () => {
    let draft = createFilterDraft(null);
    draft = setFilterDraftValue(draft, 'filter_skills', LONGEST_SKILL);
    draft = setFilterDraftValue(draft, 'filter_topics', LONGEST_TOPIC);
    draft = setFilterDraftValue(draft, 'filter_industries', LONGEST_INDUSTRY);

    const { type, value } = params(draft);
    expect(type).toBe('filter_skills,filter_topics,filter_industries');
    expect(type).toHaveLength(45);
    expect(value).toBe(`${LONGEST_SKILL},${LONGEST_TOPIC},${LONGEST_INDUSTRY}`);
    expect(value).toHaveLength(85);
    expect(value.length).toBeLessThanOrEqual(GA4_PARAM_VALUE_LIMIT);
  });

  it('types follow the order the dimensions were chosen, not a fixed order', () => {
    let draft = createFilterDraft(null);
    draft = setFilterDraftValue(draft, 'filter_industries', LONGEST_INDUSTRY);
    draft = setFilterDraftValue(draft, 'filter_skills', LONGEST_SKILL);

    expect(params(draft)).toEqual({
      type: 'filter_industries,filter_skills',
      value: `${LONGEST_INDUSTRY},${LONGEST_SKILL}`,
    });
  });

  it('dimensions already in the URL come first; ones added in this dropdown follow in the order chosen', () => {
    let draft = createFilterDraft(`filter_skills=${LONGEST_SKILL}`);
    draft = setFilterDraftValue(draft, 'filter_industries', LONGEST_INDUSTRY);
    draft = setFilterDraftValue(draft, 'filter_topics', LONGEST_TOPIC);

    expect(params(draft)).toEqual({
      type: 'filter_skills,filter_industries,filter_topics',
      value: `${LONGEST_SKILL},${LONGEST_INDUSTRY},${LONGEST_TOPIC}`,
    });
  });

  it('several values in one dimension (only reachable from the URL) flatten, so values cannot be mapped back by position', () => {
    const draft = createFilterDraft(
      'filter_skills=stakeholder_management,frontend_development&filter_topics=project_management_practice'
    );
    expect(params(draft)).toEqual({
      type: 'filter_skills,filter_topics',
      // URL order within a dimension is kept (not sorted).
      value:
        'stakeholder_management,frontend_development,project_management_practice',
    });
  });

  it('a URL with several long values can exceed 100 characters (send shape unchanged)', () => {
    const draft = createFilterDraft(
      'filter_skills=stakeholder_management,frontend_development&filter_topics=project_management_practice,personal_brand_management&filter_industries=transportation_logistics_warehouse'
    );
    expect(params(draft).value).toHaveLength(132);
    expect(params(draft).value.length).toBeGreaterThan(GA4_PARAM_VALUE_LIMIT);
  });

  it('duplicate values in one dimension are sent once, not across dimensions; an empty apply sends none / cleared', () => {
    const draft = createFilterDraft(
      'filter_skills=stakeholder_management,stakeholder_management'
    );
    expect(params(draft)).toEqual({
      type: 'filter_skills',
      value: 'stakeholder_management',
    });
    // Not deduplicated across dimensions.
    expect(
      params(
        createFilterDraft('filter_skills=same_code&filter_topics=same_code')
      )
    ).toEqual({
      type: 'filter_skills,filter_topics',
      value: 'same_code,same_code',
    });
    expect(params(clearFilterDraft())).toEqual({
      type: 'none',
      value: 'cleared',
    });
  });
});
