import * as z from 'zod';

import {
  type FeedbackViewerRole,
  type LegacyNotHappenedReason,
  normalizeNotHappenedReason,
  NOT_HAPPENED_REASONS,
  resolveNotHappenedReasonForRole,
  type SubmitReservationFeedbackRequest,
  type UpdateReservationFeedbackRequest,
} from '@/types/reservationFeedback';

export const DEFAULT_MEETING_RATING = 10;
export const MIN_MEETING_RATING = 1;
export const MAX_MEETING_RATING = 10;
export const MAX_FEEDBACK_CONTENT_LENGTH = 1000;
export const MAX_NOT_HAPPENED_NOTE_LENGTH = 1000;

const FEEDBACK_CONTENT_MAX_ERROR = `評論內容不可超過 ${MAX_FEEDBACK_CONTENT_LENGTH} 字`;
const NOT_HAPPENED_NOTE_MAX_ERROR = `補充說明不可超過 ${MAX_NOT_HAPPENED_NOTE_LENGTH} 字`;
export const MENTOR_NOT_HAPPENED_WARNING_TEXT =
  '送出後不能修改。這場會談不會計入已完成場次，學員的評價也不會公開。';

const meetingRatingFieldSchema = z
  .number()
  .int('評分須為整數')
  .min(MIN_MEETING_RATING, `評分最低為 ${MIN_MEETING_RATING} 分`)
  .max(MAX_MEETING_RATING, `評分最高為 ${MAX_MEETING_RATING} 分`);

const feedbackContentFieldSchema = z
  .string()
  .max(MAX_FEEDBACK_CONTENT_LENGTH, FEEDBACK_CONTENT_MAX_ERROR);

const notHappenedNoteFieldSchema = z
  .string()
  .max(MAX_NOT_HAPPENED_NOTE_LENGTH, NOT_HAPPENED_NOTE_MAX_ERROR);

const notHappenedReasonFieldSchema = z.enum(NOT_HAPPENED_REASONS);

const happenedFeedbackFieldsSchema = z.object({
  rating: meetingRatingFieldSchema,
  content: feedbackContentFieldSchema,
});

const notHappenedFeedbackFieldsSchema = z
  .object({
    notHappenedReason: notHappenedReasonFieldSchema,
    notHappenedNote: z.string(),
  })
  .superRefine((values, ctx) => {
    if (values.notHappenedReason === 'OTHER') {
      const noteResult = notHappenedNoteFieldSchema.safeParse(
        values.notHappenedNote
      );
      if (!noteResult.success) {
        for (const issue of noteResult.error.issues) {
          ctx.addIssue({
            ...issue,
            path: ['notHappenedNote'],
          });
        }
      }
    }
  });

const updateMeetingFeedbackSchema = happenedFeedbackFieldsSchema;

const meetingFeedbackFormBaseSchema = z.object({
  meetingHappened: z.boolean().nullable(),
  rating: meetingRatingFieldSchema,
  content: z.string(),
  notHappenedReason: notHappenedReasonFieldSchema.nullable(),
  notHappenedNote: z.string(),
});

export function createMeetingFeedbackFormSchema(
  role: FeedbackViewerRole = 'mentee'
) {
  return meetingFeedbackFormBaseSchema.superRefine((values, ctx) => {
    if (values.meetingHappened === null) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ['meetingHappened'],
        message: '請選擇本次會談是否順利進行',
      });
      return;
    }

    if (values.meetingHappened === true) {
      if (role === 'mentor') {
        return;
      }

      const contentResult = feedbackContentFieldSchema.safeParse(
        values.content
      );
      if (!contentResult.success) {
        for (const issue of contentResult.error.issues) {
          ctx.addIssue({
            ...issue,
            path: ['content'],
          });
        }
      }
      return;
    }

    if (!values.notHappenedReason) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ['notHappenedReason'],
        message: '請選擇為何沒有成功進行',
      });
      return;
    }

    if (values.notHappenedReason === 'OTHER') {
      const noteResult = notHappenedNoteFieldSchema.safeParse(
        values.notHappenedNote
      );
      if (!noteResult.success) {
        for (const issue of noteResult.error.issues) {
          ctx.addIssue({
            ...issue,
            path: ['notHappenedNote'],
          });
        }
      }
    }
  });
}

export type MeetingFeedbackFormValues = z.infer<
  typeof meetingFeedbackFormBaseSchema
>;

export function toUpdateFeedbackPayload(values: {
  rating: number;
  content: string;
}): UpdateReservationFeedbackRequest | null {
  const parsed = updateMeetingFeedbackSchema.safeParse(values);
  if (!parsed.success) {
    return null;
  }

  return {
    rating: parsed.data.rating,
    content: parsed.data.content.trim(),
  };
}

