import { fireEvent, render, screen } from '@testing-library/react';
import { fromPartial } from '@total-typescript/shoehorn';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

vi.mock('@/components/ui/use-toast', () => ({
  useToast: () => ({ toast: vi.fn(), dismiss: vi.fn() }),
}));

import { getAnalyticsClickPayloadFromElement } from '@/lib/analytics';
import type { Reservation } from '@/types/reservation';

import MeetingFeedbackDialog from './MeetingFeedbackDialog';

const reservation: Reservation = fromPartial<Reservation>({
  id: 'res-1037',
  name: 'Emily Chen',
  roleLine: 'UI/UX Designer',
  date: '2026/10/20',
  time: '19:00–19:30',
  messages: [],
  scheduleId: 100,
  dtstart: 1760000000,
  dtend: 1760001800,
  senderUserId: 1,
  participantUserId: 2,
  version: 0,
  feedback: { meetingHappened: null, rating: null, nextStep: 'ANSWER' },
});

const ratedReservation: Reservation = fromPartial<Reservation>({
  ...reservation,
  feedback: {
    meetingHappened: true,
    rating: {
      rating: 7,
      content: '原本已送出的評論內容',
      createdAt: 1760000000,
      updatedAt: 1760000000,
      authorName: '王＊明',
      isPublic: true,
    },
    nextStep: null,
  },
});

const payloadOf = (el: Element) => getAnalyticsClickPayloadFromElement(el);

/**
 * X-Tracker #1037: feedback entry and first-step clicks. Click counts only;
 * submitted feedback stays on reservation_feedback_submitted / the DB (#950).
 * Ratings, reasons and text never reach GA.
 */
