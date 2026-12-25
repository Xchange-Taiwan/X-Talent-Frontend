'use client';

import { MessageSquarePlus } from 'lucide-react';
import * as React from 'react';

import { Textarea } from '@/components/ui/textarea';
import {
  FOCUS_RING_CLASSES,
  FOCUS_WITHIN_RING_NO_OFFSET_CLASSES,
} from '@/lib/ui/focusRing';
import { cn } from '@/lib/utils';

interface ReplyMessageFieldProps {
  open: boolean;
  onOpen: () => void;
  disabled?: boolean;
  error?: string;
  textareaProps: React.ComponentProps<typeof Textarea>;
  toggleLabel?: string;
  fieldLabel?: string;
  placeholder?: string;
  /** Click-tracking attributes for the open toggle (X-Tracker #1031). */
  toggleAnalytics?: Record<`data-analytics-${string}`, string>;
}

/**
 * Toggle button + textarea for an optional reply message, shared by
 * AcceptReservationDialog (plain useState) and QuickReplyDialog
 * (react-hook-form). Open/close state stays owned by the caller since each
 * caller resets it differently on its own dialog's open/close lifecycle.
 */
export function ReplyMessageField({
  open,
  onOpen,
  disabled,
  error,
  textareaProps,
  toggleLabel = '附上回覆訊息（選填）',
  fieldLabel = '給學員的回覆（選填）',
  placeholder = '例如：屆時於 Google Meet 見,請先準備一份履歷。',
  toggleAnalytics,
}: ReplyMessageFieldProps) {
  if (!open) {
    return (
      <button
        type="button"
        onClick={onOpen}
        className={cn(
          'text-text-tertiary hover:text-text-primary flex items-center gap-1.5 rounded-sm text-sm',
          FOCUS_RING_CLASSES
        )}
        disabled={disabled}
        {...toggleAnalytics}
      >
        <MessageSquarePlus className="size-4" aria-hidden />
        {toggleLabel}
      </button>
    );
  }

  return (
    <div>
      <div className="mb-2 text-sm font-medium">{fieldLabel}</div>
      <div
        className={cn(
          'rounded-2xl border p-2 transition-shadow',
          FOCUS_WITHIN_RING_NO_OFFSET_CLASSES
        )}
      >
        <Textarea
          placeholder={placeholder}
          className="min-h-[96px] resize-y border-0 shadow-none focus-visible:ring-0 focus-visible:outline-none"
          {...textareaProps}
          disabled={disabled || textareaProps.disabled}
        />
      </div>
      {error ? (
        <p className="text-status-error-default mt-1 text-sm">{error}</p>
      ) : null}
    </div>
  );
}
