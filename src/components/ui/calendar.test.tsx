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

// #1011: the today mark used to sit on the 42x32 <td> as a rounded border,
// which drew an ellipse that did not line up with the 32x32 round day button
// (two circles when today was also selected). It now lives on the button.
describe('Calendar today mark (#1011)', () => {
  const today = new Date(2026, 6, 10);
  const TODAY_MARK = ['border', 'border-brand-500', 'text-brand-500'];

  it('draws the today mark on the round day button, not on the table cell', () => {
    const { getByTestId } = render(
      <Calendar mode="single" today={today} defaultMonth={today} />
    );

    const day = getByTestId('day-2026-07-10');
    expect(day).toHaveClass(...TODAY_MARK);
    expect(day).toHaveClass('rounded-full', 'aspect-square');

    const cell = day.closest('td');
    expect(cell).toHaveAttribute('data-today', 'true');
    expect(cell).not.toHaveClass('border');
    expect(cell).not.toHaveClass('rounded-full');
    expect(cell).not.toHaveClass('border-brand-500');
  });

  it('drops the today mark when today is the selected day, leaving only the selected circle', () => {
    const { getByTestId } = render(
      <Calendar
        mode="single"
        today={today}
        selected={today}
        defaultMonth={today}
        onSelect={() => {}}
      />
    );

    const day = getByTestId('day-2026-07-10');
    expect(day).toHaveAttribute('data-selected-single', 'true');
    expect(day).not.toHaveClass('border-brand-500');
    expect(day).not.toHaveClass('text-brand-500');
    expect(day.closest('td')).not.toHaveClass('border');
  });

  it('keeps other days unmarked and hides the mark when showTodayStyle is off', () => {
    const { getByTestId, rerender } = render(
      <Calendar mode="single" today={today} defaultMonth={today} />
    );
    expect(getByTestId('day-2026-07-11')).not.toHaveClass('border-brand-500');

    rerender(
      <Calendar
        mode="single"
        today={today}
        defaultMonth={today}
        showTodayStyle={false}
      />
    );
    const day = getByTestId('day-2026-07-10');
    expect(day).not.toHaveClass('border-brand-500');
    expect(day.closest('td')).not.toHaveClass('border');
  });
});
