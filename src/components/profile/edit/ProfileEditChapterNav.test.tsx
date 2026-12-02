import { fireEvent, render, screen } from '@testing-library/react';
import React from 'react';
import { afterEach, describe, expect, it, vi } from 'vitest';

import {
  computeChapterStripScrollLeft,
  ProfileEditChapterNav,
} from './ProfileEditChapterNav';

describe('computeChapterStripScrollLeft (#1007)', () => {
  const list = { listLeft: 20, listRight: 370, scrollLeft: 100 };

  it('leaves the strip alone when the active item is fully visible', () => {
    expect(
      computeChapterStripScrollLeft({ ...list, itemLeft: 40, itemRight: 120 })
    ).toBeNull();
  });

  it('scrolls right just enough (plus the 2px ring gutter) for an item cut off on the right', () => {
    expect(
      computeChapterStripScrollLeft({ ...list, itemLeft: 330, itemRight: 410 })
    ).toBe(142);
  });

  it('scrolls left for an item cut off on the left, never below 0', () => {
    expect(
      computeChapterStripScrollLeft({ ...list, itemLeft: -10, itemRight: 60 })
    ).toBe(68);
    expect(
      computeChapterStripScrollLeft({
        ...list,
        scrollLeft: 10,
        itemLeft: -10,
        itemRight: 60,
      })
    ).toBe(0);
  });
});

describe('ProfileEditChapterNav active item in the 390px strip (#1007)', () => {
  const originalMatchMedia = window.matchMedia;
  afterEach(() => {
    window.matchMedia = originalMatchMedia;
    vi.restoreAllMocks();
  });

  function mockStrip(reduceMotion: boolean) {
    window.matchMedia = vi.fn((query: string) => ({
      matches: reduceMotion && query.includes('reduce'),
      media: query,
      addEventListener: vi.fn(),
      removeEventListener: vi.fn(),
    })) as unknown as typeof window.matchMedia;
    const listScrollTo = vi.fn();
    vi.spyOn(HTMLElement.prototype, 'getBoundingClientRect').mockImplementation(
      function (this: HTMLElement) {
        if (this.tagName === 'UL') {
          return { left: 20, right: 370 } as DOMRect;
        }
        if (this.textContent === '個人連結') {
          return { left: 400, right: 480 } as DOMRect;
        }
        return { left: 30, right: 100 } as DOMRect;
      }
    );
    return listScrollTo;
  }

  it('scrolls only the strip horizontally to the newly active chapter', () => {
    const listScrollTo = mockStrip(false);
    const windowScroll = vi
      .spyOn(window, 'scrollTo')
      .mockImplementation(() => {});
    const { rerender } = render(
      <ProfileEditChapterNav isMentor={false} activeChapterId="basic-info" />
    );
    const list = screen.getByRole('list');
    list.scrollTo = listScrollTo;
    rerender(
      <ProfileEditChapterNav isMentor={false} activeChapterId="links" />
    );

    expect(listScrollTo).toHaveBeenCalledWith({
      left: 112,
      behavior: 'smooth',
    });
    expect(windowScroll).not.toHaveBeenCalled();
  });

  it('jumps without animation when the user prefers reduced motion', () => {
    const listScrollTo = mockStrip(true);
    const { rerender } = render(
      <ProfileEditChapterNav isMentor={false} activeChapterId="basic-info" />
    );
    screen.getByRole('list').scrollTo = listScrollTo;
    rerender(
      <ProfileEditChapterNav isMentor={false} activeChapterId="links" />
    );

    expect(listScrollTo).toHaveBeenCalledWith({ left: 112, behavior: 'auto' });
  });

  it('forwards its ref to the <nav> (measured for the editor scroll padding)', () => {
    const ref = React.createRef<HTMLElement>();
    render(<ProfileEditChapterNav ref={ref} isMentor={false} />);
    expect(ref.current).toBe(screen.getByTestId('profile-edit-chapter-nav'));
  });
});

