import { fireEvent, render, screen, within } from '@testing-library/react';
import { fromPartial } from '@total-typescript/shoehorn';
import React from 'react';
import { describe, expect, it, vi } from 'vitest';

import type { UserType } from '@/hooks/user/user-data/useUserData';

import ProfileCardUI from './ui';

vi.mock('next/image', () => ({
  default: ({ src, alt }: { src: string | { src: string }; alt: string }) => (
    // eslint-disable-next-line @next/next/no-img-element
    <img src={typeof src === 'string' ? src : src.src} alt={alt} />
  ),
}));

const mockUserData = fromPartial<UserType>({
  name: 'Alice Chen',
  avatar: 'default_3',
  job_title: 'Legacy Title',
  company: 'Legacy Company',
  workExperiences: [
    {
      job: 'Frontend Engineer',
      company: 'XChange',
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
    { subject_group: 'be', subject: '後端工程師' },
    { subject_group: 'qa', subject: '測試工程師' },
    { subject_group: 'pm', subject: '產品經理' },
  ],
  want_skill: [
    { subject_group: 'react', subject: 'React' },
    { subject_group: 'ts', subject: 'TypeScript' },
    { subject_group: 'blank', subject: ' ' },
    { subject_group: 'testing', subject: '軟體測試' },
    { subject_group: 'perf', subject: '效能優化' },
  ],
  want_topic: [
    { subject_group: 'resume', subject: '履歷健檢' },
    { subject_group: 'interview', subject: '模擬面試' },
  ],
  have_skill: [],
  have_topic: [],
  is_mentor: false,
});

function interestGroup(title: string) {
  return screen.getByRole('group', { name: title });
}

function renderCompletion(userData: UserType = mockUserData) {
  const onGoToMentorPool = vi.fn();
  const onBackToProfile = vi.fn();
  const onSetupSchedule = vi.fn();

  render(
    <ProfileCardUI
      userData={userData}
      onGoToMentorPool={onGoToMentorPool}
      onBackToProfile={onBackToProfile}
      onSetupSchedule={onSetupSchedule}
    />
  );

  return { onGoToMentorPool, onBackToProfile, onSetupSchedule };
}

describe('ProfileCardUI', () => {
  it('welcomes the learner with a two-sided card and the #972 next steps', () => {
    const actions = renderCompletion();
    expect(
      screen.getByRole('heading', { name: '學員資料建立完成' })
    ).toBeVisible();
    expect(screen.getByText('接下來，找一位導師聊聊吧。')).toBeVisible();
    expect(screen.getByRole('heading', { name: 'Alice Chen' })).toBeVisible();
    expect(
      screen.getByRole('img', { name: 'Avatar of Alice Chen' })
    ).toHaveAttribute('src', '/avatars/default_3.webp');
    expect(screen.getByText(/Frontend Engineer\s+at XChange/)).toBeVisible();
    // #950: the learner's name, avatar and role stay masked from session replay.
    for (const el of [
      screen.getByRole('heading', { name: 'Alice Chen' }),
      screen.getByRole('img', { name: 'Avatar of Alice Chen' }),
      screen.getByText(/Frontend Engineer\s+at XChange/),
    ]) {
      expect(el.closest('[data-clarity-mask="true"]')).not.toBeNull();
    }
    const positions = interestGroup('有興趣多了解的職位方向');
    for (const role of ['前端工程師', '後端工程師', '測試工程師']) {
      expect(within(positions).getByText(role)).toBeVisible();
    }
    expect(screen.queryByText('產品經理')).not.toBeInTheDocument();
    expect(within(positions).getByText('+1')).toBeVisible();

    const flip = screen.getByRole('button', { name: '顯示學員小卡背面' });
    expect(flip).toHaveAttribute('aria-pressed', 'false');
    fireEvent.click(flip);
    expect(
      screen.getByRole('button', { name: '顯示學員小卡背面' })
    ).toHaveAttribute('aria-pressed', 'true');
    expect(
      screen.queryByRole('heading', { name: 'Alice Chen' })
    ).not.toBeInTheDocument();
    expect(screen.getByText('X-Talent Mentee')).toBeVisible();
    fireEvent.click(flip);
    expect(screen.getByRole('heading', { name: 'Alice Chen' })).toBeVisible();

    fireEvent.click(screen.getByRole('button', { name: '開始尋找導師' }));
    expect(actions.onGoToMentorPool).toHaveBeenCalledOnce();
    fireEvent.click(screen.getByRole('button', { name: '前往個人頁' }));
    expect(actions.onBackToProfile).toHaveBeenCalledOnce();
    expect(
      screen.queryByRole('button', { name: '成為導師' })
    ).not.toBeInTheDocument();
  });

  it('shows the skills and topics the learner picked, like the original completion card (#972)', () => {
    renderCompletion();

    const skills = interestGroup('想多了解、加強的技能');
    for (const skill of ['React', 'TypeScript', '軟體測試']) {
      expect(within(skills).getByText(skill)).toBeVisible();
    }
    expect(within(skills).queryByText('效能優化')).not.toBeInTheDocument();
    expect(within(skills).getByText('+1')).toBeVisible();
    expect(within(skills).getByText(/還有 1 項/)).toBeInTheDocument();

    const topics = interestGroup('想多了解的主題');
    for (const topic of ['履歷健檢', '模擬面試']) {
      expect(within(topics).getByText(topic)).toBeVisible();
    }
    expect(within(topics).queryByText(/^\+\d+$/)).not.toBeInTheDocument();
  });

  it('shows the latest complete work entry when a newer one has no company', () => {
    const older = mockUserData.workExperiences![0];
    renderCompletion({
      ...mockUserData,
      workExperiences: [
        { ...older, job: 'Designer', company: ' ', job_period_start: '2025' },
        { ...older, job_period_end: '2024' },
      ],
    });
    expect(screen.getByText(/Frontend Engineer\s+at XChange/)).toBeVisible();
    expect(screen.queryByText('Designer')).not.toBeInTheDocument();
  });

  it('omits missing work experience and optional interest tags while keeping the default illustration', () => {
    renderCompletion({
      ...mockUserData,
      avatar: '',
      workExperiences: [],
      want_position: [],
      want_skill: [{ subject_group: 'blank', subject: '  ' }],
      want_topic: [],
    });
    expect(
      screen.getByRole('img', { name: 'Avatar of Alice Chen' })
    ).toHaveAttribute('src', '/avatars/default_1.webp');
    expect(
      screen.queryByText(
        /Legacy Title|Legacy Company|有興趣多了解的職位方向|想多了解、加強的技能|想多了解的主題/
      )
    ).not.toBeInTheDocument();
    expect(screen.queryByRole('group')).not.toBeInTheDocument();
  });

  it('keeps the D-2 mentor completion card and actions unchanged (#961)', () => {
    const actions = renderCompletion({ ...mockUserData, is_mentor: true });
    expect(
      screen.getByRole('heading', { name: 'Mentor 資料已建立完成' })
    ).toBeVisible();
    expect(
      screen.getByRole('button', { name: '顯示導師小卡背面' })
    ).toBeVisible();
    expect(
      screen.queryByRole('button', { name: '開始尋找導師' })
    ).not.toBeInTheDocument();
    // Mentor profiles are public; the D-2 card is not masked.
    expect(
      screen
        .getByRole('heading', { name: 'Alice Chen' })
        .closest('[data-clarity-mask]')
    ).toBeNull();
    // The learner's onboarding interests (still present in this data) belong
    // to the mentee card only; the mentor card shows its own services/skills.
    expect(screen.queryByRole('group')).not.toBeInTheDocument();
    expect(
      screen.queryByText(
        /有興趣多了解的職位方向|想多了解、加強的技能|想多了解的主題|軟體測試/
      )
    ).not.toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: '設定時段' }));
    expect(actions.onSetupSchedule).toHaveBeenCalledOnce();
    fireEvent.click(screen.getByRole('button', { name: '前往導師頁' }));
    expect(actions.onBackToProfile).toHaveBeenCalledOnce();
  });
});
