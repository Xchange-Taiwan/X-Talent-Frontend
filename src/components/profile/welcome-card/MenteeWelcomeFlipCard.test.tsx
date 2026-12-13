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
  about: '我是正在累積實務經驗的前端工程師，希望找導師聊聊作品集。',
  location: '台灣',
  years_of_experience: '1~3 年',
  workExperiences: [
    {
      job: 'Junior Web Developer',
      company: 'Startup Studio',
      job_period_start: '',
      job_period_end: '',
      industry: '',
      job_location: '',
      description: '',
      is_primary: true,
    },
  ],
  want_position: [
    { subject_group: 'fe', subject: '前端工程師' },
    { subject_group: 'fs', subject: '全端工程師' },
  ],
  want_skill: [
    { subject_group: 'react', subject: 'React' },
    { subject_group: 'ts', subject: 'TypeScript' },
  ],
  want_topic: [
    { subject_group: 'resume', subject: '履歷健檢' },
    { subject_group: 'interview', subject: '模擬面試' },
  ],
  have_skill: [],
  have_topic: [],
});

const nameOnly = fromPartial<UserType>({
  user_id: 202,
  name: '林以安',
  avatar: '',
  workExperiences: [],
  want_position: [],
  want_skill: [],
  want_topic: [],
  have_skill: [],
  have_topic: [],
});

function renderCard(userData: UserType, props = {}) {
  return render(
    <MenteeWelcomeFlipCard userData={userData} playIntro={false} {...props} />
  );
}

