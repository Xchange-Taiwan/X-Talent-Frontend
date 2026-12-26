import {
  render as rtlRender,
  type RenderOptions,
  screen,
} from '@testing-library/react';
import { fromPartial } from '@total-typescript/shoehorn';
import { SessionContext, type SessionContextValue } from 'next-auth/react';
import React from 'react';
import { describe, expect, it, vi } from 'vitest';

const defaultGuestSession: SessionContextValue = {
  data: null,
  status: 'unauthenticated',
  update: vi.fn(),
};

function DefaultGuestWrapper({ children }: { children: React.ReactNode }) {
  return (
    <SessionContext.Provider value={defaultGuestSession}>
      {children}
    </SessionContext.Provider>
  );
}

const render = (ui: React.ReactElement, options?: RenderOptions) =>
  rtlRender(ui, { wrapper: DefaultGuestWrapper, ...options });

import avatarImage from '@/assets/default-avatar.png';
import { buildMentorCardTags } from '@/lib/mentor/mentorCardModel';
import type { MentorType } from '@/types/mentor';

import { MentorCardList } from './index';

function makeMentor(
  userId: number,
  overrides: Partial<MentorType> = {}
): MentorType {
  return fromPartial<MentorType>({
    user_id: userId,
    name: `Mentor ${userId}`,
    avatar: avatarImage,
    job_title: 'Senior Engineer',
    company: 'Acme',
    years_of_experience: 'THREE_TO_FIVE',
    location: 'TWN',
    personal_statement: '',
    about: '專注於前端架構與職涯輔導。',
    seniority_level: 'SENIOR',
    industry: 'software_internet',
    want_position: [],
    want_skill: [],
    want_topic: [],
    have_topic: ['topic_career', 'topic_system_design'],
    have_skill: ['skill_figma', 'skill_typescript'],
    updated_at: '2026-11-14T00:00:00Z',
    ...overrides,
  });
}

const labelMap = new Map<string, string>([
  ['topic_career', '職涯諮詢'],
  ['topic_system_design', '系統設計'],
  ['topic_react', 'React'],
  ['skill_react', 'React'],
  ['skill_figma', 'Figma'],
  ['skill_typescript', 'TypeScript'],
]);

describe('buildMentorCardTags (#886)', () => {
  it('prioritizes active filter_topics and filter_skills by raw subject_group code before resolving localized labels', () => {
    const tags = buildMentorCardTags(
      {
        have_topic: ['topic_career', 'topic_system_design'],
        have_skill: ['skill_figma', 'skill_typescript'],
      },
      new Set(['skill_typescript']),
      labelMap
    );

    expect(tags).toEqual(['TypeScript', '職涯諮詢', '系統設計', 'Figma']);
  });

  it('deduplicates distinct raw codes across have_topic and have_skill that resolve to the same localized label', () => {
    const tags = buildMentorCardTags(
      {
        have_topic: ['topic_career', 'topic_react'],
        have_skill: ['skill_react', 'skill_typescript'],
      },
      new Set(['skill_react']),
      labelMap
    );

    expect(tags).toEqual(['React', '職涯諮詢', 'TypeScript']);
  });

  it('does not match localized label strings when prioritizedCodes holds raw subject_group codes', () => {
    const tags = buildMentorCardTags(
      {
        have_topic: ['topic_career'],
        have_skill: ['skill_figma', 'skill_typescript'],
      },
      new Set(['Figma']),
      labelMap
    );

    expect(tags).toEqual(['職涯諮詢', 'Figma', 'TypeScript']);
  });

  it('falls back to raw subject_group code when labelMap misses an entry', () => {
    const tags = buildMentorCardTags(
      {
        have_topic: ['topic_career'],
        have_skill: ['unknown_custom_skill'],
      },
      new Set(['unknown_custom_skill']),
      labelMap
    );

    expect(tags).toEqual(['unknown_custom_skill', '職涯諮詢']);
  });
});

