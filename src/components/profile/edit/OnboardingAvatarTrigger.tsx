'use client';

import { Camera } from 'lucide-react';
import Image from 'next/image';
import type { MouseEvent, ReactNode } from 'react';
import { useId } from 'react';

import { shouldUnoptimizeAvatarSrc } from '@/lib/avatar/avatarUrl';
import { FOCUS_RING_NO_OFFSET_CLASSES } from '@/lib/ui/focusRing';
import { cn } from '@/lib/utils';

interface OnboardingAvatarTriggerProps {
  src: string;
  userName?: string;
  /** The small line under the 編輯頭像 pill. */
  hint?: ReactNode;
  onClick: (event: MouseEvent<HTMLElement>) => void;
}

/**
 * Mentee registration, step 1 (Bonny 12/09 prototype, #1015): the avatar, 個人頭像,
 * an outlined 編輯頭像 pill and the hint are ONE button that opens the preset /
 * upload dialog. The p-1 / -m-1 gutter keeps the 2px focus ring inside the card.
 */
export function OnboardingAvatarTrigger({
  src,
  userName,
  hint,
  onClick,
}: OnboardingAvatarTriggerProps) {
  const hintId = useId();
  return (
    <button
      type="button"
      aria-label="編輯頭像"
      aria-haspopup="dialog"
      aria-describedby={hint ? hintId : undefined}
      data-testid="onboarding-avatar-trigger"
      onClick={onClick}
      className={cn(
        FOCUS_RING_NO_OFFSET_CLASSES,
        'group -m-1 grid w-fit cursor-pointer grid-cols-[auto_1fr] items-center gap-[13px] rounded-2xl p-1 text-left sm:gap-[22px]'
      )}
    >
      <span
        data-testid="onboarding-avatar-image"
        className="border-background-white shadow-onboarding-avatar relative block size-[76px] shrink-0 overflow-hidden rounded-full border-[3px] sm:size-[92px]"
      >
        <Image
          src={src}
          alt={userName ? `${userName} 的個人頭像` : '個人頭像'}
          fill
          sizes="92px"
          loading="eager"
          unoptimized={shouldUnoptimizeAvatarSrc(src)}
          className="object-cover"
        />
      </span>
      <span className="flex min-w-0 flex-col items-start gap-[11px]">
        <strong className="text-text-primary text-sm font-medium">
          個人頭像
        </strong>
        <span
          data-testid="onboarding-avatar-pill"
          className="border-brand-600 bg-background-white text-brand-700 group-hover:bg-brand-50 inline-flex h-11 shrink-0 items-center gap-2 rounded-2xl border px-5 text-sm font-normal whitespace-nowrap transition-colors duration-200 motion-reduce:transition-none"
        >
          <Camera className="size-4" aria-hidden="true" />
          編輯頭像
        </span>
        {hint && (
          <span
            id={hintId}
            className="text-text-tertiary text-13 leading-relaxed"
          >
            {hint}
          </span>
        )}
      </span>
    </button>
  );
}
