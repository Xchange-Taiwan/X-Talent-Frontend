'use client';

import { X } from 'lucide-react';
import * as React from 'react';

import { Avatar, AvatarFallback, AvatarImage } from '@/components/ui/avatar';
import { DialogTitle } from '@/components/ui/dialog';
import { Tooltip } from '@/components/ui/tooltip';
import { getAvatarThumbUrl } from '@/lib/avatar/getAvatarThumbUrl';
import { getInitials } from '@/lib/avatar/getInitials';
import { cn } from '@/lib/utils';
import {
  headerOwnsDialogTitle,
  type MeetingFeedbackHeaderVariant,
} from '@/schemas/meetingFeedbackSchema';
import type { Reservation } from '@/types/reservation';

export interface MeetingFeedbackHeaderProps {
  activeReservation: Reservation;
  queueItems: Reservation[];
  queueIndex: number;
  /**
   * Which header to show, from `resolveMeetingFeedbackHeaderVariant`:
   * - `queue`: 會談回饋 counter, progress bar and skip button (#740)
   * - `edit`: 編輯回饋 dialog title row above the mentor info (#731, #1024)
   * - `mentor`: 確認會談 title row above the mentor info
   * - `mentee`: mentor info row only, with the close button on it
   */
  variant: MeetingFeedbackHeaderVariant;
  isSubmitting: boolean;
  isTransitioningCard: boolean;
  tooltipDismissSignal: number;
  onSkipTooltipOpenChange: (open: boolean) => void;
  onCloseOrSkipClick: () => void;
}

/**
 * Design Hub #731 edit-feedback title: 20px / 700 / 28px, centred below `sm`
 * and left-aligned from `sm` up (#1024). `text-xl` replaces DialogTitle's
 * text-lg + leading-none through `cn()` (#1007).
 */
export const EDIT_FEEDBACK_TITLE_CLASSES =
  'text-text-primary min-w-0 flex-1 text-center text-xl font-bold sm:text-left';

const FEEDBACK_ICON_BUTTON_CLASSES =
  'text-text-secondary hover:bg-background-bottom hover:text-text-primary focus-visible:ring-brand-500 inline-flex size-7 shrink-0 items-center justify-center rounded-md transition-colors focus-visible:ring-2 focus-visible:outline-none disabled:pointer-events-none disabled:opacity-45';

/**
 * The X icon button used for both 關閉 and 略過 in the header. Extra props
 * are passed through so `Tooltip` can attach its handlers.
 */
const FeedbackIconButton = React.forwardRef<
  HTMLButtonElement,
  Omit<React.ButtonHTMLAttributes<HTMLButtonElement>, 'type' | 'className'>
>(({ 'aria-label': ariaLabel = '關閉回饋視窗', ...props }, ref) => (
  <button
    ref={ref}
    type="button"
    aria-label={ariaLabel}
    className={FEEDBACK_ICON_BUTTON_CLASSES}
    {...props}
  >
    <X className="size-4" aria-hidden="true" />
  </button>
));
FeedbackIconButton.displayName = 'FeedbackIconButton';

/**
 * Title rows above the mentor info. `edit` owns the dialog's DialogTitle
 * (its accessible name) in the Design Hub #731 style; `mentor` is a label.
 */
const FEEDBACK_TITLE_ROWS = {
  edit: { title: '編輯回饋' },
  mentor: { title: '確認會談' },
} as const satisfies Record<
  Extract<MeetingFeedbackHeaderVariant, 'edit' | 'mentor'>,
  { title: string }
>;

interface FeedbackTitleRowProps {
  variant: keyof typeof FEEDBACK_TITLE_ROWS;
  disabled: boolean;
  onClose: () => void;
}

