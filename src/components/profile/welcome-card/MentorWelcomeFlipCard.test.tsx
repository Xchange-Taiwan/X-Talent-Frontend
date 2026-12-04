import { fireEvent, render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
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

import { MentorWelcomeFlipCard } from './MentorWelcomeFlipCard';

describe('MentorWelcomeFlipCard (#961)', () => {
  const mentorData = fromPartial<UserType>({
    user_id: 101,
    name: 'Zahra Mirzakhani',
    avatar: 'https://example.com/zahra.jpg',
    job_title: 'Senior UX Designer',
    company: 'CreativeUX',
    about: '樂意陪你梳理作品集與職涯下一步。',
    location: '臺灣',
    years_of_experience: 'FIVE_TO_TEN_YEARS',
    is_mentor: true,
    have_topic: [
      { subject_group: 'portfolio', subject: '作品集檢視' },
      { subject_group: 'career', subject: '職涯規劃' },
    ],
    have_skill: [{ subject_group: 'ux', subject: 'UX Research' }],
  });

  it('renders front face without L1 badge and flips to welcome back face on click and keyboard Enter/Space without double-toggling', async () => {
    const user = userEvent.setup();
    render(<MentorWelcomeFlipCard userData={mentorData} playIntro={false} />);

    const frontFace = screen.getByTestId('mentor-card-front');
    const backFace = screen.getByTestId('mentor-card-back');
    expect(frontFace).toHaveAttribute('aria-hidden', 'false');
    expect(backFace).toHaveAttribute('aria-hidden', 'true');
    expect(screen.getByText('MENTOR')).toBeInTheDocument();
    expect(screen.queryByText('L1')).not.toBeInTheDocument();
    expect(screen.getByText('Zahra Mirzakhani')).toBeInTheDocument();
    expect(screen.getByText('Senior UX Designer')).toBeInTheDocument();
    expect(screen.getByText('at CreativeUX')).toBeInTheDocument();
    expect(screen.getByText('作品集檢視 · 職涯規劃')).toBeInTheDocument();
    expect(screen.getByText('UX Research')).toBeInTheDocument();
    expect(screen.getByTestId('mentor-card-meta')).toHaveTextContent(
      '臺灣·5–10 年經驗'
    );

    const flipSurface = screen.getByTestId('mentor-welcome-flip-card');
    await user.click(flipSurface);

    expect(flipSurface).toHaveAttribute('aria-pressed', 'true');
    expect(frontFace).toHaveAttribute('aria-hidden', 'true');
    expect(backFace).toHaveAttribute('aria-hidden', 'false');
    expect(backFace).toHaveTextContent('歡迎成為X-Talent 導師');
    expect(screen.queryByText('WELCOME TO X-TALENT')).not.toBeInTheDocument();

    // Native <button> keyboard Enter and Space via userEvent (synthesizing real click events)
    flipSurface.focus();
    await user.keyboard('{Enter}');
    expect(flipSurface).toHaveAttribute('aria-pressed', 'false');
    expect(frontFace).toHaveAttribute('aria-hidden', 'false');

    await user.keyboard(' ');
    expect(flipSurface).toHaveAttribute('aria-pressed', 'true');
    expect(backFace).toHaveAttribute('aria-hidden', 'false');
  });

  it('triggers onEditProfile via sibling button without flipping card and disables 編輯資料 while flipped to back face (#961)', () => {
    const onEditProfile = vi.fn();
    render(
      <MentorWelcomeFlipCard
        userData={mentorData}
        onEditProfile={onEditProfile}
        playIntro={false}
      />
    );

    const frontFace = screen.getByTestId('mentor-card-front');
    const flipBtn = screen.getByTestId('mentor-welcome-flip-card');
    const editBtn = screen.getByRole('button', { name: '編輯資料' });

    // Sibling buttons (no WAI-ARIA nested interactive elements)
    expect(flipBtn.contains(editBtn)).toBe(false);

    fireEvent.click(editBtn);
    expect(onEditProfile).toHaveBeenCalledTimes(1);
    expect(frontFace).toHaveAttribute('aria-hidden', 'false');

    // Flip to back -> 編輯資料 exits keyboard tab order (disabled & tabIndex=-1)
    fireEvent.click(flipBtn);
    expect(frontFace).toHaveAttribute('aria-hidden', 'true');
    expect(editBtn).toBeDisabled();
    expect(editBtn).toHaveAttribute('tabIndex', '-1');
  });
});

describe('MentorWelcomeFlipCard layout decisions (#1004)', () => {
  const mentor = fromPartial<UserType>({
    user_id: 102,
    name: 'Zahra Mirzakhani',
    avatar: '',
    job_title: 'Senior UX Designer',
    company: 'CreativeUX',
    about: '樂意陪你梳理作品集與職涯下一步。',
    location: '臺灣',
    years_of_experience: '5~10 年',
    is_mentor: true,
    have_topic: [{ subject_group: 'portfolio', subject: '作品集檢視' }],
    have_skill: [{ subject_group: 'ux', subject: 'UX Research' }],
  });

  it('centres the 關於我 text (Jack 12/01) with the 12px/20px muted style, 2-line clamp', () => {
    render(<MentorWelcomeFlipCard userData={mentor} playIntro={false} />);
    const about = screen.getByText('樂意陪你梳理作品集與職涯下一步。');
    expect(about.className).toContain('text-center');
    expect(about.className).not.toContain('text-left');
    expect(about.className).toContain('text-welcome-card-about');
    expect(about.className).toContain('leading-5');
    expect(about.className).toContain('line-clamp-2');
  });

  it('renders the location/years separator as its own element and the services line in 11px purple on one line', () => {
    render(<MentorWelcomeFlipCard userData={mentor} playIntro={false} />);
    const meta = screen.getByTestId('mentor-card-meta');
    const dot = Array.from(meta.querySelectorAll('span')).find(
      (el) => el.textContent === '·'
    );
    expect(dot).toBeDefined();
    expect(dot).toHaveAttribute('aria-hidden', 'true');
    expect(meta.className).toContain('gap-1.5');
    expect(meta.className).not.toContain('font-medium');

    const services = screen.getByText('作品集檢視');
    expect(services.className).toContain('text-11');
    expect(services.className).toContain('text-welcome-card-mentor-ink');
    expect(services.className).toContain('truncate');
  });

  it('uses the v76 purple tag style for skills', () => {
    render(<MentorWelcomeFlipCard userData={mentor} playIntro={false} />);
    const tag = screen.getByText('UX Research');
    expect(tag.className).toContain('bg-welcome-card-mentor-tint');
    expect(tag.className).toContain('text-welcome-card-mentor-ink');
    expect(tag.className).toContain('tracking-[0.6px]');
    expect(tag.className).not.toContain('bg-welcome-card-tag-bg');
  });

  it('shows up to 3 skills on one row with 「+N」 right after the last visible tag (Bonny Q3 / Q5)', () => {
    render(
      <MentorWelcomeFlipCard
        userData={{
          ...mentor,
          have_skill: [
            { subject_group: 'a', subject: 'UI Design' },
            { subject_group: 'b', subject: 'UX Research' },
            { subject_group: 'c', subject: '設計系統' },
            { subject_group: 'd', subject: 'Figma' },
            { subject_group: 'e', subject: '使用者訪談' },
          ],
        }}
        playIntro={false}
      />
    );
    const row = screen.getByTestId('mentor-card-skills');
    expect(row.className).toContain('flex-nowrap');
    expect(row.className).not.toContain('flex-wrap ');
    expect(screen.queryByText('Figma')).not.toBeInTheDocument();
    const more = within(row).getByText('+2');
    const chip = more.closest('[data-testid="welcome-card-more"]')!;
    expect(row.lastElementChild).toBe(chip);
    expect(chip.previousElementSibling).toHaveTextContent('設計系統');
    expect(chip.className).toContain('shrink-0');
    for (const name of ['UI Design', 'UX Research', '設計系統']) {
      const tag = within(row).getByText(name);
      expect(tag.className).toContain('truncate');
      expect(tag.className).toContain('min-w-0');
    }
  });

  it('shows the purple flip hint on the mentor cover (both roles keep the manual flip entry, Bonny Q6)', () => {
    render(<MentorWelcomeFlipCard userData={mentor} playIntro={false} />);
    expect(screen.getByTestId('mentor-card-flip-hint').className).toContain(
      'text-welcome-card-mentor-ink'
    );
  });
});
