import * as React from 'react';

import {
  computeScrollRailThumb,
  scrollTopForThumbOffset,
  wheelDeltaToPixels,
} from '@/lib/ui/scrollRail';

const SCROLL_THUMB_MIN_HEIGHT = 24;
const SCROLL_THUMB_HIDE_DELAY = 1000;

export type ScrollThumbState = {
  /** Whether the content actually overflows (whether to render at all). */
  visible: boolean;
  /** Whether the thumb should currently be opaque (hover or recent scroll). */
  active: boolean;
  top: number;
  height: number;
};

export type ScrollThumbHandlers = {
  /** The whole panel: the wheel scrolls the list from anywhere inside it. */
  panelRefCallback: React.RefCallback<HTMLDivElement>;
  trackRefCallback: React.RefCallback<HTMLDivElement>;
  scrollRefCallback: React.RefCallback<HTMLDivElement>;
  /** Put on the panel, so the thumb stays shown while the pointer is on it. */
  onMouseEnter: () => void;
  onMouseLeave: () => void;
  /** Spread on the thumb to make it draggable. */
  thumbProps: Pick<
    React.HTMLAttributes<HTMLDivElement>,
    | 'onPointerDown'
    | 'onPointerMove'
    | 'onPointerUp'
    | 'onPointerCancel'
    | 'onLostPointerCapture'
  >;
};

function measure(trackEl: HTMLDivElement, scrollEl: HTMLDivElement) {
  const { scrollTop, scrollHeight, clientHeight } = scrollEl;
  const metrics = {
    scrollTop,
    scrollHeight,
    clientHeight,
    trackSize: trackEl.clientHeight,
  };
  const thumb = computeScrollRailThumb({
    ...metrics,
    minThumb: SCROLL_THUMB_MIN_HEIGHT,
  });
  return { metrics, thumb };
}

/**
 * Tracks scroll position on the scrollable list and derives a thumb
 * top/height mapped onto the height of a larger "track" element (e.g.
 * a card with a static header above the scrollable region), so a
 * custom (non-native) scrollbar indicator can be rendered spanning
 * from the very top of the track. Native `::-webkit-scrollbar-*`
 * overrides are unreliable on some current Windows Chromium builds
 * (Fluent scrollbars can ignore `::-webkit-scrollbar-button { display:
 * none }`), so this sidesteps native scrollbar rendering entirely.
 *
 * Because the thumb replaces the native scrollbar, it has to work like one
 * for mouse users (#1066): it can be dragged, and the wheel scrolls the list
 * from anywhere in the panel (title, footer, thumb) instead of scrolling the
 * page behind it.
 *
 * The thumb fades out after a period of no hover/scroll activity, and
 * reappears on hover or scroll, matching overlay-scrollbar conventions.
 *
 * Uses callback refs rather than plain `useRef` + `useEffect`: content
 * can render inside a portal (e.g. a Radix `Popover`), which may mount
 * on a different timing than the parent's own effect cycle. A callback
 * ref is guaranteed by React to fire exactly when its DOM node
 * mounts/unmounts, regardless of that.
 */
