'use client';

import React, { useRef } from 'react';

import { cn } from '@/lib/utils';

import { useFittedTagCount } from './useFittedTagCount';
import {
  WELCOME_CARD_THEMES,
  type WelcomeFlipCardVariant,
} from './welcomeCardTheme';

/**
 * Tag chip shared by both cards (mentor skills, mentee interests): 12px / 18px
 * 400 (Bonny v76 / v8 `--ds-profile-tag-line-height`), .6px tracking, 5px 9px
 * padding, 28px tall (D-2 design, #1004). One line only: a tag
 * that still does not fit ends in an ellipsis (Bonny Q3).
 */
export const WELCOME_CARD_TAG_BASE_CLASSES =
  'inline-block max-w-full min-w-0 shrink truncate rounded-[20px] px-[9px] py-[5px] text-xs leading-[18px] font-normal tracking-[0.6px] whitespace-nowrap';

const MORE_CHIP_CLASSES =
  'border-background-border text-text-secondary inline-flex shrink-0 items-center rounded-[20px] border px-[9px] py-1 text-xs leading-[18px]';

export interface WelcomeCardTagRowProps {
  variant: WelcomeFlipCardVariant;
  items: readonly { key: string; label: string }[];
  /** Tags not shown; rendered as a 「+N」 chip right after the last tag. */
  hiddenCount: number;
  className?: string;
  'data-testid'?: string;
}

/**
 * A single, non-wrapping row of tags with an optional 「+N」 chip. Keeping it
 * on one row bounds the card height (Bonny Q3), and 「+N」 can never drop to
 * a line of its own at 390px (Q5). When the tags are too wide, trailing tags
 * fold into 「+N」 (measured after layout); a single tag left over truncates.
 */
export function WelcomeCardTagRow({
  variant,
  items,
  hiddenCount,
  className,
  'data-testid': testId,
}: WelcomeCardTagRowProps) {
  const rowRef = useRef<HTMLDivElement>(null);
  const shownCount = useFittedTagCount(rowRef, items, hiddenCount);

  if (items.length === 0 && hiddenCount <= 0) return null;

  const shown = items.slice(0, Math.max(1, Math.min(shownCount, items.length)));
  const moreCount = hiddenCount + (items.length - shown.length);

  return (
    <div
      ref={rowRef}
      data-testid={testId}
      className={cn(
        // Full width so clientWidth is the space available, not the content.
        'flex w-full max-w-full min-w-0 flex-nowrap justify-center gap-1.5',
        className
      )}
    >
      {shown.map((item) => (
        <span
          key={item.key}
          data-welcome-tag=""
          className={cn(
            WELCOME_CARD_TAG_BASE_CLASSES,
            WELCOME_CARD_THEMES[variant].tag
          )}
        >
          {item.label}
        </span>
      ))}
      {moreCount > 0 && (
        <span data-testid="welcome-card-more" className={MORE_CHIP_CLASSES}>
          <span aria-hidden="true">+{moreCount}</span>
          <span className="sr-only">還有 {moreCount} 項</span>
        </span>
      )}
    </div>
  );
}
