'use client';

import { type RefObject, useEffect, useRef, useState } from 'react';

import {
  computeScrollRailThumb,
  scrollTopForThumbOffset,
  wheelDeltaToPixels,
} from '@/lib/ui/scrollRail';

/** Rail padding above and below the track: `py-2`. */
const RAIL_PADDING_PX = 16;

const THUMB_SIZE_VAR = '--step-rail-thumb-size';
const THUMB_OFFSET_VAR = '--step-rail-thumb-offset';

/**
 * The thin scroll rail on the onboarding card's content area (#1020), copied
 * from Bonny's prototype (`.onboarding-scroll-rail`, a Radix ScrollArea): the
 * native scrollbar is hidden at every width and a 24px-wide rail sits on the
 * area's right edge, with a 5px round track (#F5F5F5) and thumb (#76808F,
 * brand-700 while dragged), 8px in from the edge, with no arrows. It exists
 * only while the content overflows. The thumb can be dragged, the track
 * clicked, and the wheel over the rail scrolls, like Radix's. It is
 * decoration for pointer users (`aria-hidden`): keyboard and screen-reader
 * users scroll the area itself. No transitions, so nothing to tone down for
 * `prefers-reduced-motion`.
 *
 * Place it as a sibling of the scrolling element, inside a `relative`
 * wrapper the size of the scroll area.
 */
