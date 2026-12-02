import type { Meta, StoryObj } from '@storybook/nextjs';
import { useState } from 'react';

import type { BookingSlot } from '@/lib/profile/bookingAvailability';

import { mockBookingSlots } from './__mocks__/reservationStories.mock';
import { ScheduleSlotList } from './ScheduleSlotList';

const meta: Meta<typeof ScheduleSlotList> = {
  title: '業務模組元件/個人檔案(Profile)/Reservation/ScheduleSlotList',
  component: ScheduleSlotList,
  tags: ['autodocs'],
};

export default meta;
type Story = StoryObj<typeof ScheduleSlotList>;

export const Loading: Story = {
  args: {
    mode: 'interactive',
    slots: [],
    monthLoaded: false,
    onSelectSlot: () => {},
  },
};

export const Empty: Story = {
  args: {
    mode: 'interactive',
    slots: [],
    monthLoaded: true,
    onSelectSlot: () => {},
  },
};

export const WithSlots: Story = {
  args: {
    mode: 'interactive',
    slots: mockBookingSlots,
    monthLoaded: true,
    selectedSlot: mockBookingSlots[0],
    onSelectSlot: () => {},
    mentorId: '7482008160728084',
  },
};

function SelectableSlots() {
  const [selected, setSelected] = useState<BookingSlot | null>(
    mockBookingSlots[0]
  );
  return (
    <div style={{ width: 350 }}>
      <ScheduleSlotList
        mode="interactive"
        slots={mockBookingSlots}
        monthLoaded
        selectedSlot={selected}
        onSelectSlot={setSelected}
      />
    </div>
  );
}

/**
 * 點選時段會切換已選：已選時段是共用主要按鈕（深青綠白字、`aria-pressed`），
 * 每個時段的鍵盤焦點都是一圈無 offset 的焦點框（#1010）。用 Tab 看焦點。
 */
export const InteractiveSelection: Story = {
  render: () => <SelectableSlots />,
};

export const ReadOnlyPreview: Story = {
  args: {
    mode: 'readonly',
    slots: mockBookingSlots.filter(
      (slot) => !slot.isBooked && slot.status === null
    ),
    monthLoaded: true,
  },
};

/** 350px column = 390px viewport minus 20px side padding (#1006). */
export const MobileTwoColumnWidth: Story = {
  args: WithSlots.args,
  decorators: [
    (Story) => (
      <div style={{ width: 350 }}>
        <Story />
      </div>
    ),
  ],
};
