import { act, fireEvent, render, screen } from '@testing-library/react';
import * as React from 'react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { useScrollThumb } from './useScrollThumb';

function TestComponent() {
  const [handlers] = useScrollThumb();
  return React.createElement(
    'div',
    { ref: handlers.trackRefCallback },
    React.createElement('div', {
      ref: handlers.scrollRefCallback,
      onMouseEnter: handlers.onMouseEnter,
      onMouseLeave: handlers.onMouseLeave,
    })
  );
}

describe('useScrollThumb', () => {
  let disconnectMock: ReturnType<typeof vi.fn>;
  let observeMock: ReturnType<typeof vi.fn>;
  let removeEventListenerSpy: ReturnType<typeof vi.spyOn>;

  beforeEach(() => {
    disconnectMock = vi.fn();
    observeMock = vi.fn();
    class MockResizeObserver {
      observe = observeMock;
      unobserve = vi.fn();
      disconnect = disconnectMock;
    }
    globalThis.ResizeObserver =
      MockResizeObserver as unknown as typeof ResizeObserver;
    removeEventListenerSpy = vi.spyOn(
      HTMLDivElement.prototype,
      'removeEventListener'
    );
  });

  afterEach(() => {
    removeEventListenerSpy.mockRestore();
  });

  it('disconnects the ResizeObserver and removes the scroll listener on unmount', () => {
    const { unmount } = render(React.createElement(TestComponent));

    expect(observeMock).toHaveBeenCalledTimes(2); // track + scroll elements

    unmount();

    expect(disconnectMock).toHaveBeenCalledTimes(1);
    expect(removeEventListenerSpy).toHaveBeenCalledWith(
      'scroll',
      expect.any(Function)
    );
  });
});

/**
 * jsdom has no layout: a 400px track (title + list), a 360px list and
 * `scrollHeight` px of content. The thumb is 80px at 1800px of content, so it
 * has 320px of room for 1440px of scrolling.
 */
function Panel({ withList = true }: { withList?: boolean }) {
  const [handlers, thumb] = useScrollThumb();
  return React.createElement(
    'div',
    {
      ref: handlers.panelRefCallback,
      onMouseEnter: handlers.onMouseEnter,
      onMouseLeave: handlers.onMouseLeave,
      'data-testid': 'panel',
    },
    React.createElement(
      'div',
      { ref: handlers.trackRefCallback, 'data-testid': 'track' },
      React.createElement('h2', { 'data-testid': 'title' }),
      withList &&
        React.createElement(
          'div',
          { ref: handlers.scrollRefCallback, 'data-testid': 'list' },
          React.createElement('p', { 'data-testid': 'content' })
        ),
      thumb.visible &&
        React.createElement('div', {
          ...handlers.thumbProps,
          'data-testid': 'thumb',
          'data-active': String(thumb.active),
          'data-top': thumb.top,
          'data-height': thumb.height,
        })
    )
  );
}

