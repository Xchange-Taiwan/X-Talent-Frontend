/**
 * Maths for the custom scrollbars: the scroll rail on the onboarding card
 * (#1020) and the thumb on the notification list (#1066). It is the same
 * as Radix ScrollArea's vertical scrollbar that Bonny's prototype uses: the
 * thumb is as long as the visible share of the content (`clientHeight /
 * scrollHeight`) of the track, but never shorter than 18px, and slides along
 * the rest of the track as the content scrolls.
 */

/** Radix's shortest thumb. */
export const SCROLL_RAIL_MIN_THUMB = 18;

export interface ScrollRailMetrics {
  scrollTop: number;
  scrollHeight: number;
  clientHeight: number;
  /** Length of the track the thumb slides in (the rail minus its padding). */
  trackSize: number;
  /** Shortest thumb in px. Defaults to Radix's. */
  minThumb?: number;
}

export interface ScrollRailThumb {
  /** False when nothing overflows (or the track has no room): draw no rail. */
  visible: boolean;
  /** Thumb length in px. */
  size: number;
  /** Distance from the top of the track to the top of the thumb, in px. */
  offset: number;
}

const HIDDEN_THUMB: ScrollRailThumb = { visible: false, size: 0, offset: 0 };

const clamp = (value: number, min: number, max: number) =>
  Math.min(Math.max(value, min), max);

export function computeScrollRailThumb({
  scrollTop,
  scrollHeight,
  clientHeight,
  trackSize,
  minThumb = SCROLL_RAIL_MIN_THUMB,
}: ScrollRailMetrics): ScrollRailThumb {
  const maxScroll = scrollHeight - clientHeight;
  if (!(maxScroll > 0) || !(clientHeight > 0) || !(trackSize > 0)) {
    return HIDDEN_THUMB;
  }
  const size = clamp(
    (clientHeight / scrollHeight) * trackSize,
    Math.min(minThumb, trackSize),
    trackSize
  );
  const offset = clamp(
    (scrollTop / maxScroll) * (trackSize - size),
    0,
    trackSize - size
  );
  return { visible: true, size, offset };
}

/**
 * The inverse: the scrollTop that puts the thumb's top `thumbOffset` px below
 * the top of the track (dragging the thumb, clicking the track).
 */
export function scrollTopForThumbOffset({
  thumbOffset,
  thumbSize,
  scrollHeight,
  clientHeight,
  trackSize,
}: {
  thumbOffset: number;
  thumbSize: number;
  scrollHeight: number;
  clientHeight: number;
  trackSize: number;
}): number {
  const maxScroll = Math.max(scrollHeight - clientHeight, 0);
  const room = trackSize - thumbSize;
  if (maxScroll === 0 || room <= 0) return 0;
  return clamp((thumbOffset / room) * maxScroll, 0, maxScroll);
}

/** Pixels per line for `WheelEvent.DOM_DELTA_LINE` (Firefox's mouse wheel). */
export const WHEEL_LINE_HEIGHT_PX = 16;

/**
 * A wheel event's vertical delta in px. Firefox reports mouse-wheel deltas in
 * lines (`deltaMode` 1) and some devices in pages (`deltaMode` 2), so raw
 * `deltaY` would scroll only ~3px per notch there.
 */
export function wheelDeltaToPixels(
  deltaY: number,
  deltaMode: number,
  pageSize: number
): number {
  if (deltaMode === 1) return deltaY * WHEEL_LINE_HEIGHT_PX;
  if (deltaMode === 2) return deltaY * pageSize;
  return deltaY;
}
