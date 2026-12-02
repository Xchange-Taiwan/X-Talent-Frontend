import { render, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';

import type { UserType } from '@/hooks/user/user-data/useUserData';

import { MentorProfileContent } from './MentorProfileContent';

function buildMentor(overrides: Partial<UserType> = {}): UserType {
  return {
    user_id: 9,
    name: '陳怡君',
    avatar: '',
    job_title: 'Senior Product Designer',
    company: 'XChange',
    is_mentor: true,
    want_position: [],
    want_skill: [],
    want_topic: [],
    have_skill: [{ subject_group: 'figma', subject: 'Figma' }],
    have_topic: [{ subject_group: 'cv', subject: '履歷健檢' }],
    about: '你好，我是怡君。',
    ...overrides,
  };
}

const blockOf = (name: string) =>
  screen.getByRole('heading', { level: 2, name }).parentElement;

describe('MentorProfileContent (#1006)', () => {
  it('renders the mentor blocks in order as <section>s with dividers after the first', () => {
    render(
      <MentorProfileContent
        userData={buildMentor()}
        industryHashtag="#軟體"
        personalLinks={[]}
      />
    );

    const headings = screen
      .getAllByRole('heading', { level: 2 })
      .map((h) => h.textContent);
    expect(headings).toEqual(['關於我', '服務與專長', '個人連結']);
    expect(blockOf('關於我')?.tagName).toBe('SECTION');
    expect(blockOf('關於我')).not.toHaveClass('border-t');
    expect(blockOf('服務與專長')).toHaveClass('border-t');
    expect(blockOf('個人連結')).toHaveClass('border-t');
    expect(screen.getByTestId('mentor-industry-hashtag')).toHaveClass('mb-3');
  });

  it('hides 關於我 for a whitespace-only about and starts the dividers at the next block', () => {
    render(
      <MentorProfileContent
        userData={buildMentor({ about: '  \n  ' })}
        industryHashtag={null}
        personalLinks={[]}
      />
    );

    expect(screen.queryByText('關於我')).not.toBeInTheDocument();
    expect(blockOf('服務與專長')).not.toHaveClass('border-t');
    expect(blockOf('個人連結')).toHaveClass('border-t');
  });

  it('keeps 給導生的話 without a divider and with mt-10 only after 關於我 (pending PM)', () => {
    render(
      <MentorProfileContent
        userData={buildMentor({ personal_statement: '歡迎交流' })}
        industryHashtag={null}
        personalLinks={[]}
      />
    );

    const statement = screen.getByText('給導生的話').parentElement;
    expect(statement).toHaveClass('mt-10');
    expect(statement).not.toHaveClass('border-t');
    expect(blockOf('服務與專長')).toHaveClass('border-t');
  });
});
