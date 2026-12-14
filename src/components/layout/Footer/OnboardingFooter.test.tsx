import { render, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';

import { OnboardingFooter } from './OnboardingFooter';

describe('OnboardingFooter (#1020)', () => {
  it('is a single centred 「© X-Talent」 line with no links, as in the onboarding prototype', () => {
    render(<OnboardingFooter />);

    const footer = screen.getByRole('contentinfo');
    expect(footer).toHaveTextContent(/^© X-Talent$/);
    expect(footer.querySelectorAll('a, img, nav')).toHaveLength(0);
    expect(footer).toHaveClass('text-center');
  });

  it('shares the page canvas colour and has a fixed height equal to the header, so the card centres in the viewport', () => {
    render(<OnboardingFooter />);

    const footer = screen.getByRole('contentinfo');
    expect(footer).toHaveClass('bg-background-bottom');
    expect(footer).toHaveClass('h-[var(--onboarding-footer-height)]');
    expect(footer).toHaveClass('text-text-tertiary');
  });
});
