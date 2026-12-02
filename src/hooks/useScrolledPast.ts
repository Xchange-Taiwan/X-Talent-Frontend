'use client';

import { useEffect, useState } from 'react';

import {
  DEFAULT_HEADER_HEIGHT_PX,
  getFixedHeaderBottom,
} from '@/lib/ui/scrollBelowHeader';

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
 * Height covered by fixed chrome at the top of the viewport: the site header
 * (`--header-height` from global.css) plus the announcement banner
 * (`--banner-height`, set on <html> by AnnouncementBanner). Reads them through
 * the shared scroll helper so there is one header-height fallback (#1003).
 */
export function readStickyTopOffset(): number {
  return getFixedHeaderBottom();
}

/**
 * Tracks the fixed-chrome offset and updates it when the header / banner
 * variables on <html> change (the banner sets them inline when it shows,
 * resizes or is dismissed).
 */
function useStickyTopOffset(enabled: boolean): number {
  const [offset, setOffset] = useState(DEFAULT_HEADER_HEIGHT_PX);

  useEffect(() => {
    if (!enabled || typeof document === 'undefined') return;
    const root = document.documentElement;
    const update = () => setOffset(readStickyTopOffset());
    update();

    if (typeof MutationObserver === 'undefined') return;
    const mutationObserver = new MutationObserver(update);
    mutationObserver.observe(root, {
      attributes: true,
      attributeFilter: ['style', 'class'],
    });
    return () => mutationObserver.disconnect();
  }, [enabled]);

  return offset;
}

/**
 * Watches `element` with an IntersectionObserver and reports whether the
 * user has scrolled past it. Used by the profile editor to slide in the
 * bottom save bar once the page header is out of view (#1007). The top
 * offset keeps the fixed site header and announcement banner from counting
 * as visible area; pass `topOffsetPx` to override it.
 */
export function useScrolledPast(
  element: Element | null,
  topOffsetPx?: number
): boolean {
  const [scrolledPast, setScrolledPast] = useState(false);
  const trackedOffset = useStickyTopOffset(topOffsetPx === undefined);
  const offset = topOffsetPx ?? trackedOffset;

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
      { rootMargin: `-${offset}px 0px 0px 0px`, threshold: 0 }
    );
    observer.observe(element);
    return () => observer.disconnect();
  }, [element, offset]);

  return scrolledPast;
}
