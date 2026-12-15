import { fireEvent, render, screen } from '@testing-library/react';
import dayjs from 'dayjs';
import { beforeEach, describe, expect, it, vi } from 'vitest';

import { getAnalyticsClickPayloadFromElement } from '@/lib/analytics';

import { ScheduleCalendar } from './ScheduleCalendar';

const { trackButtonClickMock } = vi.hoisted(() => ({
  trackButtonClickMock: vi.fn(),
}));

vi.mock('@/lib/analytics', async (importOriginal) => ({
  ...(await importOriginal<typeof import('@/lib/analytics')>()),
  trackButtonClick: trackButtonClickMock,
}));

describe('ScheduleCalendar', () => {
  const today = dayjs();
  const formattedTodayStr = today.format('YYYY-MM-DD');
  const formattedTomorrowStr = today.add(1, 'day').format('YYYY-MM-DD');

  const defaultProps = {
    selected: today.toDate(),
    onSelect: vi.fn(),
    onMonthChange: vi.fn(),
    allowedDates: [formattedTodayStr, formattedTomorrowStr],
    showTodayStyle: true,
  };

  it('renders calendar days successfully', () => {
    render(<ScheduleCalendar {...defaultProps} />);

    // Check that we can see calendar cells. Queried by test id (not by day
    // number text) because a leading padding day from the previous month can
    // share the same day-of-month number as today, which would otherwise
    // match multiple elements.
    expect(screen.getByTestId('day-' + formattedTodayStr)).toBeInTheDocument();
  });

  it('does not render status dots when getDateStatus is not provided', () => {
    render(<ScheduleCalendar {...defaultProps} />);

    const dot = screen.queryByTestId(`status-dot-${formattedTodayStr}`);
    expect(dot).not.toBeInTheDocument();
  });

  it('renders a yellow status dot when getDateStatus returns PENDING', () => {
    const getDateStatus = vi.fn((date: Date) =>
      dayjs(date).format('YYYY-MM-DD') === formattedTodayStr
        ? ('PENDING' as const)
        : null
    );

    render(
      <ScheduleCalendar {...defaultProps} getDateStatus={getDateStatus} />
    );

    const dot = screen.getByTestId(`status-dot-${formattedTodayStr}`);
    expect(dot).toBeInTheDocument();
    expect(dot).toHaveClass('bg-status-warning-default');
  });

  it('renders a green status dot when getDateStatus returns BOOKED', () => {
    const getDateStatus = vi.fn((date: Date) =>
      dayjs(date).format('YYYY-MM-DD') === formattedTomorrowStr
        ? ('BOOKED' as const)
        : null
    );

    render(
      <ScheduleCalendar {...defaultProps} getDateStatus={getDateStatus} />
    );

    const dot = screen.getByTestId(`status-dot-${formattedTomorrowStr}`);
    expect(dot).toBeInTheDocument();
    expect(dot).toHaveClass('bg-status-success-default');
  });

  it('renders no status dot when getDateStatus returns null', () => {
    const getDateStatus = vi.fn(() => null);

    render(
      <ScheduleCalendar {...defaultProps} getDateStatus={getDateStatus} />
    );

    const dot = screen.queryByTestId(`status-dot-${formattedTodayStr}`);
    expect(dot).not.toBeInTheDocument();
  });

  it('stacks the status dot above the day button even when the day is focused/selected', () => {
    // Regression guard: CalendarDayButton gets z-10 when its day cell is
    // focused (group-data-[focused=true]/day:z-10 in ui/calendar.tsx),
    // which previously painted over this dot (no z-index of its own) and
    // hid it whenever the dotted date was clicked.
    const getDateStatus = vi.fn((date: Date) =>
      dayjs(date).format('YYYY-MM-DD') === formattedTodayStr
        ? ('PENDING' as const)
        : null
    );

    render(
      <ScheduleCalendar {...defaultProps} getDateStatus={getDateStatus} />
    );

    const dot = screen.getByTestId(`status-dot-${formattedTodayStr}`);
    expect(dot).toHaveClass('z-20');
  });

  it('positions the status dot tangent to the day circle for size="profile"', () => {
    // Regression guard for the tangent-placement math: the dot's center is
    // pushed out from the circle's rim by its own radius (via calc()),
    // rather than sitting directly on the rim, so it touches the circle
    // instead of overlapping it. See ScheduleCalendar.tsx for the geometry.
    const getDateStatus = vi.fn((date: Date) =>
      dayjs(date).format('YYYY-MM-DD') === formattedTodayStr
        ? ('PENDING' as const)
        : null
    );

    render(
      <ScheduleCalendar
        {...defaultProps}
        size="profile"
        getDateStatus={getDateStatus}
      />
    );

    const dot = screen.getByTestId(`status-dot-${formattedTodayStr}`);
    expect(dot).toHaveClass('top-[calc(14.6447%-1.4142px)]');
    expect(dot).toHaveClass('right-[calc(14.6447%-1.4142px)]');
    expect(dot).toHaveClass('md:top-[calc(14.6447%-2.1213px)]');
    expect(dot).toHaveClass('md:right-[calc(14.6447%-2.1213px)]');
    expect(dot).toHaveClass('translate-x-1/2');
    expect(dot).toHaveClass('-translate-y-1/2');
  });

  it('keeps the inset dot positioning for the default (compact) size', () => {
    const getDateStatus = vi.fn((date: Date) =>
      dayjs(date).format('YYYY-MM-DD') === formattedTodayStr
        ? ('PENDING' as const)
        : null
    );

    render(
      <ScheduleCalendar {...defaultProps} getDateStatus={getDateStatus} />
    );

    const dot = screen.getByTestId(`status-dot-${formattedTodayStr}`);
    expect(dot).toHaveClass('top-0.5');
    expect(dot).toHaveClass('right-0.5');
    expect(dot).toHaveClass('sm:top-1');
    expect(dot).toHaveClass('sm:right-1');
  });

  it('renders error overlay when hasError is true and calls onRetry on button click', () => {
    const onRetry = vi.fn();
    render(
      <ScheduleCalendar {...defaultProps} hasError={true} onRetry={onRetry} />
    );

    expect(
      screen.getByText('無法載入導師時段，請檢查網路連線')
    ).toBeInTheDocument();

    const retryBtn = screen.getByRole('button', { name: '重新嘗試' });
    expect(retryBtn).toBeInTheDocument();

    retryBtn.click();
    expect(onRetry).toHaveBeenCalledTimes(1);
  });

  it('hides the error overlay when isMonthLoading is true to avoid overlap', () => {
    const onRetry = vi.fn();
    render(
      <ScheduleCalendar
        {...defaultProps}
        hasError={true}
        onRetry={onRetry}
        isMonthLoading={true}
      />
    );

    // The error overlay should NOT be in the document
    expect(
      screen.queryByText('無法載入導師時段，請檢查網路連線')
    ).not.toBeInTheDocument();

    const retryBtn = screen.queryByRole('button', { name: '重新嘗試' });
    expect(retryBtn).not.toBeInTheDocument();
  });

  it('disables all calendar dates when hasError is true', () => {
    render(<ScheduleCalendar {...defaultProps} hasError={true} />);

    const todayBtn = screen.getByTestId('day-' + formattedTodayStr);
    expect(todayBtn).toBeDisabled();
  });

  it('does not trigger onSelect when hasError is true and day is clicked', () => {
    const onSelect = vi.fn();
    render(
      <ScheduleCalendar {...defaultProps} hasError={true} onSelect={onSelect} />
    );

    const todayBtn = screen.getByTestId('day-' + formattedTodayStr);
    todayBtn.click();

    expect(onSelect).not.toHaveBeenCalled();
  });

  it('uses xl breakpoint for desktop two-column calendar cell and typography sizing when size="profile" (#803)', () => {
    const { container } = render(
      <ScheduleCalendar {...defaultProps} size="profile" />
    );

    const wrapper = container.firstElementChild;
    expect(wrapper).toHaveClass(
      'xl:[--cell-size:3.5rem]',
      'xl:[--calendar-day-font-size:1.25rem]',
      'xl:[--calendar-weekday-font-size:1rem]',
      'xl:[--calendar-caption-font-size:1rem]',
      'xl:[--calendar-chevron-size:1.25rem]'
    );
    expect(wrapper).not.toHaveClass(
      '2xl:[--cell-size:3.5rem]',
      '2xl:[--calendar-day-font-size:1.25rem]',
      '2xl:[--calendar-weekday-font-size:1rem]',
      '2xl:[--calendar-caption-font-size:1rem]',
      '2xl:[--calendar-chevron-size:1.25rem]'
    );
  });

  describe('booking analytics (X-Tracker #1030)', () => {
    const analytics = {
      buttonIdPrefix: 'profile_booking',
      location: 'profile_booking_card',
      mentorId: '7482008160728084',
    };

    beforeEach(() => {
      trackButtonClickMock.mockClear();
    });

    it('sends one date-select click with mentor_id and no date value', () => {
      render(<ScheduleCalendar {...defaultProps} analytics={analytics} />);

      screen.getByTestId('day-' + formattedTomorrowStr).click();

      expect(trackButtonClickMock).toHaveBeenCalledTimes(1);
      expect(trackButtonClickMock).toHaveBeenCalledWith({
        buttonId: 'profile_booking_date_select',
        location: 'profile_booking_card',
        feature: 'reservation',
        metadata: { mentor_id: '7482008160728084' },
      });
      expect(JSON.stringify(trackButtonClickMock.mock.calls)).not.toContain(
        formattedTomorrowStr
      );
    });

    it('does not send a click when the selected date is clicked again (deselect) or the calendar has an error', () => {
      const { unmount } = render(
        <ScheduleCalendar {...defaultProps} analytics={analytics} />
      );
      screen.getByTestId('day-' + formattedTodayStr).click();
      expect(trackButtonClickMock).not.toHaveBeenCalled();
      unmount();

      render(
        <ScheduleCalendar
          {...defaultProps}
          analytics={analytics}
          hasError={true}
        />
      );
      screen.getByTestId('day-' + formattedTomorrowStr).click();
      expect(trackButtonClickMock).not.toHaveBeenCalled();
    });

    it('sends a month-change click when navigating months', () => {
      // January of the current year, so the forward arrow is never at the
      // dropdown caption's navigation limit, whatever today's date is.
      render(
        <ScheduleCalendar
          {...defaultProps}
          selected={new Date(today.year(), 0, 15)}
          month={new Date(today.year(), 0, 1)}
          analytics={analytics}
        />
      );

      screen.getByRole('button', { name: /next month/i }).click();

      expect(trackButtonClickMock).toHaveBeenCalledTimes(1);
      expect(trackButtonClickMock).toHaveBeenCalledWith({
        buttonId: 'profile_booking_month_change',
        location: 'profile_booking_card',
        feature: 'reservation',
        metadata: { mentor_id: '7482008160728084' },
      });
    });

    it('sends one month-change click when a month is picked from the caption dropdown', () => {
      render(
        <ScheduleCalendar
          {...defaultProps}
          selected={new Date(today.year(), 0, 15)}
          month={new Date(today.year(), 0, 1)}
          analytics={analytics}
        />
      );

      const [monthSelect] = screen.getAllByRole('combobox');
      fireEvent.change(monthSelect, { target: { value: '1' } });

      expect(trackButtonClickMock).toHaveBeenCalledTimes(1);
      expect(trackButtonClickMock).toHaveBeenCalledWith(
        expect.objectContaining({ buttonId: 'profile_booking_month_change' })
      );
    });

    it('sends nothing when the parent changes the controlled month', () => {
      const { rerender } = render(
        <ScheduleCalendar
          {...defaultProps}
          selected={new Date(today.year(), 0, 15)}
          month={new Date(today.year(), 0, 1)}
          analytics={analytics}
        />
      );

      rerender(
        <ScheduleCalendar
          {...defaultProps}
          selected={new Date(today.year(), 0, 15)}
          month={new Date(today.year(), 1, 1)}
          analytics={analytics}
        />
      );

      expect(trackButtonClickMock).not.toHaveBeenCalled();
    });

    it('labels the retry button as schedule_calendar_retry at the booking card location', () => {
      render(
        <ScheduleCalendar
          {...defaultProps}
          analytics={analytics}
          hasError={true}
          onRetry={vi.fn()}
        />
      );

      expect(
        getAnalyticsClickPayloadFromElement(
          screen.getByRole('button', { name: '重新嘗試' })
        )
      ).toEqual({
        buttonId: 'schedule_calendar_retry',
        location: 'profile_booking_card',
        feature: 'reservation',
      });
    });

    it('sends nothing when no analytics context is given (e.g. mentor schedule settings)', () => {
      const { unmount } = render(<ScheduleCalendar {...defaultProps} />);
      screen.getByTestId('day-' + formattedTomorrowStr).click();
      unmount();

      render(
        <ScheduleCalendar
          {...defaultProps}
          selected={new Date(today.year(), 0, 15)}
          month={new Date(today.year(), 0, 1)}
        />
      );
      screen.getByRole('button', { name: /next month/i }).click();
      expect(defaultProps.onMonthChange).toHaveBeenCalled();

      expect(trackButtonClickMock).not.toHaveBeenCalled();
    });
  });
});