describe('MentorCardList responsive grid (#1065)', () => {
  it('lets the grid shrink with the viewport instead of forcing its content width', () => {
    render(
      <MentorCardList
        mentors={[makeMentor(1), makeMentor(2)]}
        onScrollToBottom={vi.fn(async () => {})}
      />
    );

    const card = screen.getAllByRole('article')[0];
    const grid = card.parentElement;

    expect(grid).not.toHaveClass('min-w-max');
    expect(grid).toHaveClass(
      'w-full',
      'grid-cols-1',
      'justify-items-center',
      'md:grid-cols-2',
      'md:max-w-[846px]',
      'xl:grid-cols-3',
      'xl:max-w-[1279px]'
    );
    expect(card).toHaveClass('w-full', 'max-w-[334px]', 'md:max-w-[413px]');
    expect(card).not.toHaveClass('w-[334px]');
  });
});

describe('MentorCardList (#886, #896, #976)', () => {
  it('consumes pre-projected prioritizedCardTagCodes directly and renders localized labels', () => {
    const mentor = makeMentor(1, {
      have_topic: ['topic_career'],
      have_skill: ['skill_figma', 'skill_typescript'],
    });

    render(
      <MentorCardList
        mentors={[mentor]}
        onScrollToBottom={vi.fn(async () => {})}
        labelMap={labelMap}
        prioritizedCardTagCodes={new Set(['skill_typescript'])}
      />
    );

    const displayContainer = screen.getByTestId('display-container');
    const renderedLabels = Array.from(displayContainer.children).map(
      (el) => el.textContent
    );
    expect(renderedLabels).toEqual(['TypeScript', '職涯諮詢', 'Figma']);
  });

  it('preserves MentorCard referential stability across pagination appends', () => {
    const mentor1 = makeMentor(1);
    const mentor2 = makeMentor(2);
    const mentor3 = makeMentor(3);
    const onScrollToBottom = vi.fn(async () => {});
    const prioritized = new Set(['skill_typescript']);

    const { rerender } = render(
      <MentorCardList
        mentors={[mentor1, mentor2]}
        onScrollToBottom={onScrollToBottom}
        prioritizedCardTagCodes={prioritized}
        labelMap={labelMap}
      />
    );

    const firstCardBefore = screen.getAllByRole('article')[0];

    rerender(
      <MentorCardList
        mentors={[mentor1, mentor2, mentor3]}
        onScrollToBottom={onScrollToBottom}
        prioritizedCardTagCodes={prioritized}
        labelMap={labelMap}
      />
    );

    const articlesAfter = screen.getAllByRole('article');
    expect(articlesAfter).toHaveLength(3);
    expect(articlesAfter[0]).toBe(firstCardBefore);
  });

  it('keeps prioritizedCodes Set reference stable across fresh prioritizedCardTagCodes Set/Array instances with equivalent codes', () => {
    const mentor = makeMentor(1, {
      have_topic: ['topic_career'],
      have_skill: ['skill_figma', 'skill_typescript'],
    });
    const onScrollToBottom = vi.fn(async () => {});

    const { rerender } = render(
      <MentorCardList
        mentors={[mentor]}
        onScrollToBottom={onScrollToBottom}
        prioritizedCardTagCodes={new Set(['skill_typescript', 'skill_figma'])}
        labelMap={labelMap}
      />
    );

    const firstCardBefore = screen.getByRole('article');
    const displayContainer = screen.getByTestId('display-container');
    expect(
      Array.from(displayContainer.children).map((el) => el.textContent)
    ).toEqual(['Figma', 'TypeScript', '職涯諮詢']);

    rerender(
      <MentorCardList
        mentors={[mentor]}
        onScrollToBottom={onScrollToBottom}
        prioritizedCardTagCodes={['skill_figma', 'skill_typescript']}
        labelMap={labelMap}
      />
    );

    expect(screen.getByRole('article')).toBe(firstCardBefore);
    expect(
      Array.from(screen.getByTestId('display-container').children).map(
        (el) => el.textContent
      )
    ).toEqual(['Figma', 'TypeScript', '職涯諮詢']);
  });
});
