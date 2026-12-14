import { fireEvent, render, screen } from '@testing-library/react';
import * as React from 'react';
import { describe, expect, it, vi } from 'vitest';

import { Dialog, DialogContent } from '@/components/ui/dialog';
import { resolveMeetingFeedbackFooterModel } from '@/schemas/meetingFeedbackSchema';

import {
  AttendanceStepContent,
  FEEDBACK_STEP_TITLE_CLASSES,
  MeetingFeedbackFooter,
  RatingStepContent,
  type RatingStepContentProps,
} from './MeetingFeedbackSteps';

describe('MeetingFeedbackFooter with footerModel', () => {
  it('renders Step 1 next-step button and triggers onNextFromAttendance', () => {
    const onNext = vi.fn();
    const footerModel = resolveMeetingFeedbackFooterModel({
      step: 'attendance',
      role: 'mentee',
      values: { meetingHappened: true },
    });

    render(
      <Dialog open>
        <DialogContent>
          <MeetingFeedbackFooter
            footerModel={footerModel}
            onNextFromAttendance={onNext}
            onBackToAttendance={() => {}}
            onCancelEdit={() => {}}
          />
        </DialogContent>
      </Dialog>
    );

    const nextBtn = screen.getByRole('button', { name: '下一步' });
    expect(nextBtn).toHaveAttribute('type', 'button');
    fireEvent.click(nextBtn);
    expect(onNext).toHaveBeenCalledTimes(1);
  });

  it('renders Step 2 queue primary action (送出並填下一場) and back button', () => {
    const onBack = vi.fn();
    const footerModel = resolveMeetingFeedbackFooterModel({
      step: 'rating',
      role: 'mentee',
      hasRemainingQueueCard: true,
      values: { meetingHappened: true, rating: 9, content: '' },
    });

    render(
      <Dialog open>
        <DialogContent>
          <MeetingFeedbackFooter
            footerModel={footerModel}
            onNextFromAttendance={() => {}}
            onBackToAttendance={onBack}
            onCancelEdit={() => {}}
          />
        </DialogContent>
      </Dialog>
    );

    expect(
      screen.getByRole('button', { name: '送出並填下一場' })
    ).toHaveAttribute('type', 'submit');

    fireEvent.click(screen.getByRole('button', { name: '上一步' }));
    expect(onBack).toHaveBeenCalledTimes(1);
  });

  it('renders edit mode cancel and save actions cleanly', () => {
    const onCancel = vi.fn();
    const footerModel = resolveMeetingFeedbackFooterModel({
      mode: 'edit',
      step: 'rating',
      values: { meetingHappened: true, rating: 8, content: '已填寫' },
    });

    render(
      <Dialog open>
        <DialogContent>
          <MeetingFeedbackFooter
            footerModel={footerModel}
            onNextFromAttendance={() => {}}
            onBackToAttendance={() => {}}
            onCancelEdit={onCancel}
          />
        </DialogContent>
      </Dialog>
    );

    expect(screen.getByRole('button', { name: '儲存' })).toHaveAttribute(
      'type',
      'submit'
    );
    fireEvent.click(screen.getByRole('button', { name: '取消' }));
    expect(onCancel).toHaveBeenCalledTimes(1);
  });
});

// #1010 (Design Hub v25): primary actions use the shared primary Button instead
// of the old brand-500 / dark-text override.
describe('MeetingFeedbackFooter primary button (#1010)', () => {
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

  function expectSharedPrimary(button: HTMLElement) {
    expect(button).toHaveClass(
      'bg-action-primary',
      'text-text-white',
      'rounded-2xl',
      'h-11',
      'hover:bg-brand-600'
    );
    for (const old of [
      'bg-brand-500',
      'text-text-primary',
      'hover:bg-brand-400',
      'rounded-md',
      'disabled:opacity-45',
    ]) {
      expect(button).not.toHaveClass(old);
    }
  }

  it('single-action footer (下一步) uses the shared primary', () => {
    renderFooter(
      resolveMeetingFeedbackFooterModel({
        step: 'attendance',
        role: 'mentee',
        values: { meetingHappened: true },
      })
    );
    const next = screen.getByRole('button', { name: '下一步' });
    expectSharedPrimary(next);
    expect(next).not.toHaveAttribute('aria-busy');
  });

  it('two-action footer submit uses the shared primary', () => {
    renderFooter(
      resolveMeetingFeedbackFooterModel({
        step: 'rating',
        role: 'mentee',
        values: { meetingHappened: true, rating: 9, content: '' },
      })
    );
    expectSharedPrimary(screen.getByRole('button', { name: '送出回饋' }));
  });

  it('marks the submitting button busy so it keeps the primary fill and stays readable', () => {
    renderFooter(
      resolveMeetingFeedbackFooterModel({
        step: 'rating',
        role: 'mentee',
        isSubmitting: true,
        values: { meetingHappened: true, rating: 9, content: '' },
      })
    );
    const busy = screen.getByRole('button', { name: /送出中/ });
    expect(busy).toBeDisabled();
    expect(busy).toHaveAttribute('aria-busy', 'true');
    expectSharedPrimary(busy);
  });

  it('mentor attendance 確定送出 (single action) is busy while submitting', () => {
    renderFooter(
      resolveMeetingFeedbackFooterModel({
        step: 'attendance',
        role: 'mentor',
        isSubmitting: true,
        values: { meetingHappened: true },
      })
    );
    const busy = screen.getByRole('button', { name: /送出中/ });
    expect(busy).toHaveAttribute('aria-busy', 'true');
    expectSharedPrimary(busy);
  });
});

