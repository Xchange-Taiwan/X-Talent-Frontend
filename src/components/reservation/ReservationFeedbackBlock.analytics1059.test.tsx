import { render, screen } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';

import { getAnalyticsClickPayloadFromElement } from '@/lib/analytics';

import {
  ReservationFeedbackBottomToggle,
  ReservationFeedbackHeaderToggle,
} from './ReservationFeedbackBlock';

// X-Tracker #1059: do people come back to read the feedback after a session?

const headerAction = {
  kind: 'unpublicized-toggle',
  badgeLabel: '評價未公開',
  expandTooltip: '展開評價未公開說明',
  collapseTooltip: '收合評價未公開說明',
} as const;

const bottomAction = {
  kind: 'feedback-toggle',
  label: '查看回饋',
  badgeLabel: '已評價',
} as const;

describe('Reservation feedback toggles analytics (#1059)', () => {
  it.each([
    [false, 'expand'],
    [true, 'collapse'],
  ] as const)(
    'tags the header toggle (expanded=%s) with action %s',
    (isExpanded, action) => {
      render(
        <ReservationFeedbackHeaderToggle
          action={headerAction}
          isExpanded={isExpanded}
          onToggle={vi.fn()}
        />
      );
      expect(
        getAnalyticsClickPayloadFromElement(screen.getByRole('button'))
      ).toMatchObject({
        buttonId: 'reservation_feedback_toggle',
        location: 'reservation_history_card_header',
        feature: 'reservation',
        metadata: { action },
      });
    }
  );

  it.each([
    [false, 'expand'],
    [true, 'collapse'],
  ] as const)(
    'tags the bottom toggle (expanded=%s) with action %s',
    (isExpanded, action) => {
      render(
        <ReservationFeedbackBottomToggle
          action={bottomAction}
          isExpanded={isExpanded}
          onToggle={vi.fn()}
        />
      );
      expect(
        getAnalyticsClickPayloadFromElement(
          screen.getByRole('button', { name: '查看回饋' })
        )
      ).toMatchObject({
        buttonId: 'reservation_feedback_toggle',
        location: 'reservation_history_card_bottom',
        feature: 'reservation',
        metadata: { action },
      });
    }
  );
});
