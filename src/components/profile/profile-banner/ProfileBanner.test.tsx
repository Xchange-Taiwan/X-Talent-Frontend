import { render } from '@testing-library/react';
import { describe, expect, it } from 'vitest';

import { ProfileBanner } from './ProfileBanner';

describe('ProfileBanner (#1006)', () => {
  it('renders the pale 105deg blue-violet cover at 72px on mobile and 76px from md', () => {
    const { container } = render(<ProfileBanner />);
    const banner = container.firstElementChild as HTMLElement;

    expect(banner).toHaveClass('h-[72px]', 'md:h-[76px]');
    expect(banner).toHaveClass('bg-profile-cover');
    expect(banner.className).not.toContain('linear-gradient');
    expect(banner).not.toHaveClass('from-blue-active', 'to-pink-active');
  });

  it('merges a custom className', () => {
    const { container } = render(<ProfileBanner className="mb-4" />);
    expect(container.firstElementChild).toHaveClass('mb-4');
  });
});
