import { afterEach, describe, expect, it, vi } from 'vitest';

import {
  computeFocusRevealDelta,
  revealIfObscured,
  revealWithinContainer,
} from './focusReveal';

// Chrome leaves a focused control that is still partly in the viewport where
// it is, even when that part sits under the sticky save bar (a 96px textarea
// at 800px of an 844px viewport stayed under the 780px bar). The profile
// editor reveals it itself (#1007 QA, WCAG 2.4.11).
describe('computeFocusRevealDelta', () => {
  const area = { viewportHeight: 844, marginTop: 164, marginBottom: 73 };

  it('does nothing when the control sits in the clear area', () => {
    expect(
      computeFocusRevealDelta({ ...area, top: 300, bottom: 344 })
    ).toBeNull();
  });

  it('scrolls down just enough to lift a control out from under the save bar', () => {
    // clear area ends at 844 - 73 = 771.
    expect(computeFocusRevealDelta({ ...area, top: 800, bottom: 896 })).toBe(
      125
    );
  });

  it('scrolls up to bring a control out from under the sticky header / strip', () => {
    expect(computeFocusRevealDelta({ ...area, top: 120, bottom: 164 })).toBe(
      -44
    );
  });

  it('aligns a control taller than the clear area to its top', () => {
    expect(computeFocusRevealDelta({ ...area, top: 700, bottom: 1400 })).toBe(
      536
    );
    // Already filling the area from its top: leave it.
    expect(
      computeFocusRevealDelta({ ...area, top: 164, bottom: 1400 })
    ).toBeNull();
  });
});

describe('revealIfObscured', () => {
  afterEach(() => {
    vi.restoreAllMocks();
  });

  function target(rect: { top: number; bottom: number }): Element {
    const el = document.createElement('textarea');
    vi.spyOn(el, 'getBoundingClientRect').mockReturnValue(rect as DOMRect);
    return el;
  }

  it('scrolls the window instantly by the reveal delta (reduced-motion safe)', () => {
    const scrollBy = vi.spyOn(window, 'scrollBy').mockImplementation(() => {});
    vi.spyOn(window, 'innerHeight', 'get').mockReturnValue(844);
    expect(
      revealIfObscured(target({ top: 800, bottom: 896 }), {
        top: 164,
        bottom: 73,
      })
    ).toBe(true);
    expect(scrollBy).toHaveBeenCalledWith({ top: 125, behavior: 'auto' });
  });

  it('leaves the page alone when the control is already clear', () => {
    const scrollBy = vi.spyOn(window, 'scrollBy').mockImplementation(() => {});
    vi.spyOn(window, 'innerHeight', 'get').mockReturnValue(844);
    expect(
      revealIfObscured(target({ top: 300, bottom: 344 }), {
        top: 164,
        bottom: 73,
      })
    ).toBe(false);
    expect(scrollBy).not.toHaveBeenCalled();
  });
});

// A list that focuses an off-screen row with preventScroll scrolls only
// itself (#1014). Plain objects stand in for the elements.
describe('revealWithinContainer', () => {
  const rect = (top: number, bottom: number) =>
    ({ top, bottom, height: bottom - top }) as DOMRect;
  const list = (scrollTop: number) =>
    ({
      scrollTop,
      getBoundingClientRect: () => rect(100, 400),
    }) as unknown as HTMLElement;
  const row = (top: number, bottom: number) =>
    ({ getBoundingClientRect: () => rect(top, bottom) }) as unknown as Element;

  it('scrolls the list up to show a row above its visible box', () => {
    const el = list(200);
    expect(revealWithinContainer(el, row(-60, -16))).toBe(true);
    expect(el.scrollTop).toBe(40);
  });

  it('scrolls the list down to show a row below its visible box', () => {
    const el = list(0);
    expect(revealWithinContainer(el, row(420, 464))).toBe(true);
    expect(el.scrollTop).toBe(64);
  });

  it('leaves the list alone when the row is already visible', () => {
    const el = list(10);
    expect(revealWithinContainer(el, row(150, 194))).toBe(false);
    expect(el.scrollTop).toBe(10);
  });

  it('keeps extra room when margins are given', () => {
    const el = list(0);
    expect(
      revealWithinContainer(el, row(356, 400), { top: 0, bottom: 4 })
    ).toBe(true);
    expect(el.scrollTop).toBe(4);
  });
});
