import { act, cleanup, render, screen } from '@testing-library/react';
import React from 'react';
import { afterEach, describe, expect, it, vi } from 'vitest';

import { useFixedHeaderBottom } from './useFixedHeaderBottom';

// One live reading of the fixed site header + announcement banner bottom,
// shared by every consumer (useScrolledPast, the profile editor scroll
// margins) instead of one MutationObserver per hook (#1007 review).
describe('useFixedHeaderBottom', () => {
  const root = document.documentElement;

  afterEach(() => {
    // Unmount first: clearing the variables below must not re-render.
    cleanup();
    root.style.removeProperty('--banner-height');
    root.style.removeProperty('--header-height');
    vi.restoreAllMocks();
  });

  function Probe({ id }: { id: string }) {
    const bottom = useFixedHeaderBottom();
    return <output data-testid={id}>{bottom}</output>;
  }

  it('reads --header-height + --banner-height on <html>', () => {
    root.style.setProperty('--header-height', '64px');
    root.style.setProperty('--banner-height', '40px');
    render(<Probe id="a" />);
    expect(screen.getByTestId('a')).toHaveTextContent('104');
  });

  it('falls back to the 70px header without a banner', () => {
    render(<Probe id="a" />);
    expect(screen.getByTestId('a')).toHaveTextContent('70');
  });

  it('updates every consumer when the banner changes, through a single observer', async () => {
    const observe = vi.spyOn(MutationObserver.prototype, 'observe');
    const { unmount } = render(
      <>
        <Probe id="a" />
        <Probe id="b" />
      </>
    );
    expect(observe).toHaveBeenCalledTimes(1);
    expect(observe).toHaveBeenCalledWith(root, {
      attributes: true,
      attributeFilter: ['style', 'class'],
    });

    await act(async () => {
      root.style.setProperty('--banner-height', '48px');
      // MutationObserver callbacks run as microtasks.
      await Promise.resolve();
    });
    expect(screen.getByTestId('a')).toHaveTextContent('118');
    expect(screen.getByTestId('b')).toHaveTextContent('118');

    const disconnect = vi.spyOn(MutationObserver.prototype, 'disconnect');
    unmount();
    expect(disconnect).toHaveBeenCalledTimes(1);
  });

  it('subscribes again after every consumer has unmounted', async () => {
    const first = render(<Probe id="a" />);
    first.unmount();
    render(<Probe id="b" />);
    await act(async () => {
      root.style.setProperty('--banner-height', '20px');
      await Promise.resolve();
    });
    expect(screen.getByTestId('b')).toHaveTextContent('90');
  });
});
