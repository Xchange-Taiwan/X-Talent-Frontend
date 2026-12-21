import { render, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';

import { Dialog, DialogContent } from '@/components/ui/dialog';
import { getAnalyticsClickPayloadFromElement } from '@/lib/analytics';
import { resolveMeetingFeedbackFooterModel } from '@/schemas/meetingFeedbackSchema';

import { MeetingFeedbackFooter } from './MeetingFeedbackSteps';

// X-Tracker #1059: step-2 submit intent, compared with reservation_feedback_submitted.

function renderFooter(
  footerModel: ReturnType<typeof resolveMeetingFeedbackFooterModel>
) {
  render(
    <Dialog open>
      <DialogContent>
        <MeetingFeedbackFooter
          footerModel={footerModel}
          onNextFromAttendance={() => {}}
          onBackToAttendance={() => {}}
          onCancelEdit={() => {}}
        />
      </DialogContent>
    </Dialog>
  );
}

const meta = {
  location: 'meeting_feedback_dialog',
  feature: 'reservation',
};

describe('MeetingFeedbackFooter step 2 analytics (#1059)', () => {
  it('tags 送出回饋 on a new rating', () => {
    renderFooter(
      resolveMeetingFeedbackFooterModel({
        step: 'rating',
        role: 'mentee',
        values: { meetingHappened: true, rating: 9, content: '' },
      })
    );
    expect(
      getAnalyticsClickPayloadFromElement(
        screen.getByRole('button', { name: '送出回饋' })
      )
    ).toMatchObject({ buttonId: 'feedback_submit_click', ...meta });
    expect(screen.getByRole('button', { name: '上一步' })).not.toHaveAttribute(
      'data-analytics-click'
    );
  });

  it('tags 送出 on the mentor not-happened step', () => {
    renderFooter(
      resolveMeetingFeedbackFooterModel({
        step: 'not-happened',
        role: 'mentor',
        values: {
          meetingHappened: false,
          notHappenedReason: 'MENTEE_ABSENT',
          notHappenedNote: '',
        },
      })
    );
    expect(
      getAnalyticsClickPayloadFromElement(
        screen.getByRole('button', { name: '送出' })
      )
    ).toMatchObject({ buttonId: 'feedback_submit_click', ...meta });
  });

  it('tags 儲存 when editing an existing rating', () => {
    renderFooter(
      resolveMeetingFeedbackFooterModel({
        mode: 'edit',
        step: 'rating',
        values: { meetingHappened: true, rating: 8, content: '已填寫' },
      })
    );
    expect(
      getAnalyticsClickPayloadFromElement(
        screen.getByRole('button', { name: '儲存' })
      )
    ).toMatchObject({ buttonId: 'feedback_edit_save_click', ...meta });
    expect(screen.getByRole('button', { name: '取消' })).not.toHaveAttribute(
      'data-analytics-click'
    );
  });
});
