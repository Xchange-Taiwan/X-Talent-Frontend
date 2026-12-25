import { fireEvent, render, screen } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';

import { getAnalyticsClickPayloadFromElement } from '@/lib/analytics';

import { JoinMeetButton } from './JoinMeetButton';

describe('JoinMeetButton', () => {
  it('outputs default reservation_card analytics attributes and omits source_role when sourceRole is undefined', () => {
    render(<JoinMeetButton onClick={vi.fn()} isPending={false} />);

    const btn = screen.getByRole('button', { name: '加入 Google Meet' });
    expect(btn).toHaveAttribute(
      'data-analytics-click',
      'reservation_join_meet'
    );
    expect(btn).toHaveAttribute(
      'data-analytics-event',
      'reservation_join_meet_click'
    );
    expect(btn).toHaveAttribute('data-analytics-feature', 'reservation');
    expect(btn).toHaveAttribute('data-analytics-location', 'reservation_card');
    expect(btn).not.toHaveAttribute('data-analytics-param-source-role');

    expect(getAnalyticsClickPayloadFromElement(btn)).toEqual({
      buttonId: 'reservation_join_meet',
      eventName: 'reservation_join_meet_click',
      feature: 'reservation',
      location: 'reservation_card',
    });
  });

  it('outputs source_role and custom analyticsLocation when provided', () => {
    render(
      <JoinMeetButton
        onClick={vi.fn()}
        isPending={false}
        sourceRole="mentor"
        analyticsLocation="confirmed_reservation_dialog"
      />
    );

    const btn = screen.getByRole('button', { name: '加入 Google Meet' });
    expect(btn).toHaveAttribute(
      'data-analytics-location',
      'confirmed_reservation_dialog'
    );
    expect(btn).toHaveAttribute('data-analytics-param-source-role', 'mentor');

    expect(getAnalyticsClickPayloadFromElement(btn)).toEqual({
      buttonId: 'reservation_join_meet',
      eventName: 'reservation_join_meet_click',
      feature: 'reservation',
      location: 'confirmed_reservation_dialog',
      metadata: {
        source_role: 'mentor',
      },
    });
  });

  it('disables button and suppresses declarative analytics payload while pending or disabled', () => {
    const { rerender } = render(
      <JoinMeetButton onClick={vi.fn()} isPending={true} sourceRole="mentee" />
    );

    const pendingBtn = screen.getByRole('button', { name: '加入 Google Meet' });
    expect(pendingBtn).toBeDisabled();
    // Busy (#1010): stays the primary fill while the meet link loads.
    expect(pendingBtn).toHaveAttribute('aria-busy', 'true');
    expect(pendingBtn).toHaveTextContent('載入中...');
    expect(getAnalyticsClickPayloadFromElement(pendingBtn)).toBeNull();

    rerender(
      <JoinMeetButton
        onClick={vi.fn()}
        isPending={false}
        disabled={true}
        sourceRole="mentee"
      />
    );
    const disabledBtn = screen.getByRole('button', {
      name: '加入 Google Meet',
    });
    expect(disabledBtn).toBeDisabled();
    expect(getAnalyticsClickPayloadFromElement(disabledBtn)).toBeNull();
  });

  describe('primary-button layout and text (#1061)', () => {
    it('renders the same 加入 Google Meet text at every width (no 加入會議 span)', () => {
      render(<JoinMeetButton onClick={vi.fn()} isPending={false} />);

      const btn = screen.getByRole('button', { name: '加入 Google Meet' });
      expect(btn).toHaveTextContent('加入 Google Meet');
      expect(btn).not.toHaveTextContent('加入會議');
      expect(btn.querySelector('span')).toBeNull();
    });

    it('is full width and 48px on mobile, auto width and 44px from sm, 16px radius, white on #2DC4BF', () => {
      render(<JoinMeetButton onClick={vi.fn()} isPending={false} />);

      const btn = screen.getByRole('button', { name: '加入 Google Meet' });
      expect(btn).toHaveClass(
        'h-12',
        'w-full',
        'sm:h-11',
        'sm:w-auto',
        'rounded-2xl',
        'bg-action-primary',
        'text-text-white',
        'text-sm',
        'font-normal'
      );
      expect(btn).not.toHaveClass('h-9');
      expect(btn).not.toHaveClass('rounded-lg');
    });

    it('keeps the loading label and fires onClick', () => {
      const onClick = vi.fn();
      const { rerender } = render(
        <JoinMeetButton onClick={onClick} isPending={false} />
      );
      fireEvent.click(screen.getByRole('button', { name: '加入 Google Meet' }));
      expect(onClick).toHaveBeenCalledTimes(1);

      rerender(<JoinMeetButton onClick={onClick} isPending />);
      expect(
        screen.getByRole('button', { name: '加入 Google Meet' })
      ).toHaveTextContent('載入中...');
    });
  });
});
