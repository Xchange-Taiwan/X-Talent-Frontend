import { render } from '@testing-library/react';
import { describe, expect, it } from 'vitest';

import { Calendar } from './calendar';

describe('Calendar day focus ring (#1010)', () => {
  it('uses a single no-offset ring, darkened to brand-700 on brand-500 filled days', () => {
    const selected = new Date(2026, 6, 15);
    const { getByTestId } = render(
      <Calendar
        mode="single"
        selected={selected}
        defaultMonth={selected}
        onSelect={() => {}}
      />
    );

    const day = getByTestId('day-2026-07-15');
    expect(day).toHaveAttribute('data-selected-single', 'true');
    // Shared Button ring: one 2px ring, no white offset band.
    expect(day).toHaveClass(
      'focus-visible:ring-2',
      'focus-visible:ring-offset-0'
    );
    expect(day).not.toHaveClass('focus-visible:ring-offset-2');
    // A brand-500 ring right next to a brand-500 fill would vanish, so the
    // filled days (selected / range ends) ring in brand-700 instead.
    expect(day).toHaveClass(
      'data-[selected-single=true]:focus-visible:ring-brand-700',
      'data-[range-start=true]:focus-visible:ring-brand-700',
      'data-[range-end=true]:focus-visible:ring-brand-700'
    );
  });
});