describe('ProfileEditChapterNav (#959)', () => {
  it('renders Mentor chapter labels with 服務與專長 and scrolls to clicked target', () => {
    const scrollSpy = vi.fn();
    const target = document.createElement('div');
    target.id = 'mentor-expertise';
    target.scrollIntoView = scrollSpy;
    document.body.appendChild(target);

    try {
      render(<ProfileEditChapterNav isMentor={true} />);

      expect(
        screen.getByRole('button', { name: '服務與專長' })
      ).toBeInTheDocument();
      expect(
        screen.queryByRole('button', { name: '交流偏好' })
      ).not.toBeInTheDocument();

      fireEvent.click(screen.getByRole('button', { name: '服務與專長' }));
      expect(scrollSpy).toHaveBeenCalledTimes(1);
    } finally {
      document.body.removeChild(target);
    }
  });

  it('matches the Design Hub metrics: 152px column, 44px items, solid brand-50 active state (#1007)', () => {
    render(<ProfileEditChapterNav isMentor={false} activeChapterId="about" />);

    const nav = screen.getByTestId('profile-edit-chapter-nav');
    expect(nav).toHaveClass('lg:w-[152px]');
    expect(nav).not.toHaveClass('xl:w-48');
    // The page header is no longer sticky, so the nav sits just under the
    // site header, plus the announcement banner when it shows.
    expect(nav).toHaveClass(
      'top-[calc(var(--header-height)_+_var(--banner-height,0px))]',
      'lg:top-[calc(var(--header-height)_+_30px_+_var(--banner-height,0px))]'
    );
    // The 2px ring gutter of the scrolling strip is cancelled by a negative
    // margin, so items line up with the content edge (x=85 at 1280).
    expect(nav.querySelector('ul')).toHaveClass(
      'p-0.5',
      '-mx-0.5',
      'lg:m-0',
      'lg:p-0'
    );

    const active = screen.getByRole('button', { name: '關於我' });
    const inactive = screen.getByRole('button', { name: '基本資料' });
    expect(active).toHaveAttribute('aria-current', 'location');

    for (const item of [active, inactive]) {
      // 390px horizontal nav: 48px / 13px; desktop: 44px / 14px, radius 8.
      expect(item).toHaveClass(
        'min-h-12',
        'text-13',
        'lg:min-h-11',
        'lg:text-sm',
        'rounded-lg'
      );
    }
    expect(active).toHaveClass('bg-brand-50', 'pl-3', 'font-semibold');
    expect(active).not.toHaveClass('bg-brand-100/55');
    expect(inactive).toHaveClass('font-normal');
    expect(inactive).not.toHaveClass('font-medium');
  });

  it('renders Mentee chapter labels with 交流偏好', () => {
    render(<ProfileEditChapterNav isMentor={false} />);

    expect(
      screen.getByRole('button', { name: '交流偏好' })
    ).toBeInTheDocument();
    expect(
      screen.queryByRole('button', { name: '服務與專長' })
    ).not.toBeInTheDocument();
  });
});

describe('ProfileEditChapterNav active-chapter tracking (#1007)', () => {
  const originalIO = globalThis.IntersectionObserver;
  const originalOffsetHeight = Object.getOwnPropertyDescriptor(
    HTMLElement.prototype,
    'offsetHeight'
  );
  afterEach(() => {
    globalThis.IntersectionObserver = originalIO;
    if (originalOffsetHeight) {
      Object.defineProperty(
        HTMLElement.prototype,
        'offsetHeight',
        originalOffsetHeight
      );
    }
  });

  // A chapter jump lands the target right under the sticky chrome (the
  // editor's top scroll margin). The observed area must start a little
  // below that line, so the previous chapter, whose bottom ends 32px above
  // it, no longer counts as visible and the jumped-to chapter is active.
  it('starts the observed area 8px under the editor top scroll margin (header + 390 strip)', () => {
    const margins: (string | undefined)[] = [];
    class MockIO {
      constructor(_cb: unknown, options?: IntersectionObserverInit) {
        margins.push(options?.rootMargin);
      }
      observe = vi.fn();
      disconnect = vi.fn();
    }
    globalThis.IntersectionObserver =
      MockIO as unknown as typeof IntersectionObserver;
    Object.defineProperty(HTMLElement.prototype, 'offsetHeight', {
      configurable: true,
      get(this: HTMLElement) {
        return this.tagName === 'NAV' ? 91 : 0;
      },
    });

    render(<ProfileEditChapterNav isMentor={false} />);
    // 70px header + 91px strip + 3px air + 8px.
    expect(margins.at(-1)).toBe('-172px 0px -60% 0px');
  });
});
