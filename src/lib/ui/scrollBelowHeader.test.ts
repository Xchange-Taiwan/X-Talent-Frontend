import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import {
  computeScrollTop,
  DEFAULT_HEADER_HEIGHT_PX,
  getAncestorTranslateY,
  getFixedHeaderBottom,
  getScrollOffset,
  revealBelowHeader,
  SCROLL_GAP_PX,
} from './scrollBelowHeader';

function mockReducedMotion(matches: boolean) {
  Object.defineProperty(window, 'matchMedia', {
    configurable: true,
    writable: true,
    value: vi.fn().mockImplementation((query: string) => ({
      matches: query.includes('prefers-reduced-motion') ? matches : false,
      media: query,
      addEventListener: vi.fn(),
      removeEventListener: vi.fn(),
      addListener: vi.fn(),
      removeListener: vi.fn(),
      onchange: null,
      dispatchEvent: vi.fn(),
    })),
  });
}

function elementAt(top: number): HTMLElement {
  const el = document.createElement('div');
  el.getBoundingClientRect = () =>
    ({
      top,
      bottom: top + 100,
      left: 0,
      right: 100,
      width: 100,
      height: 100,
      x: 0,
      y: top,
      toJSON: () => ({}),
    }) as DOMRect;
  return el;
}

describe('scrollBelowHeader (#1003)', () => {
  beforeEach(() => {
    document.documentElement.style.removeProperty('--banner-height');
    Object.defineProperty(window, 'innerHeight', {
      configurable: true,
      value: 800,
    });
    Object.defineProperty(window, 'scrollY', {
      configurable: true,
      value: 1000,
    });
    window.scrollTo = vi.fn() as unknown as typeof window.scrollTo;
    mockReducedMotion(false);
  });

  afterEach(() => {
    document.documentElement.style.removeProperty('--banner-height');
    document.documentElement.style.removeProperty('--header-height');
  });

  it('uses the 70px header plus a 16px gap when there is no banner', () => {
    expect(DEFAULT_HEADER_HEIGHT_PX).toBe(70);
    expect(SCROLL_GAP_PX).toBe(16);
    expect(getFixedHeaderBottom()).toBe(70);
    expect(getScrollOffset()).toBe(86);
  });

  it('adds the current announcement banner height (--banner-height)', () => {
    document.documentElement.style.setProperty('--banner-height', '48px');
    expect(getFixedHeaderBottom()).toBe(118);
    expect(getScrollOffset()).toBe(134);
  });

  it('reads the header height from --header-height (falls back to 70px)', () => {
    document.documentElement.style.setProperty('--header-height', '64px');
    expect(getFixedHeaderBottom()).toBe(64);
    document.documentElement.style.setProperty('--header-height', 'auto');
    expect(getFixedHeaderBottom()).toBe(70);
  });

  it('treats a missing or invalid --banner-height as 0', () => {
    document.documentElement.style.setProperty('--banner-height', 'auto');
    expect(getFixedHeaderBottom()).toBe(70);
  });

  describe('computeScrollTop', () => {
    const base = { scrollY: 1000, headerBottom: 70, offset: 86 };

    it('returns null when the top is already visible below the header', () => {
      expect(
        computeScrollTop({ ...base, elementTop: 70, viewportHeight: 800 })
      ).toBeNull();
      expect(
        computeScrollTop({ ...base, elementTop: 400, viewportHeight: 800 })
      ).toBeNull();
    });

    it('scrolls up when the top is hidden under the fixed header', () => {
      // Card top at 20px (under the 70px header): move it to 86px.
      expect(
        computeScrollTop({ ...base, elementTop: 20, viewportHeight: 800 })
      ).toBe(1000 + 20 - 86);
    });

    it('scrolls up when the top is above the viewport', () => {
      expect(
        computeScrollTop({ ...base, elementTop: -600, viewportHeight: 800 })
      ).toBe(1000 - 600 - 86);
    });

    it('scrolls down when the top is below the bottom of the viewport', () => {
      expect(
        computeScrollTop({ ...base, elementTop: 900, viewportHeight: 800 })
      ).toBe(1000 + 900 - 86);
    });

    it('with elementBottom, also scrolls when the bottom is cut off', () => {
      expect(
        computeScrollTop({
          ...base,
          elementTop: 760,
          elementBottom: 820,
          viewportHeight: 800,
        })
      ).toBe(1000 + 760 - 86);
      expect(
        computeScrollTop({
          ...base,
          elementTop: 300,
          elementBottom: 360,
          viewportHeight: 800,
        })
      ).toBeNull();
    });

    it('with force, scrolls even when the element is already visible', () => {
      expect(
        computeScrollTop({
          ...base,
          elementTop: 300,
          elementBottom: 360,
          viewportHeight: 800,
          force: true,
        })
      ).toBe(1000 + 300 - 86);
    });

    describe('containerTop (jump back to a step, #1003)', () => {
      const field = { ...base, viewportHeight: 800, force: true };

      it('scrolls the container top below the header when the element still fits fully in the viewport', () => {
        // Container at -100 -> 86: shift 186, element 300..400 -> 114..214.
        expect(
          computeScrollTop({
            ...field,
            elementTop: 300,
            elementBottom: 400,
            containerTop: -100,
          })
        ).toBe(1000 - 100 - 86);
      });

      it('reveals the element itself when the container position would cut it off', () => {
        // Container at -500 -> shift 586, element 300..400 -> 886..986 (> 800).
        expect(
          computeScrollTop({
            ...field,
            elementTop: 300,
            elementBottom: 400,
            containerTop: -500,
          })
        ).toBe(1000 + 300 - 86);
      });

      it('accounts for the clamp at the page top when checking the fit', () => {
        // scrollY 1000, container at -1200: the page can only scroll to 0
        // (shift -1000), which pushes the element 300..400 to 1300..1400.
        expect(
          computeScrollTop({
            ...field,
            elementTop: 300,
            elementBottom: 400,
            containerTop: -1200,
          })
        ).toBe(1000 + 300 - 86);
      });

      it('reveals the element itself when the container top would push the element under the header', () => {
        // Container at 300 -> shift 214, element 200..260 -> -14..46 (< 70).
        expect(
          computeScrollTop({
            ...field,
            elementTop: 200,
            elementBottom: 260,
            containerTop: 300,
          })
        ).toBe(1000 + 200 - 86);
      });

      it('applies without force when the element needs a scroll, and still returns null when it does not', () => {
        // Element 20..80 under the header; container at -100 fits it (206..266).
        expect(
          computeScrollTop({
            ...base,
            viewportHeight: 800,
            elementTop: 20,
            elementBottom: 80,
            containerTop: -100,
          })
        ).toBe(1000 - 100 - 86);
        expect(
          computeScrollTop({
            ...base,
            viewportHeight: 800,
            elementTop: 300,
            elementBottom: 360,
            containerTop: -100,
          })
        ).toBeNull();
      });

      it('ignores the container without elementBottom (the whole-field fit cannot be checked)', () => {
        expect(
          computeScrollTop({ ...field, elementTop: 300, containerTop: -100 })
        ).toBe(1000 + 300 - 86);
      });
    });
    it('never returns a negative scroll position', () => {
      expect(
        computeScrollTop({
          scrollY: 10,
          headerBottom: 70,
          offset: 86,
          elementTop: 0,
          viewportHeight: 800,
        })
      ).toBe(0);
    });
  });

  describe('revealBelowHeader', () => {
    it('smooth-scrolls the element top to header + banner + gap', () => {
      document.documentElement.style.setProperty('--banner-height', '40px');
      const scrolled = revealBelowHeader(elementAt(-300));
      expect(scrolled).toBe(true);
      expect(window.scrollTo).toHaveBeenCalledWith({
        top: 1000 - 300 - (70 + 40 + 16),
        behavior: 'smooth',
      });
    });

    it('does not scroll when the element top is already visible', () => {
      const scrolled = revealBelowHeader(elementAt(200));
      expect(scrolled).toBe(false);
      expect(window.scrollTo).not.toHaveBeenCalled();
    });

    it('jumps instantly when the user prefers reduced motion', () => {
      mockReducedMotion(true);
      revealBelowHeader(elementAt(-300));
      expect(window.scrollTo).toHaveBeenCalledWith({
        top: 1000 - 300 - 86,
        behavior: 'auto',
      });
    });

    it('wholeElement: scrolls an element whose top is visible but bottom is cut off', () => {
      const el = elementAt(750); // bottom at 850 > 800
      expect(revealBelowHeader(el)).toBe(false);
      expect(revealBelowHeader(el, { wholeElement: true })).toBe(true);
      expect(window.scrollTo).toHaveBeenCalledWith({
        top: 1000 + 750 - 86,
        behavior: 'smooth',
      });
    });

    it('force: scrolls a visible element to just below the header', () => {
      expect(revealBelowHeader(elementAt(300), { force: true })).toBe(true);
      expect(window.scrollTo).toHaveBeenCalledWith({
        top: 1000 + 300 - 86,
        behavior: 'smooth',
      });
    });

    it('measures the layout position, ignoring an in-flight translate on an ancestor (step enter animation)', () => {
      // The step content still has the 8px slide-in transform, so the field
      // renders at 308 but will settle at 300.
      const content = document.createElement('div');
      content.setAttribute('data-step-content', '');
      content.style.transform = 'matrix(1, 0, 0, 1, 0, 8)';
      const field = elementAt(308);
      content.appendChild(field);
      document.body.appendChild(content);
      expect(getAncestorTranslateY(field)).toBe(8);
      revealBelowHeader(field, { force: true });
      expect(window.scrollTo).toHaveBeenCalledWith({
        top: 1000 + 300 - 86,
        behavior: 'smooth',
      });
      content.remove();
    });

    it('reads translateY from matrix3d and translate() transforms inside the step content', () => {
      const content = document.createElement('div');
      content.setAttribute('data-step-content', '');
      content.style.transform =
        'matrix3d(1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, 0, 5, 0, 1)';
      const inner = document.createElement('div');
      inner.style.transform = 'translateY(3px)';
      const leaf = document.createElement('div');
      inner.appendChild(leaf);
      content.appendChild(inner);
      document.body.appendChild(content);
      expect(getAncestorTranslateY(leaf)).toBe(8);
      content.remove();
    });

    it('stops at the [data-step-content] boundary: transforms above it are not subtracted', () => {
      const page = document.createElement('div');
      page.style.transform = 'translateY(40px)';
      const content = document.createElement('div');
      content.setAttribute('data-step-content', '');
      content.style.transform = 'translateY(8px)';
      const leaf = document.createElement('div');
      content.appendChild(leaf);
      page.appendChild(content);
      document.body.appendChild(page);
      expect(getAncestorTranslateY(leaf)).toBe(8);
      page.remove();
    });

    it('returns 0 outside any [data-step-content] (nothing to settle)', () => {
      const outer = document.createElement('div');
      outer.style.transform = 'translateY(12px)';
      const leaf = document.createElement('div');
      outer.appendChild(leaf);
      document.body.appendChild(outer);
      expect(getAncestorTranslateY(leaf)).toBe(0);
      outer.remove();
    });
    it('ignores a missing element', () => {
      expect(revealBelowHeader(null)).toBe(false);
      expect(window.scrollTo).not.toHaveBeenCalled();
    });

    it('preferContainer: measures the container and passes its top to computeScrollTop (jump back to a step, #1003)', () => {
      // Container at -100 -> 86: shift 186, element 300..400 -> 114..214.
      const scrolled = revealBelowHeader(elementAt(300), {
        wholeElement: true,
        force: true,
        preferContainer: elementAt(-100),
      });
      expect(scrolled).toBe(true);
      expect(window.scrollTo).toHaveBeenCalledWith({
        top: 1000 - 100 - 86,
        behavior: 'smooth',
      });
    });
  });
});
