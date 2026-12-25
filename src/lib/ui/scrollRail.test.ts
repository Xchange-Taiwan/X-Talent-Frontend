import { describe, expect, it } from 'vitest';

import {
  computeScrollRailThumb,
  SCROLL_RAIL_MIN_THUMB,
  scrollTopForThumbOffset,
  WHEEL_LINE_HEIGHT_PX,
  wheelDeltaToPixels,
} from './scrollRail';

describe('computeScrollRailThumb', () => {
  const base = { scrollTop: 0, scrollHeight: 646, clientHeight: 463 };

  it('takes a longer shortest thumb', () => {
    const long = { ...base, scrollHeight: 100_000, trackSize: 400 };
    expect(computeScrollRailThumb(long).size).toBe(SCROLL_RAIL_MIN_THUMB);
    expect(computeScrollRailThumb({ ...long, minThumb: 24 }).size).toBe(24);
  });

  it('is hidden when nothing overflows or there is no room', () => {
    expect(
      computeScrollRailThumb({ ...base, scrollHeight: 463, trackSize: 447 })
        .visible
    ).toBe(false);
    expect(
      computeScrollRailThumb({ ...base, scrollHeight: 400, trackSize: 447 })
        .visible
    ).toBe(false);
    expect(computeScrollRailThumb({ ...base, trackSize: 0 }).visible).toBe(
      false
    );
    expect(
      computeScrollRailThumb({ ...base, clientHeight: 0, trackSize: 447 })
        .visible
    ).toBe(false);
  });

  it('sizes the thumb by the visible share of the track (the prototype measures 320.37px of 447px)', () => {
    const thumb = computeScrollRailThumb({ ...base, trackSize: 447 });
    expect(thumb.visible).toBe(true);
    expect(thumb.size).toBeCloseTo((463 / 646) * 447, 5);
    expect(thumb.size).toBeCloseTo(320.37, 1);
    expect(thumb.offset).toBe(0);
  });

  it('slides the thumb from the top to the bottom of the track', () => {
    const maxScroll = 646 - 463;
    const middle = computeScrollRailThumb({
      ...base,
      scrollTop: maxScroll / 2,
      trackSize: 447,
    });
    expect(middle.offset).toBeCloseTo((447 - middle.size) / 2, 5);
    const end = computeScrollRailThumb({
      ...base,
      scrollTop: maxScroll,
      trackSize: 447,
    });
    expect(end.offset + end.size).toBeCloseTo(447, 5);
  });

  it('never makes the thumb shorter than 18px, even for very long content', () => {
    const thumb = computeScrollRailThumb({
      scrollTop: 0,
      scrollHeight: 100000,
      clientHeight: 400,
      trackSize: 384,
    });
    expect(thumb.size).toBe(SCROLL_RAIL_MIN_THUMB);
  });

  it('clamps over-scroll (rubber-banding) to the track', () => {
    expect(
      computeScrollRailThumb({ ...base, scrollTop: -40, trackSize: 447 }).offset
    ).toBe(0);
    const past = computeScrollRailThumb({
      ...base,
      scrollTop: 9999,
      trackSize: 447,
    });
    expect(past.offset + past.size).toBeCloseTo(447, 5);
  });

  it('keeps the thumb inside a track shorter than 18px', () => {
    expect(computeScrollRailThumb({ ...base, trackSize: 10 }).size).toBe(10);
  });
});

describe('scrollTopForThumbOffset', () => {
  const dims = {
    scrollHeight: 600,
    clientHeight: 300,
    trackSize: 284,
    thumbSize: 142,
  };

  it('is the inverse of the thumb position', () => {
    expect(scrollTopForThumbOffset({ ...dims, thumbOffset: 0 })).toBe(0);
    expect(scrollTopForThumbOffset({ ...dims, thumbOffset: 71 })).toBe(150);
    expect(scrollTopForThumbOffset({ ...dims, thumbOffset: 142 })).toBe(300);
    const thumb = computeScrollRailThumb({
      scrollTop: 217,
      scrollHeight: 600,
      clientHeight: 300,
      trackSize: 284,
    });
    expect(
      scrollTopForThumbOffset({ ...dims, thumbOffset: thumb.offset })
    ).toBeCloseTo(217, 5);
  });

  it('clamps to the scrollable range', () => {
    expect(scrollTopForThumbOffset({ ...dims, thumbOffset: -30 })).toBe(0);
    expect(scrollTopForThumbOffset({ ...dims, thumbOffset: 999 })).toBe(300);
  });

  it('is 0 when there is nothing to scroll or no room to slide', () => {
    expect(
      scrollTopForThumbOffset({ ...dims, scrollHeight: 300, thumbOffset: 50 })
    ).toBe(0);
    expect(
      scrollTopForThumbOffset({ ...dims, thumbSize: 284, thumbOffset: 50 })
    ).toBe(0);
  });
});

describe('wheelDeltaToPixels', () => {
  it('keeps pixel deltas as they are', () => {
    expect(wheelDeltaToPixels(100, 0, 463)).toBe(100);
  });

  it('converts line deltas (Firefox mouse wheel) to px', () => {
    expect(wheelDeltaToPixels(3, 1, 463)).toBe(3 * WHEEL_LINE_HEIGHT_PX);
    expect(wheelDeltaToPixels(-3, 1, 463)).toBe(-3 * WHEEL_LINE_HEIGHT_PX);
  });

  it('converts page deltas to the scroll area height', () => {
    expect(wheelDeltaToPixels(1, 2, 463)).toBe(463);
  });
});
