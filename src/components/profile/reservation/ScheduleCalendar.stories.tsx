import type { Meta, StoryObj } from '@storybook/nextjs';
import dayjs from 'dayjs';

import {
  getScheduleCalendarEndMonth,
  ScheduleCalendar,
} from './ScheduleCalendar';

const meta: Meta<typeof ScheduleCalendar> = {
  title: '業務模組元件/個人檔案(Profile)/Reservation/ScheduleCalendar',
  component: ScheduleCalendar,
  tags: ['autodocs'],
};

export default meta;
type Story = StoryObj<typeof ScheduleCalendar>;

const today = dayjs();
const formattedTodayStr = today.format('YYYY-MM-DD');
const formattedTomorrowStr = today.add(1, 'day').format('YYYY-MM-DD');
const formattedNextWeekStr = today.add(7, 'day').format('YYYY-MM-DD');

export const Default: Story = {
  args: {
    selected: today.toDate(),
    showTodayStyle: true,
  },
};

export const WithAvailableDates: Story = {
  args: {
    selected: today.toDate(),
    showTodayStyle: true,
    highlightAvailableDates: true,
    disableEmptyDates: true,
    allowedDates: [
      formattedTodayStr,
      formattedTomorrowStr,
      formattedNextWeekStr,
    ],
  },
};

export const ProfileSize: Story = {
  args: {
    selected: today.toDate(),
    showTodayStyle: true,
    size: 'profile',
    highlightAvailableDates: true,
    allowedDates: [
      formattedTodayStr,
      formattedTomorrowStr,
      formattedNextWeekStr,
    ],
  },
};

/**
 * 導師個人頁預約卡的月曆：傳入 `analytics` 後，選日期與換月份送出
 * `button_click`（`profile_booking_date_select`／`profile_booking_month_change`，
 * 帶 `mentor_id`、`button_location=profile_booking_card`，不送日期值），
 * 載入失敗的「重新嘗試」標記為 `schedule_calendar_retry`（X-Tracker #1030）。
 * 外觀與 ProfileSize 相同。
 */
export const ProfileBookingWithAnalytics: Story = {
  args: {
    selected: today.toDate(),
    showTodayStyle: true,
    size: 'profile',
    highlightAvailableDates: true,
    disableEmptyDates: true,
    allowedDates: [
      formattedTodayStr,
      formattedTomorrowStr,
      formattedNextWeekStr,
    ],
    analytics: {
      buttonIdPrefix: 'profile_booking',
      location: 'profile_booking_card',
      mentorId: '7482008160728084',
    },
  },
};

export const Loading: Story = {
  args: {
    selected: today.toDate(),
    isMonthLoading: true,
  },
};

export const PastDisabled: Story = {
  args: {
    selected: today.toDate(),
    disablePastDates: true,
  },
};

export const WithStatusDots: Story = {
  args: {
    selected: today.toDate(),
    showTodayStyle: true,
    size: 'profile',
    allowedDates: [
      formattedTodayStr,
      formattedTomorrowStr,
      formattedNextWeekStr,
    ],
    getDateStatus: (date: Date) => {
      const dateKey = dayjs(date).format('YYYY-MM-DD');
      if (dateKey === formattedTodayStr) return 'PENDING';
      if (dateKey === formattedTomorrowStr) return 'BOOKED';
      return null;
    },
  },
};

const nextMonthCursor = today.add(1, 'month').startOf('month');
const nextMonthAvailableStr = nextMonthCursor
  .add(4, 'day')
  .format('YYYY-MM-DD');

// X-Tracker #1026: the calendar can move 12 months past the current month,
// across the year boundary. Starting on the last allowed month shows the
// next-month button disabled at the limit.
export const LastNavigableMonth: Story = {
  args: {
    selected: today.toDate(),
    month: getScheduleCalendarEndMonth(),
    showTodayStyle: true,
    size: 'profile',
  },
};

export const ControlledMonthCursor: Story = {
  args: {
    selected: today.toDate(),
    month: nextMonthCursor.toDate(),
    showTodayStyle: true,
    size: 'profile',
    highlightAvailableDates: true,
    allowedDates: [formattedTodayStr, nextMonthAvailableStr],
  },
};
