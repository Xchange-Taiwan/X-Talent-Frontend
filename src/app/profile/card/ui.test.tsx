import { act, fireEvent, render, screen, within } from '@testing-library/react';
import { fromPartial } from '@total-typescript/shoehorn';
import React from 'react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import type { UserType } from '@/hooks/user/user-data/useUserData';

import ProfileCardUI, { PENDING_CTA_TIMEOUT_MS } from './ui';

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
  const onEditProfile = vi.fn();

  render(
    <ProfileCardUI
      userData={userData}
      onGoToMentorPool={onGoToMentorPool}
      onBackToProfile={onBackToProfile}
      onSetupSchedule={onSetupSchedule}
      onEditProfile={onEditProfile}
    />
  );
  // #1004: the card opens on its back face, then flips to the front.
  act(() => {
    vi.advanceTimersByTime(2000);
  });

  return { onGoToMentorPool, onBackToProfile, onSetupSchedule, onEditProfile };
}

beforeEach(() => {
  vi.useFakeTimers();
});

afterEach(() => {
  vi.useRealTimers();
});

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
    expect(screen.getByText('Frontend Engineer')).toBeVisible();
    expect(screen.getByText('at XChange')).toBeVisible();
    // #950: the learner's name, avatar and role stay masked from session replay.
    for (const el of [
      screen.getByRole('heading', { name: 'Alice Chen' }),
      screen.getByRole('img', { name: 'Avatar of Alice Chen' }),
      screen.getByText('Frontend Engineer'),
      screen.getByText('at XChange'),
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
    expect(screen.getByText('Frontend Engineer')).toBeVisible();
    expect(screen.getByText('at XChange')).toBeVisible();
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

describe('ProfileCardUI design parity (#1004)', () => {
  it('shows the mentee welcome headline on the learner card back and keeps the #972 subtitle', () => {
    renderCompletion();
    expect(screen.getByText('接下來，找一位導師聊聊吧。')).toBeVisible();
    fireEvent.click(screen.getByRole('button', { name: '顯示學員小卡背面' }));
    const back = screen.getByTestId('mentee-card-back');
    expect(back).toHaveTextContent('歡迎成為X-Talent 學員');
    expect(back).not.toHaveTextContent('很高興');
  });

  it('puts the mentee interest groups 6px under the role, 6px apart, so all three fit the fixed 490px card', () => {
    renderCompletion();
    const interests = screen.getByTestId('mentee-card-interests');
    expect(interests.className).toContain('mt-1.5');
    expect(interests.className).toContain('space-y-1.5');
  });

  it("gives the learner card Bonny's 「編輯資料」 footer, wired to onEditProfile, and drops 「點卡片翻面」 (Jack 12/03)", () => {
    const actions = renderCompletion();
    expect(screen.queryByText('點卡片翻面')).not.toBeInTheDocument();
    const footer = screen.getByTestId('mentee-card-footer');
    fireEvent.click(within(footer).getByRole('button', { name: '編輯資料' }));
    expect(actions.onEditProfile).toHaveBeenCalledOnce();
    // The page CTAs keep their layout (#1002 still open).
    expect(screen.getByRole('button', { name: '開始尋找導師' })).toBeVisible();
    expect(screen.getByRole('button', { name: '前往個人頁' })).toBeVisible();
  });

  it('uses the 28px/36px heading with the stacked check on small screens for both completion pages', () => {
    for (const isMentor of [false, true]) {
      const { unmount } = render(
        <ProfileCardUI
          userData={{ ...mockUserData, is_mentor: isMentor }}
          onGoToMentorPool={vi.fn()}
          onBackToProfile={vi.fn()}
        />
      );
      const heading = screen.getByRole('heading', { level: 1 });
      expect(heading.className).toContain('text-28');
      expect(heading.className).toContain('leading-9');
      expect(heading.className).toContain('max-[700px]:text-2xl');
      const row = screen.getByTestId('completion-heading');
      expect(row.className).toContain('max-[700px]:grid-cols-1');
      expect(row.className).toContain('max-[700px]:gap-3');
      const check = screen.getByTestId('completion-check');
      if (isMentor) {
        // v76: the mentor completion check is purple like the card.
        expect(check.className).toContain('bg-welcome-card-mentor-tint');
        expect(check.className).toContain('text-welcome-card-mentor-ink');
        expect(check.className).not.toContain('bg-completion-check-bg');
      } else {
        expect(check.className).toContain('bg-completion-check-bg');
        expect(check.className).toContain('text-completion-check-icon');
      }
      const page = screen.getByTestId('completion-page');
      expect(page.className).toContain('pt-8');
      expect(page.className).toContain('max-[700px]:px-5');
      expect(page.className).toContain('max-[700px]:pt-7');
      unmount();
    }
  });

  it('centres 前往導師頁 under the booking row and styles 設定時段 per D-2', () => {
    renderCompletion({ ...mockUserData, is_mentor: true });
    const goToProfile = screen.getByRole('button', { name: '前往導師頁' });
    const footer = goToProfile.parentElement!;
    expect(footer.className).toContain('justify-center');
    expect(footer.className).not.toContain('justify-end');
    expect(footer.className).toContain('mt-6');
    expect(goToProfile.className).toContain('text-text-tertiary');
    expect(goToProfile.className).toContain('hover:text-text-secondary');
    expect(goToProfile.className).toContain('max-sm:min-h-11');

    const booking = screen.getByRole('region', { name: '開放可預約時段' });
    const setup = screen.getByRole('button', { name: '設定時段' });
    expect(setup.className).toContain('min-w-[112px]');
    // Shared v25 primary Button: no local brand-500 / radius / ring overrides.
    expect(setup.className).toContain('bg-action-primary');
    expect(setup.className).toContain('rounded-2xl');
    expect(setup.className).not.toMatch(
      /bg-brand-500|rounded-md|text-text-primary|\bh-10\b/
    );
    // The 設定時段 row stays teal on v76; only the check turns purple.
    expect(booking.className).toContain('bg-brand-50/55');

    expect(
      booking.querySelector('svg.lucide-calendar-days')
    ).toBeInTheDocument();
  });
});

describe('ProfileCardUI primary CTAs use the shared v25 Button (#1010)', () => {
  it('shows 設定時段 busy (loading) after the click so it cannot fire twice', () => {
    const actions = renderCompletion({ ...mockUserData, is_mentor: true });
    const setup = screen.getByRole('button', { name: '設定時段' });
    fireEvent.click(setup);
    expect(actions.onSetupSchedule).toHaveBeenCalledOnce();
    expect(setup).toHaveAttribute('aria-busy', 'true');
    expect(setup).toBeDisabled();
    fireEvent.click(setup);
    expect(actions.onSetupSchedule).toHaveBeenCalledOnce();
  });

  it('shows 開始尋找導師 busy (loading) after the click on the learner page', () => {
    const actions = renderCompletion();
    const find = screen.getByRole('button', { name: '開始尋找導師' });
    expect(find.className).toContain('bg-action-primary');
    fireEvent.click(find);
    expect(actions.onGoToMentorPool).toHaveBeenCalledOnce();
    expect(find).toHaveAttribute('aria-busy', 'true');
  });
});

describe('ProfileCardUI pending CTA always recovers (AI Review round 2)', () => {
  const mentor = { ...mockUserData, is_mentor: true };

  function renderWith(
    onSetupSchedule: () => void | Promise<void>,
    onGoToMentorPool: () => void | Promise<void> = vi.fn()
  ) {
    render(
      <ProfileCardUI
        userData={mentor}
        isMentor
        onGoToMentorPool={onGoToMentorPool}
        onBackToProfile={vi.fn()}
        onSetupSchedule={onSetupSchedule}
      />
    );
    act(() => {
      vi.advanceTimersByTime(2000);
    });
  }

  it('clears the busy state when the handler throws synchronously', () => {
    const swallow = (event: ErrorEvent) => event.preventDefault();
    window.addEventListener('error', swallow);
    try {
      renderWith(() => {
        throw new Error('navigation failed');
      });
      const setup = screen.getByRole('button', { name: '設定時段' });
      try {
        fireEvent.click(setup);
      } catch {
        // React may rethrow the handler error; only the button state matters.
      }
      expect(setup).not.toHaveAttribute('aria-busy', 'true');
      expect(setup).toBeEnabled();
    } finally {
      window.removeEventListener('error', swallow);
    }
  });

  it('clears the busy state once an async handler settles, even if it rejects', async () => {
    let reject: (reason: Error) => void = () => undefined;
    renderWith(
      () =>
        new Promise<void>((_, rej) => {
          reject = rej;
        })
    );
    const setup = screen.getByRole('button', { name: '設定時段' });
    fireEvent.click(setup);
    expect(setup).toHaveAttribute('aria-busy', 'true');
    await act(async () => {
      reject(new Error('nope'));
      await Promise.resolve();
    });
    expect(setup).not.toHaveAttribute('aria-busy', 'true');
  });

  it('clears the busy state after the fallback timeout when nothing navigates', () => {
    renderWith(vi.fn());
    const setup = screen.getByRole('button', { name: '設定時段' });
    fireEvent.click(setup);
    expect(setup).toHaveAttribute('aria-busy', 'true');
    act(() => {
      vi.advanceTimersByTime(PENDING_CTA_TIMEOUT_MS - 1);
    });
    expect(setup).toHaveAttribute('aria-busy', 'true');
    act(() => {
      vi.advanceTimersByTime(1);
    });
    expect(setup).not.toHaveAttribute('aria-busy', 'true');
    expect(setup).toBeEnabled();
  });
});