export function useScrollThumb(): [ScrollThumbHandlers, ScrollThumbState] {
  const [geometry, setGeometry] = React.useState<
    Omit<ScrollThumbState, 'active'>
  >({ visible: false, top: 0, height: 0 });
  const [active, setActive] = React.useState(false);

  const trackElRef = React.useRef<HTMLDivElement | null>(null);
  const scrollElRef = React.useRef<HTMLDivElement | null>(null);
  const cleanupRef = React.useRef<(() => void) | null>(null);
  const hideTimeoutRef = React.useRef<ReturnType<typeof setTimeout> | null>(
    null
  );
  const rafRef = React.useRef<number | null>(null);
  const isHoveredRef = React.useRef(false);
  const panelCleanupRef = React.useRef<(() => void) | null>(null);
  /** Distance from the thumb's top to the pointer; null when not dragging. */
  const dragGrabOffsetRef = React.useRef<number | null>(null);
  const wasOverflowingRef = React.useRef(false);

  const scheduleHide = React.useCallback(() => {
    if (hideTimeoutRef.current) clearTimeout(hideTimeoutRef.current);
    hideTimeoutRef.current = setTimeout(() => {
      if (!isHoveredRef.current && dragGrabOffsetRef.current === null) {
        setActive(false);
      }
    }, SCROLL_THUMB_HIDE_DELAY);
  }, []);

  const onMouseEnter = React.useCallback(() => {
    isHoveredRef.current = true;
    if (hideTimeoutRef.current) clearTimeout(hideTimeoutRef.current);
    setActive(true);
  }, []);

  const onMouseLeave = React.useCallback(() => {
    isHoveredRef.current = false;
    if (dragGrabOffsetRef.current !== null) return;
    if (hideTimeoutRef.current) clearTimeout(hideTimeoutRef.current);
    setActive(false);
  }, []);

  const recompute = React.useCallback(() => {
    const trackEl = trackElRef.current;
    const scrollEl = scrollElRef.current;
    if (!trackEl || !scrollEl) return;

    const { thumb } = measure(trackEl, scrollEl);
    if (!thumb.visible) {
      // The thumb unmounts here, so it never gets the end of a drag.
      dragGrabOffsetRef.current = null;
      wasOverflowingRef.current = false;
      setGeometry({ visible: false, top: 0, height: 0 });
      return;
    }

    setGeometry({ visible: true, top: thumb.offset, height: thumb.size });

    // Briefly reveal as an affordance the first time content becomes
    // scrollable (e.g. right when the popover opens).
    if (!wasOverflowingRef.current) {
      wasOverflowingRef.current = true;
      setActive(true);
      scheduleHide();
    }
  }, [scheduleHide]);

  const attachListeners = React.useCallback(() => {
    const trackEl = trackElRef.current;
    const scrollEl = scrollElRef.current;
    cleanupRef.current?.();
    cleanupRef.current = null;
    if (rafRef.current !== null) {
      cancelAnimationFrame(rafRef.current);
      rafRef.current = null;
    }

    if (!trackEl || !scrollEl) {
      // The scrollable content unmounted (e.g. a status change swapped
      // it out for a loading/empty state) — hide any stale thumb
      // instead of leaving it floating at its last position.
      wasOverflowingRef.current = false;
      dragGrabOffsetRef.current = null;
      setGeometry({ visible: false, top: 0, height: 0 });
      return;
    }

    const handleScroll = () => {
      // Scroll can fire far more often than the display refreshes;
      // collapse bursts to at most one state update per frame instead
      // of re-rendering on every event.
      if (rafRef.current !== null) return;
      rafRef.current = requestAnimationFrame(() => {
        rafRef.current = null;
        recompute();
        setActive(true);
        scheduleHide();
      });
    };

    recompute();
    scrollEl.addEventListener('scroll', handleScroll, { passive: true });

    // jsdom (unit tests) doesn't implement ResizeObserver.
    const resizeObserver =
      typeof ResizeObserver !== 'undefined'
        ? new ResizeObserver(recompute)
        : null;
    resizeObserver?.observe(trackEl);
    resizeObserver?.observe(scrollEl);
    // The list keeps its max height when more items load, so its content has
    // to be observed too; otherwise the thumb stays at the bottom as if there
    // were nothing left to scroll to.
    if (scrollEl.firstElementChild) {
      resizeObserver?.observe(scrollEl.firstElementChild);
    }

    cleanupRef.current = () => {
      scrollEl.removeEventListener('scroll', handleScroll);
      resizeObserver?.disconnect();
    };
  }, [recompute, scheduleHide]);

  const trackRefCallback = React.useCallback(
    (el: HTMLDivElement | null) => {
      trackElRef.current = el;
      attachListeners();
    },
    [attachListeners]
  );

  const scrollRefCallback = React.useCallback(
    (el: HTMLDivElement | null) => {
      scrollElRef.current = el;
      attachListeners();
    },
    [attachListeners]
  );

  // Native listener: React's onWheel is passive, so it could not keep the page
  // behind the panel from scrolling.
  const panelRefCallback = React.useCallback((el: HTMLDivElement | null) => {
    panelCleanupRef.current?.();
    panelCleanupRef.current = null;
    if (!el) {
      // The panel can unmount under the pointer without a mouseleave.
      isHoveredRef.current = false;
      return;
    }

    const handleWheel = (event: WheelEvent) => {
      const scrollEl = scrollElRef.current;
      // ctrl + wheel is browser zoom.
      if (!scrollEl || event.ctrlKey || event.deltaY === 0) return;
      // The browser already scrolls the list when the pointer is over it.
      if (event.target instanceof Node && scrollEl.contains(event.target)) {
        return;
      }
      if (scrollEl.scrollHeight <= scrollEl.clientHeight) return;
      event.preventDefault();
      scrollEl.scrollTop += wheelDeltaToPixels(
        event.deltaY,
        event.deltaMode,
        scrollEl.clientHeight
      );
    };
    el.addEventListener('wheel', handleWheel, { passive: false });
    panelCleanupRef.current = () =>
      el.removeEventListener('wheel', handleWheel);
  }, []);

  const thumbProps = React.useMemo<ScrollThumbHandlers['thumbProps']>(() => {
    const endDrag = () => {
      if (dragGrabOffsetRef.current === null) return;
      dragGrabOffsetRef.current = null;
      scheduleHide();
    };
    return {
      onPointerDown: (event) => {
        if (event.button !== 0) return;
        event.currentTarget.setPointerCapture?.(event.pointerId);
        dragGrabOffsetRef.current =
          event.clientY - event.currentTarget.getBoundingClientRect().top;
      },
      onPointerMove: (event) => {
        const trackEl = trackElRef.current;
        const scrollEl = scrollElRef.current;
        const grabOffset = dragGrabOffsetRef.current;
        if (!trackEl || !scrollEl || grabOffset === null) return;
        const { metrics, thumb } = measure(trackEl, scrollEl);
        scrollEl.scrollTop = scrollTopForThumbOffset({
          ...metrics,
          thumbSize: thumb.size,
          thumbOffset:
            event.clientY - trackEl.getBoundingClientRect().top - grabOffset,
        });
      },
      onPointerUp: endDrag,
      onPointerCancel: endDrag,
      onLostPointerCapture: endDrag,
    };
  }, [scheduleHide]);

  React.useEffect(() => {
    return () => {
      if (hideTimeoutRef.current) clearTimeout(hideTimeoutRef.current);
      if (rafRef.current !== null) cancelAnimationFrame(rafRef.current);
    };
  }, []);

  return [
    {
      panelRefCallback,
      trackRefCallback,
      scrollRefCallback,
      onMouseEnter,
      onMouseLeave,
      thumbProps,
    },
    { ...geometry, active },
  ];
}
