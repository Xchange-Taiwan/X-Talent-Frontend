'use client';

import React, { useLayoutEffect, useRef, useState } from 'react';

import { cn } from '@/lib/utils';

import {
  WELCOME_CARD_THEMES,
  type WelcomeFlipCardVariant,
} from './WelcomeFlipCard';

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

/**
 * How many leading tags fit on one row next to the 「+N」 chip (Bonny Q5:
 * 「+N」 stays next to the last visible tag). Drops tags from the end until
 * the row fits; always keeps at least one tag, which then truncates.
 */
export function countTagsThatFit({
  tagWidths,
  rowWidth,
  gap,
  baseHiddenCount,
  chipWidth,
}: {
  tagWidths: readonly number[];
  rowWidth: number;
  gap: number;
  /** Tags already left out before measuring (beyond the max of 3). */
  baseHiddenCount: number;
  /** Width of the 「+N」 chip for a given N. */
  chipWidth: (hidden: number) => number;
}): number {
  for (let shown = tagWidths.length; shown >= 1; shown -= 1) {
    const hidden = baseHiddenCount + (tagWidths.length - shown);
    const tags =
      tagWidths.slice(0, shown).reduce((sum, w) => sum + w, 0) +
      gap * (shown - 1);
    const total = tags + (hidden > 0 ? gap + chipWidth(hidden) : 0);
    // Half a pixel of slack for sub-pixel layout rounding.
    if (total <= rowWidth + 0.5) return shown;
  }
  return Math.min(1, tagWidths.length);
}

let measureCanvas: HTMLCanvasElement | null = null;

function textWidth(text: string, style: CSSStyleDeclaration): number {
  measureCanvas ??= document.createElement('canvas');
  const ctx = measureCanvas.getContext('2d');
  if (!ctx) return 0;
  ctx.font = `${style.fontWeight} ${style.fontSize} ${style.fontFamily}`;
  const spacing = parseFloat(style.letterSpacing) || 0;
  return ctx.measureText(text).width + spacing * Array.from(text).length;
}

function horizontalChrome(style: CSSStyleDeclaration): number {
  return (
    (parseFloat(style.paddingLeft) || 0) +
    (parseFloat(style.paddingRight) || 0) +
    (parseFloat(style.borderLeftWidth) || 0) +
    (parseFloat(style.borderRightWidth) || 0)
  );
}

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
  const [shownCount, setShownCount] = useState(items.length);
  const labels = items.map((item) => item.label).join('\u0000');

  useLayoutEffect(() => {
    const row = rowRef.current;
    if (!row) return;

    const fit = () => {
      const rowWidth = row.clientWidth;
      const firstTag = row.querySelector<HTMLElement>('[data-welcome-tag]');
      // No layout (SSR / jsdom) or nothing to measure: show everything.
      if (!rowWidth || !firstTag) return;
      const tagStyle = getComputedStyle(firstTag);
      const tagChrome = horizontalChrome(tagStyle);
      const gap = parseFloat(getComputedStyle(row).columnGap) || 0;
      // The chip has the same 12px font and 9px side padding plus a border.
      const chipChrome = tagChrome + 2;
      const next = countTagsThatFit({
        tagWidths: items.map(
          (item) => Math.ceil(textWidth(item.label, tagStyle)) + tagChrome
        ),
        rowWidth,
        gap,
        baseHiddenCount: hiddenCount,
        chipWidth: (hidden) =>
          Math.ceil(textWidth(`+${hidden}`, tagStyle)) + chipChrome,
      });
      setShownCount((prev) => (prev === next ? prev : next));
    };

    fit();
    const observer =
      typeof ResizeObserver === 'undefined' ? null : new ResizeObserver(fit);
    observer?.observe(row);
    void document.fonts?.ready.then(fit);
    return () => observer?.disconnect();
    // `labels` captures the item text; items is a fresh array every render.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [labels, hiddenCount]);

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