export function StepFormScrollRail({
  scrollRef,
}: {
  scrollRef: RefObject<HTMLElement>;
}) {
  const railRef = useRef<HTMLDivElement>(null);
  const [visible, setVisible] = useState(false);
  const sync = useRef<() => void>(() => {});
  const drag = useRef<{
    startY: number;
    startScrollTop: number;
  } | null>(null);

  useEffect(() => {
    const scroller = scrollRef.current;
    if (!scroller) return;
    let frame = 0;

    const measure = () => {
      const rail = railRef.current;
      const trackSize = rail
        ? rail.clientHeight - RAIL_PADDING_PX
        : scroller.clientHeight - RAIL_PADDING_PX;
      return computeScrollRailThumb({
        scrollTop: scroller.scrollTop,
        scrollHeight: scroller.scrollHeight,
        clientHeight: scroller.clientHeight,
        trackSize,
      });
    };
    const update = () => {
      frame = 0;
      const thumb = measure();
      setVisible((was) => (was === thumb.visible ? was : thumb.visible));
      const rail = railRef.current;
      if (rail && thumb.visible) {
        rail.style.setProperty(THUMB_SIZE_VAR, `${thumb.size}px`);
        rail.style.setProperty(THUMB_OFFSET_VAR, `${thumb.offset}px`);
      }
    };
    const schedule = () => {
      if (!frame) frame = requestAnimationFrame(update);
    };
    sync.current = update;

    update();
    scroller.addEventListener('scroll', schedule, { passive: true });
    const observer =
      typeof ResizeObserver === 'undefined'
        ? null
        : new ResizeObserver(schedule);
    observer?.observe(scroller);
    for (const child of Array.from(scroller.children)) observer?.observe(child);
    return () => {
      scroller.removeEventListener('scroll', schedule);
      observer?.disconnect();
      if (frame) cancelAnimationFrame(frame);
    };
  }, [scrollRef]);

  // The rail mounts after the first measure that found overflow: give it its
  // thumb straight away.
  useEffect(() => {
    if (visible) sync.current();
  }, [visible]);

  // Wheel over the rail scrolls the content (React's onWheel is passive and
  // could not stop the page from scrolling too).
  useEffect(() => {
    const rail = railRef.current;
    const scroller = scrollRef.current;
    if (!rail || !scroller) return;
    const onWheel = (event: WheelEvent) => {
      event.preventDefault();
      scroller.scrollTop += wheelDeltaToPixels(
        event.deltaY,
        event.deltaMode,
        scroller.clientHeight
      );
    };
    rail.addEventListener('wheel', onWheel, { passive: false });
    return () => rail.removeEventListener('wheel', onWheel);
  }, [scrollRef, visible]);

  if (!visible) return null;

  const scrollToThumbOffset = (thumbOffset: number) => {
    const scroller = scrollRef.current;
    const rail = railRef.current;
    if (!scroller || !rail) return;
    const trackSize = rail.clientHeight - RAIL_PADDING_PX;
    const { size } = computeScrollRailThumb({
      scrollTop: scroller.scrollTop,
      scrollHeight: scroller.scrollHeight,
      clientHeight: scroller.clientHeight,
      trackSize,
    });
    scroller.scrollTop = scrollTopForThumbOffset({
      thumbOffset,
      thumbSize: size,
      scrollHeight: scroller.scrollHeight,
      clientHeight: scroller.clientHeight,
      trackSize,
    });
  };

  const onThumbPointerDown = (event: React.PointerEvent<HTMLDivElement>) => {
    const scroller = scrollRef.current;
    if (!scroller || event.button > 0) return;
    // Do not let the rail treat this as a click on the track.
    event.stopPropagation();
    event.currentTarget.setPointerCapture?.(event.pointerId);
    drag.current = {
      startY: event.clientY,
      startScrollTop: scroller.scrollTop,
    };
  };
  const onThumbPointerMove = (event: React.PointerEvent<HTMLDivElement>) => {
    const scroller = scrollRef.current;
    const rail = railRef.current;
    const start = drag.current;
    if (!scroller || !rail || !start) return;
    const trackSize = rail.clientHeight - RAIL_PADDING_PX;
    const { offset } = computeScrollRailThumb({
      scrollTop: start.startScrollTop,
      scrollHeight: scroller.scrollHeight,
      clientHeight: scroller.clientHeight,
      trackSize,
    });
    scrollToThumbOffset(offset + (event.clientY - start.startY));
  };
  const endDrag = (event: React.PointerEvent<HTMLDivElement>) => {
    if (!drag.current) return;
    drag.current = null;
    event.currentTarget.releasePointerCapture?.(event.pointerId);
  };
  const onTrackPointerDown = (event: React.PointerEvent<HTMLDivElement>) => {
    const rail = railRef.current;
    if (!rail || event.button > 0) return;
    const scroller = scrollRef.current;
    if (!scroller) return;
    const trackSize = rail.clientHeight - RAIL_PADDING_PX;
    const { size } = computeScrollRailThumb({
      scrollTop: scroller.scrollTop,
      scrollHeight: scroller.scrollHeight,
      clientHeight: scroller.clientHeight,
      trackSize,
    });
    // The thumb's middle goes under the pointer.
    const top = rail.getBoundingClientRect().top + RAIL_PADDING_PX / 2;
    scrollToThumbOffset(event.clientY - top - size / 2);
  };

  return (
    <div
      ref={railRef}
      aria-hidden="true"
      data-testid="step-form-scroll-rail"
      onPointerDown={onTrackPointerDown}
      className="absolute inset-y-0 right-0 z-[1] flex w-6 touch-none py-2 select-none"
    >
      <span
        data-testid="step-form-scroll-track"
        className="bg-background-bottom absolute inset-y-2 right-2 w-[5px] rounded-full"
      />
      <div
        data-testid="step-form-scroll-thumb"
        onPointerDown={onThumbPointerDown}
        onPointerMove={onThumbPointerMove}
        onPointerUp={endDrag}
        onPointerCancel={endDrag}
        className="group relative h-[var(--step-rail-thumb-size,0px)] flex-1 shrink-0 translate-y-[var(--step-rail-thumb-offset,0px)] cursor-grab active:cursor-grabbing"
      >
        <span className="bg-text-tertiary group-active:bg-brand-700 absolute inset-y-0 right-2 w-[5px] rounded-full forced-colors:bg-[CanvasText]" />
      </div>
    </div>
  );
}