describe('Meeting feedback step titles (#1007 cn() font sizes)', () => {
  it('keep the 18px / line-height 1 DialogTitle look without a competing text-18', () => {
    expect(FEEDBACK_STEP_TITLE_CLASSES).not.toMatch(/\btext-18\b/);

    render(
      <Dialog open>
        <DialogContent>
          <AttendanceStepContent
            meetingHappened={null}
            onSelectMeetingHappened={() => {}}
          />
        </DialogContent>
      </Dialog>
    );
    const title = screen.getByRole('heading', {
      name: '這場會談是否順利進行？',
    });
    // Base DialogTitle: text-lg (18px) + leading-none; colour from here.
    expect(title).toHaveClass(
      'text-lg',
      'leading-none',
      'font-semibold',
      'text-text-primary'
    );
    expect(title).not.toHaveClass('text-18');
  });
});

describe('RatingStepContent header (#1024 edit-feedback design)', () => {
  const baseProps: RatingStepContentProps = {
    headerOwnsDialogTitle: false,
    rating: 8,
    content: '',
    contentFieldId: 'content-field',
    isSubmitting: false,
    contentRegistration: {
      name: 'content',
      onChange: async () => {},
      onBlur: async () => {},
      ref: () => {},
    },
    tooltipDismissSignal: 0,
    onMaskTooltipOpenChange: () => {},
    onRatingChange: () => {},
  };

  function renderRatingStep(props: Partial<RatingStepContentProps>) {
    return render(
      <Dialog open>
        <DialogContent>
          <RatingStepContent {...baseProps} {...props} />
        </DialogContent>
      </Dialog>
    );
  }

  it('edit mode shows no eyebrow line and uses 為本次會議評分 as an h3 section heading with the masking ⓘ', () => {
    renderRatingStep({ headerOwnsDialogTitle: true });

    expect(screen.queryByText(/已送出回饋/)).not.toBeInTheDocument();
    expect(screen.queryByText(/不限次數編輯/)).not.toBeInTheDocument();
    expect(screen.queryByText(/步驟 2 \/ 2/)).not.toBeInTheDocument();
    // The dialog title (編輯回饋) lives in MeetingFeedbackHeader now.
    expect(screen.queryByText('編輯回饋')).not.toBeInTheDocument();

    const section = screen.getByRole('heading', {
      level: 3,
      name: '為本次會議評分',
    });
    expect(section).toHaveClass(
      'text-lg',
      'leading-none',
      'font-semibold',
      'text-text-primary'
    );
    expect(
      screen.getByRole('button', { name: '姓名遮罩說明' })
    ).toBeInTheDocument();
    // Tightens the gap to the stars to the Design Hub #731 spacing.
    expect(section.parentElement?.parentElement).toHaveClass(
      'mb-[9px]',
      'sm:mb-[13px]'
    );
  });

  it('create mode keeps the 步驟 2 / 2 eyebrow and 為本次會議評分 as the dialog title', () => {
    renderRatingStep({ headerOwnsDialogTitle: false });

    expect(screen.getByText('步驟 2 / 2 · 交流回饋')).toBeInTheDocument();
    expect(
      screen.getByRole('dialog', { name: '為本次會議評分' })
    ).toBeInTheDocument();
    expect(screen.queryByRole('heading', { level: 3 })).not.toBeInTheDocument();
    const title = screen.getByRole('heading', { name: '為本次會議評分' });
    expect(title.parentElement?.parentElement).not.toHaveClass('mb-[9px]');
  });
});
