'use client';

import { type RefObject, useState } from 'react';

import { useIsomorphicLayoutEffect } from '@/hooks/useIsomorphicLayoutEffect';

import {
  countTagsThatFit,
  horizontalChrome,
  MORE_CHIP_CHROME_X_PX,
  MORE_CHIP_FONT_SIZE_PX,
  textWidth,
} from './tagFit';

const LABEL_SEPARATOR = '\u0000';

/**
 * How many of `items` fit on the one-line tag row next to the 「+N」 chip
 * (Bonny Q5). Measures after layout and again on resize / font load; shows
 * everything where there is no layout (SSR / jsdom).
 *
 * items is a fresh array every render, so the effect depends on a stable
 * key of the labels (and hiddenCount) and reads labels back from that key.
 */
export function useFittedTagCount(
  rowRef: RefObject<HTMLElement>,
  items: readonly { label: string }[],
  hiddenCount: number
): number {
  const [shownCount, setShownCount] = useState(items.length);
  const labelsKey = items.map((item) => item.label).join(LABEL_SEPARATOR);

  useIsomorphicLayoutEffect(() => {
    const row = rowRef.current;
    if (!row) return;
    const labels = labelsKey === '' ? [] : labelsKey.split(LABEL_SEPARATOR);

    const fit = () => {
      const rowWidth = row.clientWidth;
      const firstTag = row.querySelector<HTMLElement>('[data-welcome-tag]');
      // No layout (SSR / jsdom) or nothing to measure: show everything.
      if (!rowWidth || !firstTag) return;
      const tagStyle = getComputedStyle(firstTag);
      const tagChrome = horizontalChrome(tagStyle);
      const gap = parseFloat(getComputedStyle(row).columnGap) || 0;
      // The chip is always 12px with no tracking, whatever the tag size.
      const chipStyle = {
        fontWeight: tagStyle.fontWeight,
        fontSize: `${MORE_CHIP_FONT_SIZE_PX}px`,
        fontFamily: tagStyle.fontFamily,
        letterSpacing: '0px',
      };
      const next = countTagsThatFit({
        tagWidths: labels.map(
          (label) => Math.ceil(textWidth(label, tagStyle)) + tagChrome
        ),
        rowWidth,
        gap,
        baseHiddenCount: hiddenCount,
        chipWidth: (hidden) =>
          Math.ceil(textWidth(`+${hidden}`, chipStyle)) + MORE_CHIP_CHROME_X_PX,
      });
      setShownCount((prev) => (prev === next ? prev : next));
    };

    let active = true;
    fit();
    const observer =
      typeof ResizeObserver === 'undefined' ? null : new ResizeObserver(fit);
    observer?.observe(row);
    void document.fonts?.ready.then(() => {
      if (active) fit();
    });
    return () => {
      active = false;
      observer?.disconnect();
    };
  }, [rowRef, labelsKey, hiddenCount]);

  return shownCount;
}
