'use client';

import { useEffect, useState } from 'react';

/** Height of the fixed site header (`Header.tsx`, h-[70px]). */
export const SITE_HEADER_OFFSET_PX = 70;

type ScrollEntry = Pick<
  IntersectionObserverEntry,
  'isIntersecting' | 'boundingClientRect' | 'rootBounds'
>;

/**
 * True once the observed element has left the viewport through the top edge
 * (scrolled past), false while it is visible or still below the fold.
 */
export function isScrolledPast(entry: ScrollEntry): boolean {
  if (entry.isIntersecting) return false;
  const rootTop = entry.rootBounds?.top ?? 0;
  return entry.boundingClientRect.bottom <= rootTop + 1;
}

/**
 * Watches `element` with an IntersectionObserver and reports whether the
 * user has scrolled past it. Used by the profile editor to slide in the
 * bottom save bar once the page header is out of view (#1007). The top
 * offset keeps the fixed site header from counting as "visible" area.
 */
export function useScrolledPast(
  element: Element | null,
  topOffsetPx: number = SITE_HEADER_OFFSET_PX
): boolean {
  const [scrolledPast, setScrolledPast] = useState(false);

  useEffect(() => {
    if (!element || typeof IntersectionObserver === 'undefined') {
      setScrolledPast(false);
      return;
    }

    const observer = new IntersectionObserver(
      (entries) => {
        const entry = entries[entries.length - 1];
        if (entry) setScrolledPast(isScrolledPast(entry));
      },
      { rootMargin: `-${topOffsetPx}px 0px 0px 0px`, threshold: 0 }
    );
    observer.observe(element);
    return () => observer.disconnect();
  }, [element, topOffsetPx]);

  return scrolledPast;
}
