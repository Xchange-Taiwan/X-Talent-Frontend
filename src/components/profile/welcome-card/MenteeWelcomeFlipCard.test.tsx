import { fireEvent, render, screen, within } from '@testing-library/react';
import { fromPartial } from '@total-typescript/shoehorn';
import React from 'react';
import { describe, expect, it, vi } from 'vitest';

import type { UserType } from '@/hooks/user/user-data/useUserData';

vi.mock('next/image', () => ({
  default: ({ src, alt }: { src: string | { src: string }; alt: string }) => (
    // eslint-disable-next-line @next/next/no-img-element
    <img src={typeof src === 'string' ? src : src.src} alt={alt} />
  ),
}));

import { MenteeWelcomeFlipCard } from './MenteeWelcomeFlipCard';

const mentee = fromPartial<UserType>({
  user_id: 201,
  name: '陳大明',
  avatar: 'default_3',
  is_mentor: false,
  workExperiences: [
    {
      job: 'Junior Web Developer',
      company: 'Startup Studio',
      job_period_start: '2022',
      job_period_end: 'now',
      industry: '',
      job_location: '',
      description: '',
      is_primary: true,
    },
  ],
  want_position: [
    { subject_group: 'fe', subject: '前端工程師' },
    { subject_group: 'fs', subject: '全端工程師' },
    { subject_group: 'be', subject: '後端工程師' },
    { subject_group: 'pm', subject: '產品經理' },
  ],
  want_skill: [
    { subject_group: 'react', subject: 'React' },
    { subject_group: 'ts', subject: 'TypeScript' },
  ],
  want_topic: [
    { subject_group: 'resume', subject: '履歷健檢' },
    { subject_group: 'interview', subject: '模擬面試' },
    { subject_group: 'career', subject: '職涯規劃' },
    { subject_group: 'switch', subject: '轉職經驗分享' },
    { subject_group: 'salary', subject: '薪資談判' },
  ],
  have_skill: [],
  have_topic: [],
});

describe('MenteeWelcomeFlipCard (Jack 12/03)', () => {
  it('keeps the job title, 「at 公司」 and all three interest groups on the front', () => {
    render(<MenteeWelcomeFlipCard userData={mentee} playIntro={false} />);
    expect(screen.getByText('Junior Web Developer')).toBeInTheDocument();
    expect(screen.getByText('at Startup Studio')).toBeInTheDocument();
    expect(screen.getAllByRole('group')).toHaveLength(3);
  });

  it('styles the group headings per Bonny Q4: 12px / 18px, 600, #474D57', () => {
    render(<MenteeWelcomeFlipCard userData={mentee} playIntro={false} />);
    for (const group of screen.getAllByRole('group')) {
      const heading = document.getElementById(
        group.getAttribute('aria-labelledby')!
      )!;
      expect(heading.className).toContain('text-xs');
      expect(heading.className).toContain('leading-[18px]');
      expect(heading.className).toContain('font-semibold');
      expect(heading.className).toContain('text-text-secondary');
    }
  });

  it('keeps 「+N」 on the same single row right after the last visible tag (Bonny Q5)', () => {
    render(<MenteeWelcomeFlipCard userData={mentee} playIntro={false} />);
    const topics = screen.getByRole('group', { name: '想多了解的主題' });
    const row = within(topics).getByTestId('mentee-card-tags');
    expect(row.className).toContain('flex-nowrap');
    // 2px under the 18px heading keeps three 28px tag rows inside 490px.
    expect(row.className).toContain('mt-0.5');
    const more = within(row).getByText('+2');
    const chip = more.closest('[data-testid="welcome-card-more"]')!;
    expect(row.lastElementChild).toBe(chip);
    expect(chip.previousElementSibling).toHaveTextContent('職涯規劃');
    expect(chip.className).toContain('shrink-0');
    expect(within(row).queryByText('轉職經驗分享')).not.toBeInTheDocument();
    for (const name of ['履歷健檢', '模擬面試', '職涯規劃']) {
      const tag = within(row).getByText(name);
      expect(tag.className).toContain('truncate');
      expect(tag.className).toContain('min-w-0');
      expect(tag.className).toContain('bg-welcome-card-tag-bg');
    }
  });

  it("shows Bonny's full-width 「編輯資料」 footer button wired to onEditProfile instead of 「點卡片翻面」", () => {
    const onEditProfile = vi.fn();
    render(
      <MenteeWelcomeFlipCard
        userData={mentee}
        playIntro={false}
        onEditProfile={onEditProfile}
      />
    );
    expect(screen.queryByText('點卡片翻面')).not.toBeInTheDocument();
    const edit = screen.getByRole('button', { name: '編輯資料' });
    expect(edit.className).toContain('w-full');
    expect(edit.className).toContain('text-brand-700');
    fireEvent.click(edit);
    expect(onEditProfile).toHaveBeenCalledOnce();
    // The decorative flip hint on the cover stays.
    expect(screen.getByTestId('mentee-card-flip-hint')).toBeInTheDocument();
  });

  it('truncates a long name to one line so the card height never grows (Bonny Q3)', () => {
    render(
      <MenteeWelcomeFlipCard
        userData={{ ...mentee, name: '陳大明亞歷山大安東尼Christopher' }}
        playIntro={false}
      />
    );
    const name = screen.getByRole('heading', { level: 2 });
    expect(name.className).toContain('truncate');
    expect(name.className).not.toContain('[overflow-wrap:anywhere]');
  });
});
