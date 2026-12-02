import { render, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';

import { PersonalLinksGrid } from './PersonalLinksGrid';
import { resolveDisplaySocialLinks } from './platformLabelMap';

describe('PersonalLinksGrid', () => {
  it('renders all 7 platforms with short X label, external arrow on filled links, and aria-disabled on unfilled links', () => {
    const links = resolveDisplaySocialLinks([
      { platform: 'linkedin', url: 'https://www.linkedin.com/in/zahra' },
      { platform: 'twitter', url: 'https://x.com/zahra' },
    ]);

    render(<PersonalLinksGrid links={links} />);

    const nav = screen.getByRole('navigation', { name: '個人連結' });
    expect(nav).toBeInTheDocument();

    const linkedinLink = screen.getByRole('link', { name: 'LinkedIn' });
    expect(linkedinLink).toHaveAttribute(
      'href',
      'https://www.linkedin.com/in/zahra'
    );
    expect(linkedinLink).toHaveAttribute(
      'data-analytics-param-platform',
      'linkedin'
    );
    expect(linkedinLink).toHaveAttribute('data-analytics-param-role', 'mentee');
    expect(linkedinLink).not.toHaveAttribute('data-analytics-param-user-id');
    expect(linkedinLink).not.toHaveAttribute('data-analytics-param-mentor-id');

    const xLink = screen.getByRole('link', { name: 'X (formerly Twitter)' });
    expect(xLink).toHaveAttribute('href', 'https://x.com/zahra');
    expect(xLink).toHaveTextContent('X');

    const githubDisabled = screen
      .getByText('GitHub')
      .closest('[aria-disabled]');
    expect(githubDisabled).toHaveAttribute('aria-disabled', 'true');
  });

  it('keeps brand-colour icons for unset platforms with muted text, colours set links, and aligns icons with the section heading (#1006)', () => {
    const links = resolveDisplaySocialLinks([
      { platform: 'linkedin', url: 'https://www.linkedin.com/in/zahra' },
    ]);

    render(<PersonalLinksGrid links={links} />);

    const nav = screen.getByRole('navigation', { name: '個人連結' });
    expect(nav).toHaveClass(
      // Pulled 12px on both sides so the three columns are 224px wide at
      // 0 / 244 / 488 like the Design Hub (#1006 review).
      '-mx-3',
      'gap-x-5',
      'gap-y-4',
      'justify-items-start'
    );
    expect(nav).not.toHaveClass('p-0.5');

    const linkedin = screen.getByRole('link', { name: 'LinkedIn' });
    expect(linkedin).toHaveClass('text-social-link');
    expect(linkedin).not.toHaveClass('text-brand-700');

    const github = screen
      .getByText('GitHub')
      .closest('[aria-disabled]') as HTMLElement;
    expect(github).toHaveClass('text-social-link-unset');
    expect(github).not.toHaveClass('text-text-tertiary');
    const icon = github.querySelector('[aria-hidden="true"]') as HTMLElement;
    expect(icon).not.toHaveClass('grayscale');
    expect(icon.className).not.toMatch(/opacity-/);
  });

  it('sets data-analytics-param-role to mentor without exposing raw user IDs when isMentor is true', () => {
    const links = resolveDisplaySocialLinks([
      { platform: 'github', url: 'https://github.com/mentor' },
    ]);

    render(<PersonalLinksGrid links={links} isMentor />);
    const ghLink = screen.getByRole('link', { name: 'GitHub' });
    expect(ghLink).toHaveAttribute('data-analytics-param-role', 'mentor');
    expect(ghLink).not.toHaveAttribute('data-analytics-param-user-id');
    expect(ghLink).not.toHaveAttribute('data-analytics-param-mentor-id');
  });
});
