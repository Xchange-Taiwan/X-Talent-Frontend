'use client';

import React, { useRef } from 'react';

import { cn } from '@/lib/utils';

import { useFittedTagCount } from './useFittedTagCount';
import {
  WELCOME_CARD_THEMES,
  type WelcomeFlipCardVariant,
} from './welcomeCardTheme';

/**
 * Tag chip shared by both cards: One line only, a tag that still does not fit
 * ends in an ellipsis (Bonny Q3). Two sizes:
 * - `default` (mentor skills): 12px / 18px 400, .6px tracking, 5px 9px
 *   padding, 28px tall (Bonny v76 / v8, #1004).
 * - `comfortable` (mentee skills, #998): 13px / 22px 400, .65px tracking,
 *   7px 14px padding, 36px tall, 10px apart, as in the 12/06 prototype.
 */
const TAG_SIZE_CLASSES = {
  default: {
    row: 'gap-1.5',
    tag: 'px-[9px] py-[5px] text-xs leading-[18px] tracking-[0.6px]',
  },
  comfortable: {
    row: 'gap-2.5',
    tag: 'px-3.5 py-[7px] text-[13px] leading-[22px] tracking-[0.65px]',
  },
} as const;

export type WelcomeCardTagSize = keyof typeof TAG_SIZE_CLASSES;

const WELCOME_CARD_TAG_BASE_CLASSES =
  'inline-block max-w-full min-w-0 shrink truncate rounded-[20px] font-normal whitespace-nowrap';

// Keep in step with MORE_CHIP_CHROME_X_PX (9px padding + 1px border per side).
// self-center: a ~28px pill centred in the row, not stretched to the 36px
// height of comfortable tags (flex default align-items: stretch).
const MORE_CHIP_CLASSES =
  'border-background-border text-text-secondary inline-flex shrink-0 items-center self-center rounded-[20px] border px-[9px] py-1 text-xs leading-[18px]';

export interface WelcomeCardTagRowProps {
  variant: WelcomeFlipCardVariant;
  items: readonly { key: string; label: string }[];
  /** Tags not shown; rendered as a 「+N」 chip right after the last tag. */
  hiddenCount: number;
  size?: WelcomeCardTagSize;
  className?: string;
  'data-testid'?: string;
}

/**
 * A single, non-wrapping row of tags with an optional 「+N」 chip. Keeping it
 * on one row bounds the card height (Bonny Q3), and 「+N」 can never drop to
 * a line of its own at 390px (Q5). When the tags are too wide, trailing tags
 * fold into 「+N」 (measured after layout); a single tag left over truncates
 * while the chip, which cannot shrink, stays visible next to it.
 */
export function WelcomeCardTagRow({
  variant,
  items,
  hiddenCount,
  size = 'default',
  className,
  'data-testid': testId,
}: WelcomeCardTagRowProps) {
  const rowRef = useRef<HTMLDivElement>(null);
  const shownCount = useFittedTagCount(rowRef, items, hiddenCount);

  if (items.length === 0 && hiddenCount <= 0) return null;

  const shown = items.slice(0, Math.max(1, Math.min(shownCount, items.length)));
  const moreCount = hiddenCount + (items.length - shown.length);
  const sizeClasses = TAG_SIZE_CLASSES[size];

  return (
    <div
      ref={rowRef}
      data-testid={testId}
      className={cn(
        // Full width so clientWidth is the space available, not the content.
        // overflow-hidden: before the first measurement (SSR, hydration) all
        // tags are rendered, and the extras must never show outside the row.
        'flex w-full max-w-full min-w-0 flex-nowrap justify-center overflow-hidden',
        sizeClasses.row,
        className
      )}
    >
      {shown.map((item) => (
        <span
          key={item.key}
          data-welcome-tag=""
          className={cn(
            WELCOME_CARD_TAG_BASE_CLASSES,
            sizeClasses.tag,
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
