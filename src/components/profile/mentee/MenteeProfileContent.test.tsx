import { render, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';

import type { UserType } from '@/hooks/user/user-data/useUserData';

import { MenteeProfileContent } from './MenteeProfileContent';

const NL = String.fromCharCode(10);

function buildMentee(overrides: Partial<UserType> = {}): UserType {
  return {
    user_id: 7,
    name: '陳小華',
    avatar: '',
    job_title: 'Product Designer',
    company: 'Flow Studio',
    is_mentor: false,
    want_position: [],
    want_skill: [{ subject_group: 'ux', subject: 'UX Research' }],
    want_topic: [{ subject_group: 'pf', subject: '作品集檢視' }],
    have_skill: [],
    have_topic: [],
    about: ['第一段', '', '第二段'].join(NL),
    workExperiences: [
      {
        job: 'Product Designer',
        company: 'Flow Studio',
        job_period_start: '2024',
        job_period_end: '至今',
        job_location: 'TWN',
        industry: 'DESIGN',
        is_primary: true,
        description: '',
      },
    ],
    ...overrides,
  };
}

describe('MenteeProfileContent (#1006)', () => {
  it('spaces sections with a divider, 36px margin, and 32px padding (28/28 on mobile) and puts content 20px under each h2', () => {
    render(
      <MenteeProfileContent
        userData={buildMentee()}
        isEmpty={false}
        industryHashtag="#設計及創意相關業"
        personalLinks={[]}
      />
    );

    const about = screen.getByRole('heading', { level: 2, name: '關於我' });
    expect(about).toHaveClass(
      'mb-5',
      'text-lg',
      'leading-[26px]',
      'md:text-xl',
      'md:leading-7'
    );
    expect(about.closest('section')).not.toHaveClass('border-t');

    const preferences = screen.getByRole('heading', {
      level: 2,
      name: '交流偏好',
    });
    expect(preferences).toHaveClass('mb-5');
    expect(preferences.closest('section')).toHaveClass(
      'border-t',
      'mt-7',
      'pt-7',
      'md:mt-9',
      'md:pt-8'
    );

    expect(screen.getByText('第一段').tagName).toBe('P');
    expect(screen.getByText('第二段')).toHaveClass('text-text-secondary');
  });

  it('renders the empty state as a soft panel with a 40px shadowless icon circle and an h3 message', () => {
    render(
      <MenteeProfileContent
        userData={buildMentee()}
        isEmpty
        industryHashtag={null}
        personalLinks={[]}
      />
    );

    const empty = screen.getByTestId('mentee-profile-empty-state');
    expect(empty).toHaveClass('bg-background-hover', 'px-6', 'py-8');
    const message = screen.getByRole('heading', {
      level: 3,
      name: '尚未填寫個人資料',
    });
    expect(message).toHaveClass('text-sm', 'font-medium');
    const iconCircle = empty.querySelector('[aria-hidden="true"]')
      ?.parentElement as HTMLElement;
    expect(iconCircle).toHaveClass('size-10', 'rounded-full');
    expect(iconCircle.className).not.toMatch(/shadow/);
  });
});