describe('MeetingFeedbackDialog GA clicks (X-Tracker #1037)', () => {
  beforeEach(() => {
    if (typeof globalThis.ResizeObserver === 'undefined') {
      vi.stubGlobal(
        'ResizeObserver',
        class ResizeObserver {
          observe() {}
          unobserve() {}
          disconnect() {}
        }
      );
    }
  });

  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it('mentee 填寫回饋 trigger sends reservation_feedback_open with source_role mentee', () => {
    render(<MeetingFeedbackDialog reservation={reservation} />);
    expect(payloadOf(screen.getByRole('button', { name: '填寫回饋' }))).toEqual(
      {
        buttonId: 'reservation_feedback_open',
        feature: 'reservation',
        location: 'reservation_card',
        metadata: { source_role: 'mentee' },
      }
    );
  });

  it('mentor 確認會談 trigger sends reservation_feedback_open with source_role mentor', () => {
    render(
      <MeetingFeedbackDialog reservation={reservation} viewerRole="mentor" />
    );
    expect(payloadOf(screen.getByRole('button', { name: '確認會談' }))).toEqual(
      {
        buttonId: 'reservation_feedback_open',
        feature: 'reservation',
        location: 'reservation_card',
        metadata: { source_role: 'mentor' },
      }
    );
  });

  it('編輯 trigger sends reservation_feedback_edit_open (edit is mentee-only)', () => {
    render(
      <MeetingFeedbackDialog mode="edit" reservation={ratedReservation} />
    );
    expect(payloadOf(screen.getByRole('button', { name: '編輯' }))).toEqual({
      buttonId: 'reservation_feedback_edit_open',
      feature: 'reservation',
      location: 'reservation_feedback_block',
      metadata: { source_role: 'mentee' },
    });
  });

  it('disabled triggers send nothing', () => {
    const { unmount } = render(
      <MeetingFeedbackDialog reservation={reservation} disabled />
    );
    expect(
      payloadOf(screen.getByRole('button', { name: '填寫回饋' }))
    ).toBeNull();
    unmount();

    render(
      <MeetingFeedbackDialog
        mode="edit"
        reservation={ratedReservation}
        disabled
      />
    );
    expect(payloadOf(screen.getByRole('button', { name: '編輯' }))).toBeNull();
  });

  it('a custom trigger (auto-opened queue host) carries no feedback-open id', () => {
    render(
      <MeetingFeedbackDialog
        reservation={reservation}
        trigger={<span className="sr-only">待填會談回饋佇列</span>}
      />
    );
    expect(
      document.querySelector('[data-analytics-click^="reservation_feedback_"]')
    ).toBeNull();
  });

  it('step 1 下一步 sends feedback_step_next_click once enabled, nothing while disabled', () => {
    render(<MeetingFeedbackDialog reservation={reservation} />);
    fireEvent.click(screen.getByRole('button', { name: '填寫回饋' }));

    const next = screen.getByRole('button', { name: '下一步' });
    expect(payloadOf(next)).toBeNull();

    fireEvent.click(screen.getByRole('radio', { name: '有進行' }));
    expect(payloadOf(screen.getByRole('button', { name: '下一步' }))).toEqual({
      buttonId: 'feedback_step_next_click',
      feature: 'reservation',
      location: 'meeting_feedback_dialog',
    });
  });

  it('mentor step 1 確定送出 (submits directly) sends feedback_step_next_click', () => {
    render(
      <MeetingFeedbackDialog reservation={reservation} viewerRole="mentor" />
    );
    fireEvent.click(screen.getByRole('button', { name: '確認會談' }));
    expect(
      payloadOf(screen.getByRole('button', { name: '確定送出' }))
    ).toBeNull();

    fireEvent.click(screen.getByRole('radio', { name: '有進行' }));
    expect(payloadOf(screen.getByRole('button', { name: '確定送出' }))).toEqual(
      {
        buttonId: 'feedback_step_next_click',
        feature: 'reservation',
        location: 'meeting_feedback_dialog',
      }
    );
  });

  // X-Tracker #1059 tags 送出回饋 / 儲存; 上一步 and 取消 stay untracked.
  it('step 2 送出回饋 and edit 儲存 send #1059 ids; 上一步 / 取消 send nothing', () => {
    const { unmount } = render(
      <MeetingFeedbackDialog reservation={reservation} />
    );
    fireEvent.click(screen.getByRole('button', { name: '填寫回饋' }));
    fireEvent.click(screen.getByRole('radio', { name: '有進行' }));
    fireEvent.click(screen.getByRole('button', { name: '下一步' }));
    expect(
      payloadOf(screen.getByRole('button', { name: '上一步' }))
    ).toBeNull();
    expect(payloadOf(screen.getByRole('button', { name: '送出回饋' }))).toEqual(
      {
        buttonId: 'feedback_submit_click',
        feature: 'reservation',
        location: 'meeting_feedback_dialog',
      }
    );
    unmount();

    render(
      <MeetingFeedbackDialog mode="edit" reservation={ratedReservation} />
    );
    fireEvent.click(screen.getByRole('button', { name: '編輯' }));
    expect(payloadOf(screen.getByRole('button', { name: '取消' }))).toBeNull();
    expect(payloadOf(screen.getByRole('button', { name: '儲存' }))).toEqual({
      buttonId: 'feedback_edit_save_click',
      feature: 'reservation',
      location: 'meeting_feedback_dialog',
    });
  });

  it('falls back to reservation.viewerRole MENTOR when viewerRole is omitted', () => {
    render(
      <MeetingFeedbackDialog
        reservation={fromPartial<Reservation>({
          ...reservation,
          viewerRole: 'MENTOR',
        })}
      />
    );
    expect(payloadOf(screen.getByRole('button', { name: '確認會談' }))).toEqual(
      {
        buttonId: 'reservation_feedback_open',
        feature: 'reservation',
        location: 'reservation_card',
        metadata: { source_role: 'mentor' },
      }
    );
  });

  it('mentor 確定送出 sends nothing while submitting', async () => {
    render(
      <MeetingFeedbackDialog
        reservation={reservation}
        viewerRole="mentor"
        onSubmitFeedback={() => new Promise<void>(() => {})}
      />
    );
    fireEvent.click(screen.getByRole('button', { name: '確認會談' }));
    fireEvent.click(screen.getByRole('radio', { name: '有進行' }));
    fireEvent.click(screen.getByRole('button', { name: '確定送出' }));
    const busy = await screen.findByRole('button', { name: /送出中/ });
    expect(busy).toBeDisabled();
    expect(payloadOf(busy)).toBeNull();
  });

  it('mentor 沒有進行 → 下一步 sends feedback_step_next_click', () => {
    render(
      <MeetingFeedbackDialog reservation={reservation} viewerRole="mentor" />
    );
    fireEvent.click(screen.getByRole('button', { name: '確認會談' }));
    fireEvent.click(screen.getByRole('radio', { name: '沒有進行' }));
    expect(payloadOf(screen.getByRole('button', { name: '下一步' }))).toEqual({
      buttonId: 'feedback_step_next_click',
      feature: 'reservation',
      location: 'meeting_feedback_dialog',
    });
  });

  it('opening straight at the rating step (nextStep RATE) shows no step-1 click id', () => {
    render(
      <MeetingFeedbackDialog reservation={reservation} initialStep="rating" />
    );
    fireEvent.click(screen.getByRole('button', { name: '填寫回饋' }));
    expect(
      screen.getByRole('button', { name: '送出回饋' })
    ).toBeInTheDocument();
    expect(
      document.querySelector(
        '[data-analytics-click="feedback_step_next_click"]'
      )
    ).toBeNull();
  });

  it('auto-opened login queue (defaultOpen + hideTrigger) sends no open id but still tags step 1', () => {
    render(
      <MeetingFeedbackDialog
        reservation={reservation}
        queue={[reservation]}
        defaultOpen
        hideTrigger
      />
    );
    expect(
      document.querySelector('[data-analytics-click^="reservation_feedback_"]')
    ).toBeNull();
    expect(
      document.querySelector(
        '[data-analytics-click="feedback_step_next_click"]'
      )
    ).not.toBeNull();
  });
});
