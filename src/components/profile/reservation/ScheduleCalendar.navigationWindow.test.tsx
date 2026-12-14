import { fireEvent, render, screen, within } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import {
  getScheduleCalendarEndMonth,
  SCHEDULE_CALENDAR_MONTHS_AHEAD,
  ScheduleCalendar,
} from './ScheduleCalendar';

// X-Tracker #1026: react-day-picker caps navigation at endOfYear(today) when
// captionLayout="dropdown" has no endMonth, so in December nobody could move
// to next year. The calendar must now reach SCHEDULE_CALENDAR_MONTHS_AHEAD
// months past the current month, for both the arrow and the swipe gesture.
describe('ScheduleCalendar navigation window (#1026)', () => {
  // Mid-December, the exact day the bug was reported.
  const FAKE_TODAY = new Date(2026, 11, 14, 10, 0, 0);

  beforeEach(() => {
    vi.useFakeTimers({ toFake: ['Date'] });
    vi.setSystemTime(FAKE_TODAY);
  });

  afterEach(() => {
    vi.useRealTimers();
  });

  const nextMonthButton = () =>
    screen.getByRole('button', { name: /next month/i });

  const swipeLeft = (el: Element) => {
    fireEvent.touchStart(el, { touches: [{ clientX: 300, clientY: 100 }] });
    fireEvent.touchMove(el, { touches: [{ clientX: 150, clientY: 100 }] });
    fireEvent.touchEnd(el, { touches: [] });
  };

  it('opens 12 months past the current month', () => {
    expect(SCHEDULE_CALENDAR_MONTHS_AHEAD).toBe(12);
    const end = getScheduleCalendarEndMonth(FAKE_TODAY);
    expect(end.getFullYear()).toBe(2027);
    expect(end.getMonth()).toBe(11);
    expect(end.getDate()).toBe(1);
  });

  it('lets the user go from December to January of next year with the next-month button', () => {
    const onMonthChange = vi.fn();
    render(
      <ScheduleCalendar
        selected={FAKE_TODAY}
        onMonthChange={onMonthChange}
        size="profile"
      />
    );

    const next = nextMonthButton();
    expect(next).not.toHaveAttribute('aria-disabled', 'true');
    expect(next).not.toBeDisabled();

    fireEvent.click(next);

    expect(onMonthChange).toHaveBeenCalledTimes(1);
    const target = onMonthChange.mock.calls[0][0] as Date;
    expect(target.getFullYear()).toBe(2027);
    expect(target.getMonth()).toBe(0);
  });

  it('offers next year in the year dropdown', () => {
    render(<ScheduleCalendar selected={FAKE_TODAY} size="profile" />);

    const yearOptions = screen.getAllByRole('combobox').flatMap((select) =>
      within(select)
        .queryAllByRole('option')
        .map((o) => o.textContent)
    );
    expect(yearOptions).toContain('2027');
    expect(yearOptions).not.toContain('2028');
  });

  it('still allows the month right before the limit to go forward', () => {
    render(
      <ScheduleCalendar selected={FAKE_TODAY} month={new Date(2027, 10, 1)} />
    );

    expect(nextMonthButton()).not.toHaveAttribute('aria-disabled', 'true');
  });

  it('disables the next-month button on the last allowed month', () => {
    render(
      <ScheduleCalendar selected={FAKE_TODAY} month={new Date(2027, 11, 1)} />
    );

    expect(nextMonthButton()).toHaveAttribute('aria-disabled', 'true');
  });

  it('swipes forward across the year boundary', () => {
    const onMonthChange = vi.fn();
    const { container } = render(
      <ScheduleCalendar selected={FAKE_TODAY} onMonthChange={onMonthChange} />
    );

    swipeLeft(container.firstElementChild as Element);

    expect(onMonthChange).toHaveBeenCalledTimes(1);
    const target = onMonthChange.mock.calls[0][0] as Date;
    expect(target.getFullYear()).toBe(2027);
    expect(target.getMonth()).toBe(0);
  });

  it('does not swipe past the last allowed month', () => {
    const onMonthChange = vi.fn();
    const { container } = render(
      <ScheduleCalendar
        selected={FAKE_TODAY}
        month={new Date(2027, 11, 1)}
        onMonthChange={onMonthChange}
      />
    );

    swipeLeft(container.firstElementChild as Element);

    expect(onMonthChange).not.toHaveBeenCalled();
  });
});
