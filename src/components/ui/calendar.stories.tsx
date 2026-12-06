import type { Meta, StoryObj } from '@storybook/nextjs';
import React, { useState } from 'react';

import { Calendar } from './calendar';

const meta: Meta<typeof Calendar> = {
  title: '基礎/原子元件/Calendar',
  component: Calendar,
  tags: ['autodocs'],
};

export default meta;
type Story = StoryObj<typeof Calendar>;

const CalendarDemo = (args: React.ComponentProps<typeof Calendar>) => {
  const [date, setDate] = useState<Date | undefined>(new Date());
  return (
    <div className="bg-background-white w-fit rounded-lg border p-4 shadow">
      <Calendar {...args} mode="single" selected={date} onSelect={setDate} />
      {date && (
        <p className="text-text-tertiary mt-4 text-center text-sm">
          您選取的日期是: {date.toLocaleDateString()}
        </p>
      )}
    </div>
  );
};

const CalendarProfileDemo = (args: React.ComponentProps<typeof Calendar>) => {
  const [date, setDate] = useState<Date | undefined>(new Date());
  return (
    <div className="bg-background-white w-fit rounded-lg border p-4 shadow">
      <Calendar
        {...args}
        variant="profile"
        mode="single"
        selected={date}
        onSelect={setDate}
      />
    </div>
  );
};

// 1. Basic Interactive Demo
export const Default: Story = {
  render: (args) => <CalendarDemo {...args} />,
};

// 2. Profile Variant
export const ProfileVariant: Story = {
  render: (args) => <CalendarProfileDemo {...args} />,
};

const STORY_TODAY = new Date(2026, 11, 5);

// 3. Today mark (#1011): one round mark on the day button; none when today is selected
export const TodayMark: Story = {
  name: '今天標記：正圓、已選今天時只剩選取圓（#1011）',
  render: (args) => (
    <div className="flex flex-wrap gap-6">
      {[undefined, STORY_TODAY].map((selected) => (
        <div
          key={selected ? 'selected' : 'unselected'}
          className="bg-background-white w-fit rounded-lg border p-4 shadow"
        >
          <p className="text-text-tertiary mb-2 text-sm">
            {selected ? '今天＝已選日期' : '今天未選取'}
          </p>
          <Calendar
            {...args}
            className="[--calendar-width:18rem]"
            variant="profile"
            mode="single"
            today={STORY_TODAY}
            defaultMonth={STORY_TODAY}
            selected={selected}
            onSelect={() => {}}
          />
        </div>
      ))}
    </div>
  ),
};
