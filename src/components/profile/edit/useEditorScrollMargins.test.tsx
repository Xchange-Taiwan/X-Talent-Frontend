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
    root.style.removeProperty('--banner-height');
  });

  function Harness({ saveBarVisible }: { saveBarVisible: boolean }) {
    const [nav, setNav] = useState<HTMLElement | null>(null);
    const [bar, setBar] = useState<HTMLElement | null>(null);
    const { top, bottom } = useEditorScrollMargins({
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

  it('measures the header, banner and chapter strip for the top margin', () => {
    root.style.setProperty('--banner-height', '40px');
    render(<Harness saveBarVisible={false} />);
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

  it('follows the announcement banner when it changes', async () => {
    render(<Harness saveBarVisible={false} />);
    expect(margins()).toBe('150/0');
    await act(async () => {
      root.style.setProperty('--banner-height', '48px');
      await Promise.resolve();
    });
    expect(margins()).toBe('198/0');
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

  it('never writes scroll-padding on <html> (it made the sticky nav / bar jump when tabbed)', () => {
    render(<Harness saveBarVisible />);
    expect(root.style.scrollPaddingTop).toBe('');
    expect(root.style.scrollPaddingBottom).toBe('');
  });
});
