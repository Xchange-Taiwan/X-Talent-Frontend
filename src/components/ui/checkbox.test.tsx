import { render, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';

import { FOCUS_RING_STRONG_COLOR_CLASSES } from '@/lib/ui/focusRing';

import { Checkbox } from './checkbox';

describe('Checkbox keyboard focus (#1010, found in the #1370 review)', () => {
  it('uses a brand-700 focus ring so it shows against the brand-500 checked fill', () => {
    render(<Checkbox aria-label="同意" defaultChecked />);
    const checkbox = screen.getByRole('checkbox', { name: '同意' });

    expect(checkbox).toHaveAttribute('data-state', 'checked');
    expect(checkbox).toHaveClass('data-[state=checked]:bg-brand-500');
    expect(checkbox).toHaveClass(
      'focus-visible:ring-2',
      'focus-visible:ring-brand-700',
      'focus-visible:ring-offset-2'
    );
    // The old ring colour (ring = brand-500) matched the checked fill.
    expect(checkbox).not.toHaveClass('focus-visible:ring-ring');
  });
});

describe('Checkbox focus colour (#1010)', () => {
  it('uses the shared strong focus colour (FOCUS_RING_STRONG_COLOR_CLASSES)', () => {
    render(<Checkbox aria-label="同意" />);
    const box = screen.getByRole('checkbox', { name: '同意' });
    expect(box).toHaveClass(FOCUS_RING_STRONG_COLOR_CLASSES);
  });
});