export type MeetingFeedbackPayloadInput = Omit<
  MeetingFeedbackFormValues,
  'notHappenedReason'
> & {
  notHappenedReason: LegacyNotHappenedReason | null;
};

export function toSubmitFeedbackPayload(
  values: MeetingFeedbackPayloadInput,
  role: FeedbackViewerRole = 'mentee'
): SubmitReservationFeedbackRequest | null {
  if (values.meetingHappened === true) {
    if (role === 'mentor') {
      return {
        meeting_happened: true,
      };
    }

    const parsed = happenedFeedbackFieldsSchema.safeParse({
      rating: values.rating,
      content: values.content,
    });
    if (!parsed.success) {
      return null;
    }
    return {
      meeting_happened: true,
      feedback: {
        rating: parsed.data.rating,
        content: parsed.data.content.trim(),
      },
    };
  }

  if (values.meetingHappened === false) {
    const normalizedReason = values.notHappenedReason
      ? normalizeNotHappenedReason(values.notHappenedReason)
      : null;
    const parsed = notHappenedFeedbackFieldsSchema.safeParse({
      notHappenedReason: normalizedReason,
      notHappenedNote: values.notHappenedNote,
    });
    if (!parsed.success) {
      return null;
    }

    const trimmedNote =
      parsed.data.notHappenedReason === 'OTHER'
        ? parsed.data.notHappenedNote.trim()
        : '';

    return {
      meeting_happened: false,
      not_happened_reason: resolveNotHappenedReasonForRole(
        parsed.data.notHappenedReason,
        role
      ),
      ...(trimmedNote.length > 0 ? { note: trimmedNote } : {}),
    };
  }

  return null;
}

export type MeetingFeedbackStep = 'attendance' | 'rating' | 'not-happened';
export type MeetingFeedbackMode = 'create' | 'edit';
export type MeetingFeedbackPrimaryActionKind = 'next-step' | 'submit';
export type MeetingFeedbackSecondaryActionKind =
  'back-to-attendance' | 'cancel-edit';
export type MeetingFeedbackFooterLayoutVariant =
  'attendance' | 'rating' | 'mentee-not-happened' | 'mentor-not-happened';

export interface MeetingFeedbackPrimaryAction {
  label: string;
  type: 'button' | 'submit';
  disabled: boolean;
  actionKind: MeetingFeedbackPrimaryActionKind;
  isLoading: boolean;
}

export interface MeetingFeedbackSecondaryAction {
  label: string;
  type: 'button';
  disabled: boolean;
  actionKind: MeetingFeedbackSecondaryActionKind;
}

export interface MeetingFeedbackFooterModel {
  layoutVariant: MeetingFeedbackFooterLayoutVariant;
  primaryAction: MeetingFeedbackPrimaryAction;
  secondaryAction: MeetingFeedbackSecondaryAction | null;
}

export function canProceedAttendanceStep(
  meetingHappened: boolean | null
): boolean {
  return typeof meetingHappened === 'boolean';
}

export function canSubmitRatingStep(values: {
  rating?: number;
  content: string;
}): boolean {
  return happenedFeedbackFieldsSchema.safeParse({
    rating: values.rating ?? DEFAULT_MEETING_RATING,
    content: values.content,
  }).success;
}

export function canSubmitNotHappenedStep(values: {
  notHappenedReason: LegacyNotHappenedReason | null;
  notHappenedNote?: string;
}): boolean {
  if (!values.notHappenedReason) {
    return false;
  }
  return notHappenedFeedbackFieldsSchema.safeParse({
    notHappenedReason: normalizeNotHappenedReason(values.notHappenedReason),
    notHappenedNote: values.notHappenedNote ?? '',
  }).success;
}

/**
 * Which header the feedback dialog shows. One value instead of separate
 * isQueueMode / isMentor / isEditMode booleans, so the modes stay exclusive
 * and only one place decides who owns the close button and the title (#1024).
 *
 * Who renders the dialog's DialogTitle is decided only by
 * `headerOwnsDialogTitle(variant)` below, which both MeetingFeedbackHeader and
 * MeetingFeedbackDialog (for RatingStepContent) use.
 */
export type MeetingFeedbackHeaderVariant =
  'queue' | 'edit' | 'mentor' | 'mentee';

export interface ResolveMeetingFeedbackHeaderVariantInput {
  isEditMode: boolean;
  isQueueMode: boolean;
  isMentor: boolean;
}

