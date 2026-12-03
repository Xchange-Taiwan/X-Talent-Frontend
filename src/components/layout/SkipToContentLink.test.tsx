import { render, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';

import { SkipToContentLink } from './SkipToContentLink';

describe('SkipToContentLink (#1010)', () => {
  it('jumps to #main-content and is hidden until focused', () => {
    render(<SkipToContentLink />);
    const link = screen.getByRole('link', { name: '跳至主要內容' });

    expect(link).toHaveAttribute('href', '#main-content');
    expect(link).toHaveClass('sr-only');
    expect(link).toHaveClass('focus:not-sr-only');
    expect(link).toHaveClass('focus:fixed');
    expect(link).toHaveClass('focus:top-4');
    expect(link).toHaveClass('focus:left-4');
    // focus:not-sr-only resets height / padding to auto / 0, so the shared
    // 44px height and 20px padding are restored on focus.
    expect(link).toHaveClass('focus:h-11');
    expect(link).toHaveClass('focus:px-5');
  });

  it('takes colour, radius and focus ring from the shared primary Button', () => {
    render(<SkipToContentLink />);
    const link = screen.getByRole('link', { name: '跳至主要內容' });

    for (const cls of [
      'bg-action-primary',
      'text-text-white',
      'rounded-2xl',
      'focus-visible:ring-2',
      'focus-visible:ring-brand-700',
      'focus-visible:ring-offset-0',
    ]) {
      expect(link).toHaveClass(cls);
    }
    // No hand-written colour / radius / ring left on the link.
    for (const cls of [
      'focus:bg-action-primary',
      'focus:bg-brand-500',
      'focus:rounded-2xl',
      'focus:rounded-md',
      'focus:ring-2',
      'focus:ring-offset-2',
    ]) {
      expect(link).not.toHaveClass(cls);
    }
  });
});