describe('useScrollThumb with a mouse (#1066)', () => {
  let scrollHeight: number;
  let resizeCallbacks: Map<Element, () => void>;

  beforeEach(() => {
    vi.useFakeTimers();
    scrollHeight = 1800;
    resizeCallbacks = new Map();
    class MockResizeObserver {
      constructor(private callback: () => void) {}
      observe = (el: Element) => resizeCallbacks.set(el, this.callback);
      unobserve = vi.fn();
      disconnect = vi.fn();
    }
    globalThis.ResizeObserver =
      MockResizeObserver as unknown as typeof ResizeObserver;
    vi.spyOn(HTMLElement.prototype, 'clientHeight', 'get').mockImplementation(
      function (this: HTMLElement) {
        return this.dataset.testid === 'track' ? 400 : 360;
      }
    );
    vi.spyOn(HTMLElement.prototype, 'scrollHeight', 'get').mockImplementation(
      () => scrollHeight
    );
  });

  afterEach(() => {
    vi.useRealTimers();
    vi.restoreAllMocks();
  });

  const setup = () => {
    const view = render(React.createElement(Panel));
    return { ...view, list: screen.getByTestId('list') };
  };

  it('scrolls the list in step with a dragged thumb and stops at both ends', () => {
    const { list } = setup();
    const thumb = screen.getByTestId('thumb');

    fireEvent.pointerDown(thumb, { button: 0, clientY: 10 });
    fireEvent.pointerMove(thumb, { clientY: 10 + 160 });
    expect(list.scrollTop).toBeCloseTo(720); // half of the 320px of room

    fireEvent.pointerMove(thumb, { clientY: 5000 });
    expect(list.scrollTop).toBeCloseTo(1440);

    fireEvent.pointerMove(thumb, { clientY: -5000 });
    expect(list.scrollTop).toBe(0);
  });

  it.each(['pointerUp', 'pointerCancel', 'lostPointerCapture'] as const)(
    'stops dragging on %s',
    (eventName) => {
      const { list } = setup();
      const thumb = screen.getByTestId('thumb');

      fireEvent.pointerDown(thumb, { button: 0, clientY: 0 });
      fireEvent[eventName](thumb);
      fireEvent.pointerMove(thumb, { clientY: 200 });

      expect(list.scrollTop).toBe(0);
    }
  );

  it('does not drag with the right mouse button', () => {
    const { list } = setup();
    const thumb = screen.getByTestId('thumb');

    fireEvent.pointerDown(thumb, { button: 2, clientY: 0 });
    fireEvent.pointerMove(thumb, { clientY: 200 });

    expect(list.scrollTop).toBe(0);
  });

  it('keeps the thumb shown while it is dragged outside the panel, then hides it', () => {
    setup();
    const panel = screen.getByTestId('panel');
    const thumb = screen.getByTestId('thumb');

    fireEvent.mouseEnter(panel);
    fireEvent.pointerDown(thumb, { button: 0, clientY: 0 });
    fireEvent.mouseLeave(panel);
    act(() => vi.advanceTimersByTime(3000));
    expect(thumb.dataset.active).toBe('true');

    fireEvent.pointerUp(thumb);
    act(() => vi.advanceTimersByTime(3000));
    expect(thumb.dataset.active).toBe('false');
  });

  it('scrolls the list, not the page, when the wheel turns outside the list', () => {
    const { list } = setup();

    // fireEvent returns false when the default (page scroll) was prevented.
    expect(fireEvent.wheel(screen.getByTestId('title'), { deltaY: 120 })).toBe(
      false
    );
    expect(list.scrollTop).toBe(120);

    // Firefox reports lines.
    fireEvent.wheel(screen.getByTestId('thumb'), { deltaY: 3, deltaMode: 1 });
    expect(list.scrollTop).toBe(168);
  });

  it('leaves the wheel to the browser over the list, for zoom, and when nothing overflows', () => {
    const { list } = setup();
    const title = screen.getByTestId('title');

    expect(
      fireEvent.wheel(screen.getByTestId('content'), { deltaY: 120 })
    ).toBe(true);
    expect(fireEvent.wheel(title, { deltaY: 120, ctrlKey: true })).toBe(true);
    scrollHeight = 360;
    expect(fireEvent.wheel(title, { deltaY: 120 })).toBe(true);
    expect(list.scrollTop).toBe(0);
  });

  it('moves the thumb up when more items load at the bottom', () => {
    const { list } = setup();
    list.scrollTop = 1440;
    act(() => resizeCallbacks.get(list)?.());
    expect(Number(screen.getByTestId('thumb').dataset.top)).toBeCloseTo(320);

    scrollHeight = 3600;
    act(() => resizeCallbacks.get(screen.getByTestId('content'))?.());

    const thumb = screen.getByTestId('thumb');
    expect(Number(thumb.dataset.height)).toBeCloseTo(40);
    expect(Number(thumb.dataset.top)).toBeCloseTo(160);
  });

  it('forgets a drag when the list gets too short to scroll', () => {
    const { list } = setup();
    fireEvent.pointerDown(screen.getByTestId('thumb'), {
      button: 0,
      clientY: 0,
    });

    scrollHeight = 360;
    act(() => resizeCallbacks.get(screen.getByTestId('content'))?.());
    expect(screen.queryByTestId('thumb')).toBeNull();

    scrollHeight = 1800;
    act(() => resizeCallbacks.get(screen.getByTestId('content'))?.());
    fireEvent.pointerMove(screen.getByTestId('thumb'), { clientY: 200 });
    expect(list.scrollTop).toBe(0);
  });

  it('forgets a drag when the list unmounts under it', () => {
    const { rerender } = setup();
    fireEvent.pointerDown(screen.getByTestId('thumb'), {
      button: 0,
      clientY: 0,
    });

    rerender(React.createElement(Panel, { withList: false }));
    expect(screen.queryByTestId('thumb')).toBeNull();
    rerender(React.createElement(Panel));
    fireEvent.pointerMove(screen.getByTestId('thumb'), { clientY: 200 });

    expect(screen.getByTestId('list').scrollTop).toBe(0);
  });
});
