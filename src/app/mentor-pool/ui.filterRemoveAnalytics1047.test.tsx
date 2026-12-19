import {
  fireEvent,
  render as rtlRender,
  type RenderOptions,
  screen,
} from '@testing-library/react';
import { SessionContext, type SessionContextValue } from 'next-auth/react';
import React from 'react';
import { describe, expect, it, vi } from 'vitest';

import type { FilterOptions } from '@/components/filter/MentorFilterDropdown';

import MentorPoolUI from './ui';

vi.mock('next/navigation', async () => {
  const { navigationMockFactory } = await import('@/test/mocks/navigation');
  return navigationMockFactory();
});

const sessionValue = {
  data: null,
  status: 'unauthenticated',
  update: async () => null,
} as unknown as SessionContextValue;

const render = (ui: React.ReactElement, options?: RenderOptions) =>
  rtlRender(
    <SessionContext.Provider value={sessionValue}>
      {ui}
    </SessionContext.Provider>,
    options
  );

// X-Tracker #1047: the remove-badge X button only carries filter_type /
// filter_value when they come from the trusted catalog of their dimension.

const CATALOG: FilterOptions = {
  filter_skills: {
    name: '技能',
    options: [{ label: 'TypeScript', value: 'skill_typescript' }],
  },
  filter_topics: {
    name: '主題',
    options: [{ label: '職涯', value: 'career' }],
  },
  filter_industries: { name: '產業', options: [] },
};

const EMPTY_CATALOG: FilterOptions = {
  filter_skills: { name: '技能', options: [] },
  filter_topics: { name: '主題', options: [] },
  filter_industries: { name: '產業', options: [] },
};

const baseProps = {
  mentors: [],
  mentorCount: 0,
  isLoading: false,
  isReplacing: false,
  listStatus: 'empty' as const,
  onFilterChange: vi.fn(),
  onClearAll: vi.fn(),
  onScrollToBottom: vi.fn(async () => {}),
  onRetry: vi.fn(),
};

function removeButtons(): HTMLElement[] {
  return Array.from(
    document.querySelectorAll<HTMLElement>(
      '[data-analytics-click="mentor_pool_filter_remove"]'
    )
  );
}

describe('mentor_pool_filter_remove catalog validation (X-Tracker #1047)', () => {
  it('keeps filter_type and filter_value for a catalog code', () => {
    render(
      <MentorPoolUI
        {...baseProps}
        filterOptions={CATALOG}
        selectedFilters={{
          filter_skills: { name: '技能', value: 'skill_typescript' },
        }}
        onRemoveFilter={vi.fn()}
      />
    );
    const [button] = removeButtons();
    expect(button).toHaveAttribute(
      'data-analytics-param-filter-type',
      'filter_skills'
    );
    expect(button).toHaveAttribute(
      'data-analytics-param-filter-value',
      'skill_typescript'
    );
  });

  it('omits filter_value for URL free text but still removes the badge', () => {
    const onRemoveFilter = vi.fn();
    render(
      <MentorPoolUI
        {...baseProps}
        filterOptions={CATALOG}
        selectedFilters={{
          filter_skills: { name: '技能', value: '測試姓名甲' },
        }}
        onRemoveFilter={onRemoveFilter}
      />
    );
    const [button] = removeButtons();
    expect(button).toHaveAttribute(
      'data-analytics-param-filter-type',
      'filter_skills'
    );
    expect(button).not.toHaveAttribute('data-analytics-param-filter-value');

    fireEvent.click(button!);
    expect(onRemoveFilter).toHaveBeenCalledWith('filter_skills', '測試姓名甲');
  });

  it('omits filter_value for a code from another dimension', () => {
    render(
      <MentorPoolUI
        {...baseProps}
        filterOptions={CATALOG}
        selectedFilters={{
          filter_topics: { name: '主題', value: 'skill_typescript' },
        }}
        onRemoveFilter={vi.fn()}
      />
    );
    const [button] = removeButtons();
    expect(button).not.toHaveAttribute('data-analytics-param-filter-value');
  });

  it('omits filter_value while the catalog has not loaded', () => {
    render(
      <MentorPoolUI
        {...baseProps}
        filterOptions={EMPTY_CATALOG}
        selectedFilters={{
          filter_skills: { name: '技能', value: 'skill_typescript' },
        }}
        onRemoveFilter={vi.fn()}
      />
    );
    const [button] = removeButtons();
    expect(button).toBeDefined();
    expect(button).not.toHaveAttribute('data-analytics-param-filter-value');
  });

  it('omits both params for an unknown dimension key passed via activeFilterBadges', () => {
    render(
      <MentorPoolUI
        {...baseProps}
        filterOptions={CATALOG}
        selectedFilters={{}}
        activeFilterBadges={[
          {
            key: 'filter_names',
            name: '任意',
            value: 'skill_typescript',
            label: 'skill_typescript',
          },
        ]}
        onRemoveFilter={vi.fn()}
      />
    );
    const [button] = removeButtons();
    expect(button).toBeDefined();
    expect(button).not.toHaveAttribute('data-analytics-param-filter-type');
    expect(button).not.toHaveAttribute('data-analytics-param-filter-value');
  });

  it('never renders synthetic free text in any data-analytics attribute', () => {
    render(
      <MentorPoolUI
        {...baseProps}
        filterOptions={CATALOG}
        selectedFilters={{
          filter_skills: { name: '技能', value: '測試姓名甲,0900000000' },
        }}
        onRemoveFilter={vi.fn()}
      />
    );
    for (const button of removeButtons()) {
      for (const attr of Array.from(button.attributes)) {
        if (!attr.name.startsWith('data-analytics')) continue;
        expect(attr.value).not.toContain('測試姓名甲');
        expect(attr.value).not.toContain('0900000000');
      }
    }
    expect(
      screen.getAllByRole('button', { name: /移除「技能：/ })
    ).toHaveLength(2);
  });
});