/** Title + close button row above the mentor info (edit and mentor). */
function FeedbackTitleRow({
  variant,
  disabled,
  onClose,
}: FeedbackTitleRowProps) {
  const { title } = FEEDBACK_TITLE_ROWS[variant];
  const isDialogTitle = headerOwnsDialogTitle(variant);

  return (
    <div className="mb-3.5 flex items-center justify-between gap-3">
      {isDialogTitle ? (
        <>
          {/* Same width as the close button, so the title is truly centred
              on phones (Design Hub #731 mobile). */}
          <span
            aria-hidden="true"
            data-testid="feedback-title-row-spacer"
            className="size-7 shrink-0 sm:hidden"
          />
          <DialogTitle
            data-testid="feedback-dialog-title"
            className={EDIT_FEEDBACK_TITLE_CLASSES}
          >
            {title}
          </DialogTitle>
        </>
      ) : (
        <span
          data-testid="feedback-dialog-title"
          className="text-text-primary text-base font-semibold"
        >
          {title}
        </span>
      )}
      <FeedbackIconButton disabled={disabled} onClick={onClose} />
    </div>
  );
}
export function MeetingFeedbackHeader({
  activeReservation,
  queueItems,
  queueIndex,
  variant,
  isSubmitting,
  isTransitioningCard,
  tooltipDismissSignal,
  onSkipTooltipOpenChange,
  onCloseOrSkipClick,
}: MeetingFeedbackHeaderProps) {
  return (
    <div className="relative z-20 shrink-0 px-5 pt-5 sm:px-6 sm:pt-5">
      {variant === 'queue' ? (
        <div className="mb-3.5">
          <div className="flex items-center justify-between gap-3">
            <div className="flex items-baseline gap-2">
              <span className="text-text-primary text-base font-semibold">
                會談回饋
              </span>
              <span
                data-testid="feedback-queue-counter"
                className="text-text-tertiary text-xs tabular-nums"
              >
                第 {queueIndex + 1}／{queueItems.length} 場
              </span>
            </div>

            <Tooltip
              content="略過這場，下次登入再提醒；也可到歷史紀錄填寫。"
              side="bottom"
              align="end"
              dismissSignal={tooltipDismissSignal}
              onOpenChange={onSkipTooltipOpenChange}
              testId="feedback-skip-tooltip"
              contentClassName="w-60"
            >
              <FeedbackIconButton
                aria-label={`略過 ${activeReservation.name} 這場回饋`}
                disabled={isSubmitting || isTransitioningCard}
                onClick={onCloseOrSkipClick}
              />
            </Tooltip>
          </div>

          <div
            role="progressbar"
            aria-label="會談回饋進度"
            aria-valuemin={1}
            aria-valuemax={queueItems.length}
            aria-valuenow={queueIndex + 1}
            data-testid="feedback-queue-progressbar"
            className="mt-2.5 flex gap-1.5"
          >
            {queueItems.map((item, idx) => {
              const segmentState =
                idx < queueIndex
                  ? 'completed'
                  : idx === queueIndex
                    ? 'current'
                    : 'upcoming';

              return (
                <span
                  key={item.id}
                  data-state={segmentState}
                  data-active={idx <= queueIndex ? 'true' : 'false'}
                  className={cn(
                    'h-1 flex-1 rounded-full transition-colors duration-300',
                    segmentState === 'current'
                      ? 'bg-brand-700'
                      : segmentState === 'completed'
                        ? 'bg-brand-200'
                        : 'bg-background-border'
                  )}
                />
              );
            })}
          </div>
        </div>
      ) : variant === 'edit' || variant === 'mentor' ? (
        <FeedbackTitleRow
          variant={variant}
          disabled={isSubmitting}

          onClose={onCloseOrSkipClick}
        />
      ) : null}

      <div
        data-testid="feedback-mentor-header"
        className="flex items-center justify-between gap-3"
      >
        <div className="flex min-w-0 items-center gap-3">
          <Avatar
            data-clarity-mask="true"
            className="border-avatar-border/50 size-10 shrink-0 border"
          >
            <AvatarImage
              src={
                activeReservation.avatar?.trim()
                  ? getAvatarThumbUrl(activeReservation.avatar.trim())
                  : undefined
              }
              alt={activeReservation.name}
            />
            <AvatarFallback className="text-text-primary text-xs font-medium">
              {getInitials(activeReservation.name)}
            </AvatarFallback>
          </Avatar>

          <div className="min-w-0">
            <p
              data-clarity-mask="true"
              className="text-text-primary truncate text-sm font-semibold"
            >
              {activeReservation.name}
            </p>
            <p className="text-text-secondary truncate text-xs tabular-nums">
              {activeReservation.date} · {activeReservation.time}
            </p>
          </div>
        </div>

        {variant === 'mentee' ? (
          <FeedbackIconButton
            disabled={isSubmitting}
            onClick={onCloseOrSkipClick}
          />
        ) : null}
      </div>

      <div className="bg-background-border mt-3.5 h-px w-full" />
    </div>
  );
}
