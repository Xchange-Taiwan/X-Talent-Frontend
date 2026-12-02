import { act, render, screen } from '@testing-library/react';
import React, { useState } from 'react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import {
  computeEditorScrollMargins,
  computeFocusRevealDelta,
  useEditorScrollMargins,
  useKeepFocusClearOfChrome,
} from './useEditorScrollMargins';

// Chrome leaves a focused control that is still partly in the viewport where
// it is, even when that part sits under the sticky save bar (a 96px textarea
// at 800px of an 844px viewport stayed under the 780px bar). The editor
// reveals it itself (#1007 QA, WCAG 2.4.11).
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

// Sticky chrome of the profile editor covers the top (site header + banner +
// 390 chapter strip) and the bottom (save bar) of the viewport. The editor
// content gets matching scroll margins so keyboard focus, chapter jumps and
// scrollIntoView never leave a control under them (WCAG 2.4.11, #1007).
describe('computeEditorScrollMargins', () => {
  it('clears the header, banner and the horizontal chapter strip on mobile', () => {
    expect(
      computeEditorScrollMargins({
        headerBottom: 70,
        chapterNavHeight: 77,
        chapterNavOnTop: true,
        saveBarHeight: 65,
        saveBarVisible: false,
      })
    ).toEqual({ top: 150, bottom: 0 });
  });

  it('keeps 30px under the header on desktop, where the nav is a side column', () => {
    expect(
      computeEditorScrollMargins({
        headerBottom: 110,
        chapterNavHeight: 300,
        chapterNavOnTop: false,
        saveBarHeight: 69,
        saveBarVisible: false,
      }).top
    ).toBe(140);
  });

  it('reserves the save bar (with its safe-area padding) plus 8px while it shows', () => {
    expect(
      computeEditorScrollMargins({
        headerBottom: 70,
        chapterNavHeight: 77,
        chapterNavOnTop: true,
        saveBarHeight: 99,
        saveBarVisible: true,
      }).bottom
    ).toBe(107);
  });
});

