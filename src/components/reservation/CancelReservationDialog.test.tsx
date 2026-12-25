import { fireEvent, render, screen } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';

import { getAnalyticsClickPayloadFromElement } from '@/lib/analytics';
import type { Reservation } from '@/types/reservation';

import CancelReservationDialog from './CancelReservationDialog';

vi.mock('@/lib/analytics', async (importOriginal) => {
  const actual = await importOriginal<typeof import('@/lib/analytics')>();
  return {
    ...actual,
    trackEvent: vi.fn(),
  };
});

vi.mock('@/components/ui/use-toast', async () => {
  const { useToastMockFactory } = await import('@/test/mocks/useToast');
  return useToastMockFactory();
});

describe('CancelReservationDialog', () => {
  const mockReservation: Reservation = {
    id: 'res-301',
    name: 'Dana Mentor',
    roleLine: 'Mentor',
    date: '2026-08-10',
    time: '2:00 PM – 2:30 PM',
    dtstart: Math.floor(new Date('2026-08-10T14:00:00Z').getTime() / 1000),
    dtend: Math.floor(new Date('2026-08-10T14:30:00Z').getTime() / 1000),
    messages: [],
    menteeMessage: { content: '想請教職涯規劃的問題。' },
    scheduleId: 301,
    version: 1,
    senderUserId: 'user-mentee',
    participantUserId: 'user-mentor',
  };

  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('renders a grey cancel trigger (44px, no fill on mobile) and keeps the destructive confirm button (#1061)', () => {
    render(<CancelReservationDialog reservation={mockReservation} />);

    const trigger = screen.getByRole('button', { name: '取消預約' });
    expect(trigger).toHaveClass(
      'bg-transparent',
      'sm:bg-background-bottom',
      'text-text-secondary',
      'text-sm',
      'font-normal',
      'h-11',
      'rounded-2xl'
    );
    expect(trigger).not.toHaveClass('bg-status-error-default');
    expect(trigger).not.toHaveClass('min-h-9');

    fireEvent.click(trigger);

    const confirmButtons = screen.getAllByRole('button', { name: '取消預約' });
    const confirmButton = confirmButtons[confirmButtons.length - 1];
    expect(confirmButton).toHaveClass('bg-status-error-default');
    expect(confirmButton).toHaveClass('hover:bg-status-error-active');
  });

  it('disables the confirm button until a reason is entered, then calls onConfirmCancel with it', () => {
    const onConfirmCancel = vi.fn();
    render(
      <CancelReservationDialog
        reservation={mockReservation}
        onConfirmCancel={onConfirmCancel}
      />
    );

    fireEvent.click(screen.getByRole('button', { name: '取消預約' }));

    const confirmButtons = screen.getAllByRole('button', { name: '取消預約' });
    const confirmButton = confirmButtons[confirmButtons.length - 1];
    expect(confirmButton).toBeDisabled();

    fireEvent.change(screen.getByPlaceholderText(/您好 Dana/), {
      target: { value: '臨時有事無法出席' },
    });
    expect(confirmButton).not.toBeDisabled();

    fireEvent.click(confirmButton);

    expect(onConfirmCancel).toHaveBeenCalledWith({
      id: 'res-301',
      reason: '臨時有事無法出席',
    });
  });

  it('passes sourceRole through to the dismiss/confirm click payloads (X-Tracker #1031)', () => {
    render(
      <CancelReservationDialog
        reservation={mockReservation}
        sourceRole="mentor"
      />
    );
    fireEvent.click(screen.getByRole('button', { name: '取消預約' }));

    expect(
      getAnalyticsClickPayloadFromElement(
        screen.getByRole('button', { name: '維持預約' })
      )
    ).toEqual({
      buttonId: 'reservation_cancel_dismiss',
      location: 'reservation_reason_dialog',
      feature: 'reservation',
      metadata: { source_role: 'mentor', reservation_id: mockReservation.id },
    });
  });
});
