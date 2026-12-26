'use client';

import { Info, Loader2 } from 'lucide-react';
import * as React from 'react';
import type { UseFormRegisterReturn } from 'react-hook-form';

import { FeedbackStarRating } from '@/components/reservation/FeedbackStarRating';
import { Button } from '@/components/ui/button';
import {
  DIALOG_TITLE_BASE_CLASSES,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import { Textarea } from '@/components/ui/textarea';
import { Tooltip } from '@/components/ui/tooltip';
import { cn } from '@/lib/utils';
import {
  MAX_FEEDBACK_CONTENT_LENGTH,
  MAX_NOT_HAPPENED_NOTE_LENGTH,
  type MeetingFeedbackFooterModel,
  MENTOR_NOT_HAPPENED_WARNING_TEXT,
} from '@/schemas/meetingFeedbackSchema';
import {
  getNotHappenedReasonsForRole,
  NOT_HAPPENED_REASON_LABELS,
  type NotHappenedReason,
} from '@/types/reservationFeedback';

import { FeedbackRadioOption } from './FeedbackRadioOption';

export interface AttendanceStepContentProps {
  meetingHappened: boolean | null;
  disabled?: boolean;
  onSelectMeetingHappened: (value: boolean) => void;
}

/**
 * Step titles keep DialogTitle's text-lg (18px) + leading-none. A `text-18`
 * here would replace both now that `cn()` knows the custom font sizes
 * (line-height 1 → 1.4), so only the colour and weight are set (#1007).
 */
export const FEEDBACK_STEP_TITLE_CLASSES = 'text-text-primary font-semibold';

export function AttendanceStepContent({
  meetingHappened,
  disabled = false,
  onSelectMeetingHappened,
}: AttendanceStepContentProps) {
  return (
    <>
      <DialogHeader className="space-y-1 text-left">
        <p className="text-brand-700 text-xs font-medium">
          步驟 1 / 2 · 確認會談
        </p>
        <DialogTitle className={FEEDBACK_STEP_TITLE_CLASSES}>
          這場會談是否順利進行？
        </DialogTitle>
        <DialogDescription className="text-text-secondary text-sm">
          先告訴我們這次會談的狀況。
        </DialogDescription>
      </DialogHeader>

      <div
        role="radiogroup"
        aria-label="這場會談是否順利進行"
        className="grid grid-cols-1 gap-2.5 sm:grid-cols-2 sm:gap-3"
      >
        {(
          [
            { label: '有進行', value: true },
            { label: '沒有進行', value: false },
          ] as const
        ).map((option) => (
          <FeedbackRadioOption
            key={option.label}
            name="meetingHappened"
            label={option.label}
            checked={meetingHappened === option.value}
            disabled={disabled}
            onSelect={() => onSelectMeetingHappened(option.value)}
          />
        ))}
      </div>
    </>
  );
}

export interface RatingStepContentProps {
  /**
   * The header already renders the dialog's DialogTitle (edit: 編輯回饋, see
   * `headerOwnsDialogTitle`). The step then drops the 步驟 2 / 2 line and shows
   * 為本次會議評分 as a section heading instead of the DialogTitle (#1024).
   */
  headerOwnsDialogTitle: boolean;
  rating: number;
  content: string;
  contentError?: string;
  contentFieldId: string;
  isSubmitting: boolean;
  contentRegistration: UseFormRegisterReturn;
  tooltipDismissSignal: number;
  onMaskTooltipOpenChange: (open: boolean) => void;
  onRatingChange: (value: number) => void;
}

export function RatingStepContent({
  headerOwnsDialogTitle,
  rating,
  content,
  contentError,
  contentFieldId,
  isSubmitting,
  contentRegistration,
  tooltipDismissSignal,
  onMaskTooltipOpenChange,
  onRatingChange,
}: RatingStepContentProps) {
  const hasContentError = Boolean(contentError);

  return (
    <>
      <DialogHeader
        className={cn(
          'relative z-20 space-y-1 text-left',
          // Design Hub #731 edit-feedback: 為本次會議評分 centre to the stars is
          // 63px on phones and 67px from sm up. This replaces the parent's space-y-4
          // (16px margin-bottom in Tailwind v4), which gives 70px (#1024).
          headerOwnsDialogTitle && 'mb-[9px] sm:mb-[13px]'
        )}
      >
        {headerOwnsDialogTitle ? null : (
          <p className="text-brand-700 text-xs font-medium">
            步驟 2 / 2 · 交流回饋
          </p>
        )}

        <div className="flex items-center gap-1.5">
          {headerOwnsDialogTitle ? (
            // A section heading with the step-title look; the DialogTitle
            // is in MeetingFeedbackHeader (#1024).
            <h3
              className={cn(
                DIALOG_TITLE_BASE_CLASSES,
                FEEDBACK_STEP_TITLE_CLASSES
              )}
            >
              為本次會議評分
            </h3>
          ) : (
            <DialogTitle className={FEEDBACK_STEP_TITLE_CLASSES}>
              為本次會議評分
            </DialogTitle>
          )}

          <Tooltip
            content="顯示時不會完整公開姓名與個人資料"
            side="right"
            align="center"
            pinOnClick
            dismissSignal={tooltipDismissSignal}
            onOpenChange={onMaskTooltipOpenChange}
            testId="feedback-name-masking-tooltip"
            contentClassName="w-max max-w-[calc(100vw-15rem)] px-2.5 py-1.5 sm:max-w-60"
          >
            <button
              type="button"
              aria-label="姓名遮罩說明"
              className="text-text-secondary hover:bg-background-bottom hover:text-text-primary focus-visible:ring-brand-500 inline-flex size-6 items-center justify-center rounded-sm transition-colors focus-visible:ring-2 focus-visible:outline-none"
            >
              <Info className="size-4" aria-hidden="true" />
            </button>
          </Tooltip>
        </div>

        <DialogDescription className="sr-only">
          請選擇 1 至 10 分並填寫選填文字回饋。
        </DialogDescription>
      </DialogHeader>

      <div className="space-y-2.5">
        <div className="flex items-baseline gap-2">
          <span className="text-text-primary text-sm font-medium">評分</span>
          <span data-testid="meeting-rating-value" className="tabular-nums">
            <span className="text-brand-700 text-lg font-semibold">
              {rating}
            </span>
            <span className="text-text-secondary text-xs"> / 10</span>
          </span>
        </div>

        <FeedbackStarRating
          value={rating}
          disabled={isSubmitting}
          ariaLabel="整體滿意度"
          onChange={onRatingChange}
        />
      </div>

      <div className="space-y-1.5">
        <label
          htmlFor={contentFieldId}
          className="text-text-primary block text-sm font-medium"
        >
          文字回饋{' '}
          <span className="text-text-secondary font-normal">（選填）</span>
        </label>
        <Textarea
          id={contentFieldId}
          placeholder="分享這次交流的收穫，或給導師一些建議⋯"
          rows={5}
          aria-invalid={hasContentError}
          disabled={isSubmitting}
          // Shared Textarea field style (#1010): 16px text on mobile, 2px
          // brand-700 focus ring with no offset.
          className="resize-none overflow-y-auto font-normal"
          {...contentRegistration}
        />
        <div className="flex items-center justify-between gap-2 text-xs">
          {contentError ? (
            <p role="alert" className="text-status-error-default">
              {contentError}
            </p>
          ) : (
            <span />
          )}
          <span
            data-testid="feedback-content-counter"
            className={cn(
              'tabular-nums',
              hasContentError
                ? 'text-status-error-default font-medium'
                : 'text-text-secondary'
            )}
          >
            {content.length} / {MAX_FEEDBACK_CONTENT_LENGTH}
          </span>
        </div>
      </div>
    </>
  );
}

export interface MentorNotHappenedWarningProps {
  className?: string;
}

export function MentorNotHappenedWarning({
  className,
}: MentorNotHappenedWarningProps) {
  return (
    <div
      role="note"
      data-testid="mentor-not-happened-warning"
      className={cn(
        'border-status-warning-border bg-status-warning-surface text-status-warning-text flex items-start gap-2 rounded-lg border px-3.5 py-2 text-xs leading-relaxed',
        className
      )}
    >
      <Info
        className="text-status-warning-text mt-0.5 size-4 shrink-0"
        aria-hidden="true"
      />
      <p>{MENTOR_NOT_HAPPENED_WARNING_TEXT}</p>
    </div>
  );
}

export interface NotHappenedStepContentProps {
  isMentor?: boolean;
  notHappenedReason: NotHappenedReason | null;
  notHappenedNote: string;
  noteError?: string;
  noteFieldId: string;
  isSubmitting: boolean;
  noteRegistration: UseFormRegisterReturn;
  onSelectReason: (reason: NotHappenedReason) => void;
}

export function NotHappenedStepContent({
  isMentor = false,
  notHappenedReason,
  notHappenedNote,
  noteError,
  noteFieldId,
  isSubmitting,
  noteRegistration,
  onSelectReason,
}: NotHappenedStepContentProps) {
  const reasonOptions = getNotHappenedReasonsForRole(
    isMentor ? 'mentor' : 'mentee'
  );
  const showNoteField = notHappenedReason === 'OTHER';
  const visibleNoteError = showNoteField ? noteError : undefined;
  const hasNoteError = Boolean(visibleNoteError);

  return (
    <>
      <DialogHeader className="space-y-0.5 text-left">
        <p className="text-brand-700 text-xs font-medium">
          步驟 2 / 2 · 會談狀況
        </p>
        <DialogTitle className={FEEDBACK_STEP_TITLE_CLASSES}>
          未進行會談的原因
        </DialogTitle>
        <DialogDescription className="sr-only">
          請選擇未進行會談的原因。
        </DialogDescription>
      </DialogHeader>

      <div>
        <div className="space-y-1.5">
          <p className="text-text-primary text-sm font-medium">
            為何沒有成功進行？
          </p>
          <div
            role="radiogroup"
            aria-label="為何沒有成功進行"
            className="space-y-1.5"
          >
            {reasonOptions.map((reason) => (
              <FeedbackRadioOption
                key={reason}
                name="notHappenedReason"
                value={reason}
                label={NOT_HAPPENED_REASON_LABELS[reason]}
                checked={notHappenedReason === reason}
                disabled={isSubmitting}
                density="compact"
                onSelect={() => onSelectReason(reason)}
              />
            ))}
          </div>
        </div>

        <div
          data-testid="not-happened-note-collapse"
          data-expanded={showNoteField ? 'true' : 'false'}
          aria-hidden={!showNoteField}
          className={cn(
            'grid transition-all duration-200 ease-out motion-reduce:transition-none',
            showNoteField
              ? 'visible mt-2.5 grid-rows-[1fr] opacity-100'
              : 'pointer-events-none invisible mt-0 grid-rows-[0fr] opacity-0'
          )}
        >
          <div
            data-testid="not-happened-note-clip"
            className="-mx-1.5 min-h-0 overflow-hidden px-1.5"
          >
            <div className="space-y-1 pt-0.5 pb-0.5">
              <label
                htmlFor={noteFieldId}
                className="text-text-primary block text-sm font-medium"
              >
                補充說明{' '}
                <span className="text-text-secondary font-normal">
                  （選填）
                </span>
              </label>
              <Textarea
                id={noteFieldId}
                rows={2}
                placeholder="說說發生了什麼事…"
                aria-invalid={hasNoteError}
                tabIndex={showNoteField ? undefined : -1}
                // Shared Textarea field style (#1010): 16px text on mobile,
                // 2px brand-700 ring; the clip above leaves room for it.
                className="min-h-12 resize-none overflow-y-auto py-1.5 font-normal"
                {...noteRegistration}
                disabled={isSubmitting || !showNoteField}
              />
              <div className="flex items-center justify-between gap-2 text-xs">
                {visibleNoteError ? (
                  <p role="alert" className="text-status-error-default">
                    {visibleNoteError}
                  </p>
                ) : (
                  <span />
                )}
                <span
                  data-testid="feedback-note-counter"
                  className={cn(
                    'tabular-nums',
                    hasNoteError
                      ? 'text-status-error-default font-medium'
                      : 'text-text-secondary'
                  )}
                >
                  {notHappenedNote.length} / {MAX_NOT_HAPPENED_NOTE_LENGTH}
                </span>
              </div>
            </div>
          </div>
        </div>
      </div>
    </>
  );
}

export interface MeetingFeedbackFooterProps {
  footerModel: MeetingFeedbackFooterModel;
  onNextFromAttendance: () => void;
  onBackToAttendance: () => void;
  onCancelEdit: () => void;
}

export function MeetingFeedbackFooter({
  footerModel,
  onNextFromAttendance,
  onBackToAttendance,
  onCancelEdit,
}: MeetingFeedbackFooterProps) {
  const { layoutVariant, primaryAction, secondaryAction } = footerModel;

  if (!secondaryAction) {
    return (
      <DialogFooter className="bg-background-white flex shrink-0 flex-row justify-end px-5 pt-2 pb-5 sm:space-x-0 sm:px-6 sm:pb-6">
        <Button
          key={`${primaryAction.actionKind}-${primaryAction.type}`}
          type={primaryAction.type}
          disabled={primaryAction.disabled}
          // X-Tracker #1037: step 1 primary (下一步, or the mentor's 確定送出).
          // Click only; a real submit stays on reservation_feedback_submitted.
          data-analytics-click="feedback_step_next_click"
          data-analytics-feature="reservation"
          data-analytics-location="meeting_feedback_dialog"
          onClick={
            primaryAction.actionKind === 'next-step'
              ? onNextFromAttendance
              : undefined
          }
          // Shared primary Button (#1010); loading keeps the normal fill.
          loading={primaryAction.isLoading}
        >
          {primaryAction.isLoading ? (
            <>
              <Loader2 className="mr-1.5 size-4 animate-spin" />
              {primaryAction.label}
            </>
          ) : (
            primaryAction.label
          )}
        </Button>
      </DialogFooter>
    );
  }

  return (
    <DialogFooter
      className={cn(
        'bg-background-white flex shrink-0 flex-row items-center justify-between gap-3 px-5 sm:justify-between sm:space-x-0 sm:px-6',
        layoutVariant === 'mentor-not-happened'
          ? 'pt-1.5 pb-4 sm:pb-5'
          : layoutVariant === 'mentee-not-happened'
            ? 'border-background-border/70 border-t py-3 sm:py-3.5'
            : 'pt-1 pb-5 sm:pb-6'
      )}
    >
      <Button
        type="button"
        variant="ghost"
        disabled={secondaryAction.disabled}
        onClick={
          secondaryAction.actionKind === 'cancel-edit'
            ? onCancelEdit
            : onBackToAttendance
        }
        className="text-text-secondary hover:bg-background-bottom hover:text-text-primary px-2.5"
      >
        {secondaryAction.label}
      </Button>

      <Button
        type="submit"
        disabled={primaryAction.disabled}
        // X-Tracker #1059: step-2 submit intent; a real submit stays on
        // reservation_feedback_submitted.
        data-analytics-click={
          secondaryAction.actionKind === 'cancel-edit'
            ? 'feedback_edit_save_click'
            : 'feedback_submit_click'
        }
        data-analytics-location="meeting_feedback_dialog"
        data-analytics-feature="reservation"
        // Shared primary Button (#1010); loading keeps the normal fill.
        loading={primaryAction.isLoading}
      >
        {primaryAction.isLoading ? (
          <>
            <Loader2 className="mr-1.5 size-4 animate-spin" />
            {primaryAction.label}
          </>
        ) : (
          primaryAction.label
        )}
      </Button>
    </DialogFooter>
  );
}
