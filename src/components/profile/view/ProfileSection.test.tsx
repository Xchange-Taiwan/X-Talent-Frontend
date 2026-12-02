import { render, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';

import { ProfileSection } from './ProfileSection';
import { PROFILE_SECTION_HEADING_CLASS_NAME } from './profileSectionStyles';

describe('ProfileSection (#1006)', () => {
  it('renders a <section> with the shared h2 heading above its content', () => {
    render(
      <ProfileSection title="工作經驗" className="mt-7 border-t">
        <p>內容</p>
      </ProfileSection>
    );

    const heading = screen.getByRole('heading', { level: 2, name: '工作經驗' });
    expect(heading).toHaveClass(
      ...PROFILE_SECTION_HEADING_CLASS_NAME.split(' ')
    );
    const section = heading.parentElement;
    expect(section?.tagName).toBe('SECTION');
    expect(section).toHaveClass('mt-7', 'border-t');
    expect(section?.lastElementChild).toHaveTextContent('內容');
  });

  it('adds no class when className is undefined (first block, no divider)', () => {
    render(<ProfileSection title="個人連結">x</ProfileSection>);

    expect(
      screen.getByRole('heading', { level: 2, name: '個人連結' }).parentElement
    ).not.toHaveAttribute('class');
  });
});
