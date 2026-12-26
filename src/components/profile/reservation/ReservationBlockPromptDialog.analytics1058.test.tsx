import { render, screen } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';

import { getAnalyticsClickPayloadFromElement } from '@/lib/analytics';

import { ReservationBlockPromptDialog } from './ReservationBlockPromptDialog';

// X-Tracker #1058: the only way out after a booked slot blocks an edit (M4-4).

describe('ReservationBlockPromptDialog analytics (#1058)', () => {
  it('tags 前往預約管理 and leaves 取消 untracked', () => {
    render(
      <ReservationBlockPromptDialog
        open
        onOpenChange={vi.fn()}
        promptType="BOOKED"
        onNavigateToReservations={vi.fn()}
      />
    );
    expect(
      getAnalyticsClickPayloadFromElement(
        screen.getByRole('button', { name: '前往預約管理' })
      )
    ).toMatchObject({
      buttonId: 'schedule_block_prompt_go_reservations',
      location: 'schedule_block_prompt',
      feature: 'reservation',
    });
    expect(screen.getByRole('button', { name: '取消' })).not.toHaveAttribute(
      'data-analytics-click'
    );
  });
});