describe('MenteeWelcomeFlipCard front (#998)', () => {
  it('shows name, 「職稱 at 公司」, the intro, one skill row and 地區・年資', () => {
    renderCard(mentee);
    expect(screen.getByRole('heading', { level: 2 })).toHaveTextContent(
      '陳大明'
    );
    expect(screen.getByText('Junior Web Developer')).toBeInTheDocument();
    expect(screen.getByText('at Startup Studio')).toBeInTheDocument();
    expect(screen.getByTestId('mentee-card-about')).toHaveTextContent(
      '我是正在累積實務經驗的前端工程師'
    );
    const skills = screen.getByRole('group', { name: '想加強的技能' });
    expect(within(skills).getByText('React')).toBeInTheDocument();
    expect(within(skills).getByText('TypeScript')).toBeInTheDocument();
    const meta = screen.getByTestId('mentee-card-meta');
    expect(meta).toHaveTextContent('台灣');
    expect(meta).toHaveTextContent('·');
    expect(meta).toHaveTextContent('1–3 年');
  });

  it('no longer shows positions or topics (they stay on the profile page)', () => {
    renderCard(mentee);
    expect(screen.queryByText('前端工程師')).not.toBeInTheDocument();
    expect(screen.queryByText('履歷健檢')).not.toBeInTheDocument();
    expect(screen.queryByTestId('mentee-card-interests')).toBeNull();
    expect(screen.getAllByRole('group')).toHaveLength(1);
  });

  it('collapses every empty row with no fill-in hint when only the name exists', () => {
    renderCard(nameOnly, { onEditProfile: vi.fn() });
    expect(screen.getByRole('heading', { level: 2 })).toHaveTextContent(
      '林以安'
    );
    for (const id of [
      'mentee-card-summary',
      'mentee-card-about',
      'mentee-card-skills',
      'mentee-card-meta',
    ]) {
      expect(screen.queryByTestId(id)).not.toBeInTheDocument();
    }
    expect(screen.queryByRole('group')).not.toBeInTheDocument();
    expect(screen.queryByText(/請|補填|尚未|填寫/)).not.toBeInTheDocument();
    expect(screen.queryByText(/at /)).not.toBeInTheDocument();
    // The footer button stays usable.
    expect(screen.getByRole('button', { name: '編輯資料' })).toBeEnabled();
  });

  it('hides the skill row without skills but keeps the intro', () => {
    renderCard({
      ...mentee,
      want_skill: [{ subject_group: 'blank', subject: '  ' }],
    });
    expect(screen.queryByRole('group')).not.toBeInTheDocument();
    expect(screen.queryByTestId('mentee-card-skills')).not.toBeInTheDocument();
    expect(screen.getByTestId('mentee-card-about')).toBeInTheDocument();
  });

  it('hides the intro when it is blank', () => {
    renderCard({ ...mentee, about: '   ' });
    expect(screen.queryByTestId('mentee-card-about')).not.toBeInTheDocument();
    expect(screen.getByTestId('mentee-card-skills')).toBeInTheDocument();
  });

  it('clamps the intro to two lines at 12px / 20px', () => {
    renderCard({ ...mentee, about: '長自介'.repeat(200) });
    const about = screen.getByTestId('mentee-card-about');
    expect(about.className).toContain('line-clamp-2');
    expect(about.className).toContain('text-xs');
    expect(about.className).toContain('leading-5');
    expect(about.className).toContain('break-words');
  });

  it('collapses blank lines in the intro so the two lines show text, not empty lines', () => {
    renderCard({
      ...mentee,
      about: '前端工程師\n\n\n想轉產品設計\n\n\n希望導師看作品集',
    });
    const about = screen.getByTestId('mentee-card-about');
    expect(about.textContent).toBe('前端工程師 想轉產品設計 希望導師看作品集');
    expect(about.className).not.toContain('whitespace-pre-line');
  });

  it('hides the intro when it only has blank lines', () => {
    renderCard({ ...mentee, about: '\n\n \n' });
    expect(screen.queryByTestId('mentee-card-about')).not.toBeInTheDocument();
  });

  it('shows only the location when years are missing, and only the years when the location is missing', () => {
    const { unmount } = renderCard({
      ...mentee,
      years_of_experience: '',
      workExperiences: [],
    });
    let meta = screen.getByTestId('mentee-card-meta');
    expect(meta).toHaveTextContent('台灣');
    expect(meta).not.toHaveTextContent('·');
    expect(meta).not.toHaveTextContent('年');
    unmount();

    renderCard({ ...mentee, location: '', workExperiences: [] });
    meta = screen.getByTestId('mentee-card-meta');
    expect(meta).toHaveTextContent('1–3 年');
    expect(meta).not.toHaveTextContent('·');
    // The pin belongs to the location only.
    expect(meta.querySelector('svg')).toBeNull();
  });

  it('shows an unmeasured skill row as one non-wrapping row of comfortable tags, 「+N」 only counts skills', () => {
    renderCard({
      ...mentee,
      want_skill: ['React', 'TypeScript', 'Next.js', 'Figma', '使用者研究'].map(
        (subject, i) => ({ subject_group: `g${i}`, subject })
      ),
    });
    const row = screen.getByTestId('mentee-card-skills');
    expect(row.className).toContain('flex-nowrap');
    expect(row.className).toContain('overflow-hidden');
    // jsdom has no layout: every skill renders and no 「+N」 is invented.
    expect(row.querySelectorAll('[data-welcome-tag]')).toHaveLength(5);
    expect(
      within(row).queryByTestId('welcome-card-more')
    ).not.toBeInTheDocument();
    const tag = row.firstElementChild as HTMLElement;
    expect(tag.className).toContain('text-[13px]');
    expect(tag.className).toContain('leading-[22px]');
    expect(tag.className).toContain('truncate');
    expect(tag.className).toContain('bg-welcome-card-tag-bg');
  });

  it('masks the name, role, intro, skills and meta from session replay', () => {
    renderCard(mentee);
    for (const el of [
      screen.getByRole('heading', { level: 2 }),
      screen.getByText('Junior Web Developer'),
      screen.getByTestId('mentee-card-about'),
      screen.getByTestId('mentee-card-skills'),
      screen.getByTestId('mentee-card-meta'),
    ]) {
      expect(el.closest('[data-clarity-mask="true"]')).not.toBeNull();
    }
  });

  it('keeps the fixed 490px front, the footer 「編輯資料」 and the flip interaction', () => {
    const onEditProfile = vi.fn();
    renderCard(mentee, { onEditProfile });
    expect(screen.getByTestId('mentee-card-front').className).toContain(
      'h-[490px]'
    );
    const edit = screen.getByRole('button', { name: '編輯資料' });
    expect(edit.className).toContain('w-full');
    expect(edit.className).toContain('text-brand-700');
    fireEvent.click(edit);
    expect(onEditProfile).toHaveBeenCalledOnce();

    const flip = screen.getByRole('button', { name: '顯示學員小卡背面' });
    fireEvent.click(flip);
    expect(
      screen.getByRole('button', { name: '顯示學員小卡正面' })
    ).toHaveAttribute('aria-pressed', 'true');
    expect(screen.getByTestId('mentee-card-back')).toHaveTextContent(
      '歡迎成為X-Talent 學員'
    );
  });

  it('truncates a long name to one line so the card height never grows (Bonny Q3)', () => {
    renderCard({ ...mentee, name: '陳大明亞歷山大安東尼Christopher' });
    const name = screen.getByRole('heading', { level: 2 });
    expect(name.className).toContain('truncate');
    expect(name.className).not.toContain('[overflow-wrap:anywhere]');
  });
});