describe('useEditorScrollMargins', () => {
  const root = document.documentElement;
  const originalMatchMedia = window.matchMedia;
  let desktop = false;

  beforeEach(() => {
    desktop = false;
    window.matchMedia = vi.fn((query: string) => ({
      matches: desktop && query.includes('1024px'),
      media: query,
      onchange: null,
      addEventListener: vi.fn(),
      removeEventListener: vi.fn(),
      addListener: vi.fn(),
      removeListener: vi.fn(),
      dispatchEvent: vi.fn(),
    })) as unknown as typeof window.matchMedia;
  });

  afterEach(() => {
    window.matchMedia = originalMatchMedia;
    vi.restoreAllMocks();
  });

  function Harness({
    saveBarVisible,
    headerBottom = 70,
  }: {
    saveBarVisible: boolean;
    headerBottom?: number;
  }) {
    const [nav, setNav] = useState<HTMLElement | null>(null);
    const [bar, setBar] = useState<HTMLElement | null>(null);
    const { top, bottom } = useEditorScrollMargins({
      headerBottom,
      chapterNav: nav,
      saveBar: bar,
      saveBarVisible,
    });
    return (
      <>
        <nav
          ref={(el) => {
            if (el) Object.defineProperty(el, 'offsetHeight', { value: 77 });
            setNav(el);
          }}
        />
        <div
          ref={(el) => {
            if (el) Object.defineProperty(el, 'offsetHeight', { value: 65 });
            setBar(el);
          }}
        />
        <output data-testid="margins">{`${top}/${bottom}`}</output>
      </>
    );
  }

  const margins = () => screen.getByTestId('margins').textContent;

  it('adds the chapter strip to the header + banner bottom it is given for the top margin', () => {
    // 70px header + 40px banner.
    render(<Harness saveBarVisible={false} headerBottom={110} />);
    expect(margins()).toBe('190/0');
  });

  it('uses the 30px desktop clearance on wide screens', () => {
    desktop = true;
    render(<Harness saveBarVisible={false} />);
    expect(margins()).toBe('100/0');
  });

  it('adds the bottom margin only while the save bar shows', () => {
    const { rerender } = render(<Harness saveBarVisible={false} />);
    expect(margins()).toBe('150/0');
    rerender(<Harness saveBarVisible />);
    expect(margins()).toBe('150/73');
    rerender(<Harness saveBarVisible={false} />);
    expect(margins()).toBe('150/0');
  });

  // The header bottom comes from the layout's shared useFixedHeaderBottom
  // (#1007 review): no second MutationObserver on <html> here.
  it('follows the header bottom it is given (announcement banner) without observing <html> itself', () => {
    const observe = vi.spyOn(MutationObserver.prototype, 'observe');
    const { rerender } = render(<Harness saveBarVisible={false} />);
    expect(margins()).toBe('150/0');
    rerender(<Harness saveBarVisible={false} headerBottom={118} />);
    expect(margins()).toBe('198/0');
    expect(observe).not.toHaveBeenCalled();
  });

  it('reveals a control focused under the save bar, and ignores focus outside the content', async () => {
    const scrollBy = vi.spyOn(window, 'scrollBy').mockImplementation(() => {});
    const raf = vi
      .spyOn(window, 'requestAnimationFrame')
      .mockImplementation((cb: FrameRequestCallback) => {
        cb(0);
        return 0;
      });
    function FocusHarness() {
      const [content, setContent] = useState<HTMLElement | null>(null);
      useKeepFocusClearOfChrome(content, { top: 164, bottom: 73 });
      return (
        <>
          <div ref={setContent}>
            <textarea aria-label="描述" />
          </div>
          <button type="button">儲存變更</button>
        </>
      );
    }
    render(<FocusHarness />);
    vi.spyOn(
      screen.getByLabelText('描述'),
      'getBoundingClientRect'
    ).mockReturnValue({ top: 800, bottom: 896 } as DOMRect);
    Object.defineProperty(window, 'innerHeight', {
      configurable: true,
      value: 844,
    });

    act(() => screen.getByLabelText('描述').focus());
    expect(scrollBy).toHaveBeenCalledWith({ top: 125, behavior: 'auto' });

    scrollBy.mockClear();
    act(() => screen.getByRole('button', { name: '儲存變更' }).focus());
    expect(scrollBy).not.toHaveBeenCalled();
    raf.mockRestore();
    scrollBy.mockRestore();
  });

  // Repro (#1007 review): at 390 x 1184 the Tab scroll to 新增職位 is what
  // pushes the page header out of view, so the save bar (and its bottom
  // margin) only appears after the focus check ran with bottom = 0, and the
  // button stayed under the bar (1140–1184 under a bar from 1120).
  describe('when the margins change while a control has focus', () => {
    function MarginsHarness({ bottom }: { bottom: number }) {
      const [content, setContent] = useState<HTMLElement | null>(null);
      useKeepFocusClearOfChrome(content, { top: 150, bottom });
      return (
        <>
          <div ref={setContent}>
            <button type="button">新增職位</button>
          </div>
          <button type="button">外部按鈕</button>
        </>
      );
    }

    function setup(rect: { top: number; bottom: number }) {
      const scrollBy = vi
        .spyOn(window, 'scrollBy')
        .mockImplementation(() => {});
      vi.spyOn(window, 'requestAnimationFrame').mockImplementation(
        (cb: FrameRequestCallback) => {
          cb(0);
          return 0;
        }
      );
      Object.defineProperty(window, 'innerHeight', {
        configurable: true,
        value: 1184,
      });
      const utils = render(<MarginsHarness bottom={0} />);
      vi.spyOn(
        screen.getByRole('button', { name: '新增職位' }),
        'getBoundingClientRect'
      ).mockReturnValue(rect as DOMRect);
      return { ...utils, scrollBy };
    }

    it('lifts the focused control above the save bar that appeared after the focus scroll', () => {
      const { rerender, scrollBy } = setup({ top: 1140, bottom: 1184 });
      act(() => screen.getByRole('button', { name: '新增職位' }).focus());
      // Fully inside the viewport while the bar is hidden: nothing to do.
      expect(scrollBy).not.toHaveBeenCalled();

      // The bar slides in (64px + 8px clearance): clear area ends at 1112.
      rerender(<MarginsHarness bottom={72} />);
      expect(scrollBy).toHaveBeenCalledTimes(1);
      expect(scrollBy).toHaveBeenCalledWith({ top: 72, behavior: 'auto' });
    });

    it('leaves the page alone when focus is outside the editor content', () => {
      const { rerender, scrollBy } = setup({ top: 1140, bottom: 1184 });
      act(() => screen.getByRole('button', { name: '外部按鈕' }).focus());
      rerender(<MarginsHarness bottom={72} />);
      expect(scrollBy).not.toHaveBeenCalled();
    });

    it('does not pull the page back to a focused control the user scrolled out of view', () => {
      // Focus stayed on a control far above; the user wheel-scrolled down
      // and the header leaving the viewport shows the save bar.
      const { rerender, scrollBy } = setup({ top: -600, bottom: -556 });
      act(() => screen.getByRole('button', { name: '新增職位' }).focus());
      scrollBy.mockClear();
      rerender(<MarginsHarness bottom={72} />);
      expect(scrollBy).not.toHaveBeenCalled();
    });
  });

  it('never writes scroll-padding on <html> (it made the sticky nav / bar jump when tabbed)', () => {
    render(<Harness saveBarVisible />);
    expect(root.style.scrollPaddingTop).toBe('');
    expect(root.style.scrollPaddingBottom).toBe('');
  });
});
