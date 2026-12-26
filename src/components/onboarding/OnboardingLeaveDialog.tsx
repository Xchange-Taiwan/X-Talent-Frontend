'use client';

import { X } from 'lucide-react';

import { Button } from '@/components/ui/button';
import {
  Dialog,
  DialogClose,
  DialogContentFrame,
  DialogDescription,
  DialogOverlay,
  DialogPortal,
  DialogTitle,
} from '@/components/ui/dialog';
import { FOCUS_RING_NO_OFFSET_CLASSES } from '@/lib/ui/focusRing';
import { cn } from '@/lib/utils';

export interface OnboardingLeaveDialogProps {
  open: boolean;
  /** 繼續填寫, ×, Esc and a click on the backdrop. */
  onStay: () => void;
  /** 離開. */
  onLeave: () => void;
}

/**
 * 離開資料建立 (Bonny prototype, #1022), shared by the Mentee and Mentor
 * onboarding wizards: 440px wide (the screen minus 19px each side on phones),
 * 16px radius, 28px padding (23px up to 600px), the dialog shadow of the avatar
 * dialog, a 22px title, 14.72px secondary text and the two 44px buttons
 * right-aligned. The prototype's
 * Mentee dialog has no ×, its Mentor dialog has one; both use this one, with ×.
 *
 * 繼續填寫 comes first in the DOM, so it takes focus when the dialog opens
 * (the safe answer for Enter / Space); × is last, so Tab reaches it after 離開.
 */
export function OnboardingLeaveDialog({
  open,
  onStay,
  onLeave,
}: OnboardingLeaveDialogProps) {
  return (
    <Dialog
      open={open}
      onOpenChange={(nextOpen) => {
        if (!nextOpen) onStay();
      }}
    >
      <DialogPortal>
        <DialogOverlay className="bg-text-primary/[0.48] backdrop-blur-[2px]" />
        <DialogContentFrame
          className="border-background-border shadow-onboarding-dialog w-[calc(100%-38px)] max-w-[440px] gap-0 rounded-2xl p-[23px] min-[601px]:p-7 sm:rounded-2xl"
          data-testid="onboarding-leave-dialog"
        >
          <DialogTitle className="text-text-primary text-22 mb-3 leading-[1.35] font-medium tracking-[0.05em]">
            離開資料建立
          </DialogTitle>
          {/* The prototype's body text is 14.72px, between text-14 and text-base. */}
          {/* eslint-disable-next-line no-restricted-syntax -- exact prototype size (#1022) */}
          <DialogDescription className="text-text-secondary mb-6 text-[14.72px] leading-[1.65]">
            已填寫的資料會保留
          </DialogDescription>
          <div className="flex flex-row justify-end gap-2.5">
            <Button
              type="button"
              variant="outline"
              className="border-brand-600 text-brand-700 hover:bg-brand-50 hover:text-brand-700 min-w-[76px] font-normal"
              onClick={onStay}
              data-analytics-click="onboarding_leave_stay"
              data-analytics-location="onboarding_leave_dialog"
              data-analytics-feature="onboarding"
            >
              繼續填寫
            </Button>
            <Button
              type="button"
              onClick={onLeave}
              data-analytics-click="onboarding_leave_confirm"
              data-analytics-location="onboarding_leave_dialog"
              data-analytics-feature="onboarding"
            >
              離開
            </Button>
          </div>
          {/* Same close control as the avatar dialog: a 16px icon at top-4 /
            right-4 from sm, a round 44px touch target inside the corner on
            phones so its ring is not cut by the 16px rounded corner. */}
          <DialogClose
            className={cn(
              'ring-offset-background-white absolute top-[3px] right-[3px] flex h-11 w-11 items-center justify-center rounded-full opacity-70 transition-opacity hover:opacity-100 disabled:pointer-events-none sm:top-4 sm:right-4 sm:h-4 sm:w-4 sm:rounded-sm',
              FOCUS_RING_NO_OFFSET_CLASSES,
              'sm:focus-visible:ring-offset-2'
            )}
          >
            <X className="size-4" aria-hidden="true" />
            <span className="sr-only">關閉</span>
          </DialogClose>
        </DialogContentFrame>
      </DialogPortal>
    </Dialog>
  );
}
