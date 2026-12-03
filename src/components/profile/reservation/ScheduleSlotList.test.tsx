import { fireEvent, render, screen } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';

import { PRIMARY_DISABLED_BG_CLASS } from '@/components/ui/button';
import type { BookingSlot } from '@/lib/profile/bookingAvailability';

import { BOOKED_SLOT_CLASSES, ScheduleSlotList } from './ScheduleSlotList';

describe('ScheduleSlotList', () => {
  const slots: BookingSlot[] = [
    {
      scheduleId: 101,
      start: new Date('2026-07-26T10:00:00Z'),
      end: new Date('2026-07-26T10:30:00Z'),
      isBooked: false,
      status: null,
    },
    {
      scheduleId: 102,
      start: new Date('2026-07-26T11:00:00Z'),
      end: new Date('2026-07-26T11:30:00Z'),
      isBooked: true,
      status: 'BOOKED',
    },
  ];

  it('renders interactive slot buttons with selection, disabled booked state, and analytics attributes', () => {
    const onSelectSlot = vi.fn();
    render(
      <ScheduleSlotList
        mode="interactive"
        slots={slots}
        monthLoaded={true}
        selectedSlot={slots[0]}
        onSelectSlot={onSelectSlot}
        mentorId="7482008160728084"
      />
    );

    expect(screen.getByText('當日可預約時段')).toBeInTheDocument();

    const openBtn = screen.getByRole('button', { name: /10:00/i });
    const bookedBtn = screen.getByRole('button', { name: /11:00/i });

    expect(openBtn).not.toBeDisabled();
    expect(openBtn).toHaveAttribute(
      'data-analytics-click',
      'profile_booking_slot_select'
    );
    expect(openBtn).toHaveAttribute(
      'data-analytics-param-mentor-id',
      '7482008160728084'
    );
    expect(bookedBtn).toBeDisabled();

    fireEvent.click(openBtn);
    expect(onSelectSlot).toHaveBeenCalledWith(slots[0]);
  });

  it('keeps each interactive time range on one line with tighter horizontal padding so it fits a 390px two-column grid (#1006)', () => {
    render(
      <ScheduleSlotList
        mode="interactive"
        slots={slots}
        monthLoaded={true}
        onSelectSlot={vi.fn()}
      />
    );

    const openBtn = screen.getByRole('button', { name: /10:00/i });
    expect(openBtn).toHaveClass('whitespace-nowrap', 'px-2', 'tabular-nums');
  });

  // #1010: the selected slot is the shared primary Button (Design Hub v25
  // light teal, white text); every slot keeps ONE no-offset focus ring (no
  // white offset band between neighbouring slots).
  it('renders the selected slot with the shared primary look and aria-pressed (#1010)', () => {
    const open: BookingSlot = { ...slots[0], scheduleId: 103 };
    const other: BookingSlot = {
      ...slots[0],
      scheduleId: 104,
      start: new Date('2026-07-26T12:00:00Z'),
      end: new Date('2026-07-26T12:30:00Z'),
    };
    render(
      <ScheduleSlotList
        mode="interactive"
        slots={[open, other, slots[1]]}
        monthLoaded={true}
        selectedSlot={open}
        onSelectSlot={vi.fn()}
      />
    );

    const selected = screen.getByRole('button', { name: /10:00/i });
    const unselected = screen.getByRole('button', { name: /12:00/i });
    const booked = screen.getByRole('button', { name: /11:00/i });

    expect(selected).toHaveAttribute('aria-pressed', 'true');
    expect(selected).toHaveClass(
      'bg-action-primary',
      'text-text-white',
      'hover:bg-brand-600',
      'rounded-2xl'
    );
    expect(selected).not.toHaveClass('bg-brand-500');
    expect(selected).not.toHaveClass('text-text-primary');

    expect(unselected).toHaveAttribute('aria-pressed', 'false');
    expect(unselected).not.toHaveClass('bg-action-primary');
    // Booked slots are not toggleable.
    expect(booked).not.toHaveAttribute('aria-pressed');

    for (const button of [selected, unselected]) {
      expect(button).toHaveClass(
        'focus-visible:ring-2',
        'focus-visible:ring-offset-0'
      );
      expect(button).not.toHaveClass('focus-visible:ring-offset-2');
    }
    // The light primary fill rings in brand-700 (--ds-focus).
    expect(selected).toHaveClass('focus-visible:ring-brand-700');
    expect(unselected).toHaveClass('focus-visible:ring-ring');
  });

  it('shows a selected slot that became booked in the grey booked style, not the primary disabled colour (#1010)', () => {
    // slots[1] is booked; it is still the selected slot (e.g. taken by
    // someone else after it was picked).
    render(
      <ScheduleSlotList
        mode="interactive"
        slots={slots}
        monthLoaded={true}
        selectedSlot={slots[1]}
        onSelectSlot={vi.fn()}
      />
    );

    const taken = screen.getByRole('button', { name: /11:00/i });
    expect(taken).toBeDisabled();
    expect(taken).not.toHaveAttribute('aria-pressed');
    for (const cls of BOOKED_SLOT_CLASSES.split(' ')) {
      expect(taken).toHaveClass(cls);
    }
    // One class per assertion: a negated multi-class toHaveClass only fails
    // when ALL of them are present.
    for (const cls of [
      'bg-action-primary',
      'text-text-white',
      'hover:bg-brand-600',
      PRIMARY_DISABLED_BG_CLASS,
      'aria-busy:disabled:bg-action-primary',
    ]) {
      expect(taken).not.toHaveClass(cls);
    }
  });

  it('renders read-only slot badges without button elements in readonly mode', () => {
    render(
      <ScheduleSlotList mode="readonly" slots={[slots[0]]} monthLoaded={true} />
    );

    expect(screen.getByText('當日可預約時段')).toBeInTheDocument();
    expect(screen.getByText(/10:00/i)).toBeInTheDocument();
    expect(screen.queryByRole('button')).not.toBeInTheDocument();
  });

  it('renders loading and empty states across both modes', () => {
    const { rerender } = render(
      <ScheduleSlotList mode="readonly" slots={[]} monthLoaded={false} />
    );
    expect(screen.getByText('讀取中…')).toHaveAttribute('aria-busy', 'true');

    rerender(
      <ScheduleSlotList mode="readonly" slots={[]} monthLoaded={true} />
    );
    expect(screen.getByText('無可預約的時段')).toBeInTheDocument();
  });
});
