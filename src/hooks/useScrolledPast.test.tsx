import { act, cleanup, render } from '@testing-library/react';
import React, { useState } from 'react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { useFixedHeaderBottom } from './useFixedHeaderBottom';
import { isScrolledPast, useScrolledPast } from './useScrolledPast';

describe('isScrolledPast', () => {
  const rect = (top: number, bottom: number) =>
    ({ top, bottom }) as DOMRectReadOnly;
  const root = { top: 70 } as DOMRectReadOnly;

  it('is false while the element intersects the viewport', () => {
    expect(
      isScrolledPast({
        isIntersecting: true,
        boundingClientRect: rect(80, 180),
        rootBounds: root,
      })
    ).toBe(false);
  });

  it('is true once the element has left through the top (under the site header)', () => {
    expect(
      isScrolledPast({
        isIntersecting: false,
        boundingClientRect: rect(-40, 60),
        rootBounds: root,
      })
    ).toBe(true);
  });

  it('is false when the element is below the fold rather than above it', () => {
    expect(
      isScrolledPast({
        isIntersecting: false,
        boundingClientRect: rect(1200, 1300),
        rootBounds: root,
      })
    ).toBe(false);
  });
});

describe('useScrolledPast', () => {
  type ObserverCallback = (
    entries: Partial<IntersectionObserverEntry>[]
  ) => void;
  let callback: ObserverCallback | null = null;
  const rootMargins: (string | undefined)[] = [];
  const disconnect = vi.fn();
  const original = globalThis.IntersectionObserver;

  beforeEach(() => {
    callback = null;
    rootMargins.length = 0;
    disconnect.mockClear();
    class MockIntersectionObserver {
      constructor(cb: ObserverCallback, options?: IntersectionObserverInit) {
        callback = cb;
        rootMargins.push(options?.rootMargin);
      }
      observe = vi.fn();
      unobserve = vi.fn();
      disconnect = disconnect;
    }
    globalThis.IntersectionObserver =
      MockIntersectionObserver as unknown as typeof IntersectionObserver;
  });

  afterEach(() => {
    // Unmount first: clearing the variables below must not re-render.
    cleanup();
    globalThis.IntersectionObserver = original;
    document.documentElement.style.removeProperty('--banner-height');
    document.documentElement.style.removeProperty('--header-height');
  });

  // Callers pass the header bottom from the shared useFixedHeaderBottom,
  // as ProfileEditLayout does.
  function Probe() {
    const [el, setEl] = useState<HTMLElement | null>(null);
    const past = useScrolledPast(el, useFixedHeaderBottom());
    return (
      <div ref={setEl} data-testid="probe" data-past={String(past)}>
        probe
      </div>
    );
  }

  it('reports scrolled-past and back, then disconnects on unmount', () => {
    const { getByTestId, unmount } = render(<Probe />);
    const probe = getByTestId('probe');
    expect(probe).toHaveAttribute('data-past', 'false');
    expect(rootMargins.at(-1)).toBe('-70px 0px 0px 0px');

    act(() => {
      callback?.([
        {
          isIntersecting: false,
          boundingClientRect: { top: -60, bottom: 40 } as DOMRectReadOnly,
          rootBounds: { top: 70 } as DOMRectReadOnly,
        },
      ]);
    });
    expect(probe).toHaveAttribute('data-past', 'true');

    act(() => {
      callback?.([
        {
          isIntersecting: true,
          boundingClientRect: { top: 70, bottom: 171 } as DOMRectReadOnly,
          rootBounds: { top: 70 } as DOMRectReadOnly,
        },
      ]);
    });
    expect(probe).toHaveAttribute('data-past', 'false');

    unmount();
    expect(disconnect).toHaveBeenCalled();
  });

  it('re-observes with the new offset when the announcement banner changes', async () => {
    render(<Probe />);
    expect(rootMargins.at(-1)).toBe('-70px 0px 0px 0px');

    await act(async () => {
      document.documentElement.style.setProperty('--banner-height', '48px');
      // MutationObserver callbacks run as microtasks.
      await Promise.resolve();
    });

    expect(rootMargins.at(-1)).toBe('-118px 0px 0px 0px');
    expect(disconnect).toHaveBeenCalled();
  });

  it('starts below the --header-height header plus the announcement banner', () => {
    document.documentElement.style.setProperty('--header-height', '64px');
    document.documentElement.style.setProperty('--banner-height', '40px');
    render(<Probe />);
    expect(rootMargins.at(-1)).toBe('-104px 0px 0px 0px');
  });

  it('uses an explicit offset when one is passed', () => {
    function Explicit() {
      const [el, setEl] = useState<HTMLElement | null>(null);
      useScrolledPast(el, 12);
      return <div ref={setEl} />;
    }
    render(<Explicit />);
    expect(rootMargins.at(-1)).toBe('-12px 0px 0px 0px');
  });

  // #1007 round 7: the offset is required, so the hook no longer runs its
  // own useFixedHeaderBottom (no extra MutationObserver on <html>).
  it('requires the top offset and does not observe <html> itself', () => {
    const observe = vi.spyOn(MutationObserver.prototype, 'observe');
    function Missing() {
      const [el, setEl] = useState<HTMLElement | null>(null);
      // @ts-expect-error topOffsetPx is required
      useScrolledPast(el);
      return <div ref={setEl} />;
    }
    function Explicit() {
      const [el, setEl] = useState<HTMLElement | null>(null);
      useScrolledPast(el, 40);
      return <div ref={setEl} />;
    }
    expect(Missing).toBeTypeOf('function');
    render(<Explicit />);
    expect(observe).not.toHaveBeenCalled();
    observe.mockRestore();
  });
});