export function resolveMeetingFeedbackHeaderVariant({
  isEditMode,
  isQueueMode,
  isMentor,
}: ResolveMeetingFeedbackHeaderVariantInput): MeetingFeedbackHeaderVariant {
  // Edit mode is mentee-only and never queued (useMeetingFeedbackController,
  // useFeedbackQueueMotion), so it wins over the other flags.
  if (isEditMode) return 'edit';
  if (isQueueMode) return 'queue';
  if (isMentor) return 'mentor';
  return 'mentee';
}

/**
 * True when the header's title row is the dialog's DialogTitle (`edit`:
 * 編輯回饋). The step content must then render its own heading as a plain
 * section heading, so the dialog always has exactly one DialogTitle (#1024).
 */
export function headerOwnsDialogTitle(
  variant: MeetingFeedbackHeaderVariant
): boolean {
  return variant === 'edit';
}

export interface ResolveMeetingFeedbackFooterModelInput {
  step: MeetingFeedbackStep;
  mode?: MeetingFeedbackMode;
  role?: FeedbackViewerRole;
  values: {
    meetingHappened: boolean | null;
    rating?: number;
    content?: string;
    notHappenedReason?: LegacyNotHappenedReason | null;
    notHappenedNote?: string;
  };
  hasRemainingQueueCard?: boolean;
  isSubmitting?: boolean;
  isTransitioningCard?: boolean;
  hasFieldError?: boolean;
}

export function resolveMeetingFeedbackFooterModel({
  step,
  mode = 'create',
  role = 'mentee',
  values,
  hasRemainingQueueCard = false,
  isSubmitting = false,
  isTransitioningCard = false,
  hasFieldError = false,
}: ResolveMeetingFeedbackFooterModelInput): MeetingFeedbackFooterModel {
  const isEditMode = mode === 'edit';
  const effectiveRole: FeedbackViewerRole = isEditMode ? 'mentee' : role;
  const effectiveStep: MeetingFeedbackStep = isEditMode ? 'rating' : step;
  const isMentor = !isEditMode && effectiveRole === 'mentor';
  const isBusy = isSubmitting || isTransitioningCard;

  if (effectiveStep === 'attendance') {
    if (isMentor && values.meetingHappened !== false) {
      if (values.meetingHappened === true) {
        return {
          layoutVariant: 'attendance',
          primaryAction: {
            label: isSubmitting ? '送出中...' : '確定送出',
            type: 'submit',
            disabled: isBusy,
            actionKind: 'submit',
            isLoading: isSubmitting,
          },
          secondaryAction: null,
        };
      }

      return {
        layoutVariant: 'attendance',
        primaryAction: {
          label: '確定送出',
          type: 'button',
          disabled: true,
          actionKind: 'submit',
          isLoading: false,
        },
        secondaryAction: null,
      };
    }

    return {
      layoutVariant: 'attendance',
      primaryAction: {
        label: '下一步',
        type: 'button',
        disabled: !canProceedAttendanceStep(values.meetingHappened) || isBusy,
        actionKind: 'next-step',
        isLoading: false,
      },
      secondaryAction: null,
    };
  }

  const canSubmitStep =
    effectiveStep === 'rating'
      ? !hasFieldError &&
        canSubmitRatingStep({
          rating: values.rating,
          content: values.content ?? '',
        })
      : !hasFieldError &&
        canSubmitNotHappenedStep({
          notHappenedReason: values.notHappenedReason ?? null,
          notHappenedNote: values.notHappenedNote ?? '',
        });

  const primaryLabel = isSubmitting
    ? isEditMode
      ? '儲存中...'
      : '送出中...'
    : isEditMode
      ? '儲存'
      : hasRemainingQueueCard
        ? '送出並填下一場'
        : isMentor
          ? '送出'
          : '送出回饋';

  const layoutVariant: MeetingFeedbackFooterLayoutVariant =
    effectiveStep === 'not-happened'
      ? isMentor
        ? 'mentor-not-happened'
        : 'mentee-not-happened'
      : 'rating';

  return {
    layoutVariant,
    primaryAction: {
      label: primaryLabel,
      type: 'submit',
      disabled: !canSubmitStep || isBusy,
      actionKind: 'submit',
      isLoading: isSubmitting,
    },
    secondaryAction: isEditMode
      ? {
          label: '取消',
          type: 'button',
          disabled: isSubmitting,
          actionKind: 'cancel-edit',
        }
      : {
          label: '上一步',
          type: 'button',
          disabled: isSubmitting,
          actionKind: 'back-to-attendance',
        },
  };
}
