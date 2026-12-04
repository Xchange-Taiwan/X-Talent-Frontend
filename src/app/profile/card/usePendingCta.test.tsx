import { act, renderHook } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { PENDING_CTA_TIMEOUT_MS, usePendingCta } from './usePendingCta';

type Cta = 'schedule' | 'mentors';

beforeEach(() => {
  vi.useFakeTimers();
});

afterEach(() => {
  vi.useRealTimers();
});

describe('usePendingCta (AI Review round 2)', () => {
  it('marks the CTA pending while the handler runs without navigating', () => {
    const { result } = renderHook(() => usePendingCta<Cta>());
    const handler = vi.fn();
    act(() => result.current.run('schedule', handler));
    expect(handler).toHaveBeenCalledOnce();
    expect(result.current.pending).toBe('schedule');
  });

  it('clears pending and rethrows when the handler throws synchronously', () => {
    const { result } = renderHook(() => usePendingCta<Cta>());
    act(() => {
      expect(() =>
        result.current.run('schedule', () => {
          throw new Error('navigation failed');
        })
      ).toThrow('navigation failed');
    });
    expect(result.current.pending).toBeNull();
  });

  it('clears pending once an async handler settles, even if it rejects', async () => {
    const { result } = renderHook(() => usePendingCta<Cta>());
    let reject: (reason: Error) => void = () => undefined;
    act(() =>
      result.current.run(
        'mentors',
        () =>
          new Promise<void>((_, rej) => {
            reject = rej;
          })
      )
    );
    expect(result.current.pending).toBe('mentors');
    await act(async () => {
      reject(new Error('nope'));
      await Promise.resolve();
    });
    expect(result.current.pending).toBeNull();
  });

  it('clears pending after the fallback timeout when nothing navigates', () => {
    const { result } = renderHook(() => usePendingCta<Cta>());
    act(() => result.current.run('schedule', vi.fn()));
    act(() => {
      vi.advanceTimersByTime(PENDING_CTA_TIMEOUT_MS - 1);
    });
    expect(result.current.pending).toBe('schedule');
    act(() => {
      vi.advanceTimersByTime(1);
    });
    expect(result.current.pending).toBeNull();
  });

  it('honours a custom timeout and clears the timer on unmount', () => {
    const { result, unmount } = renderHook(() => usePendingCta<Cta>(1000));
    act(() => result.current.run('schedule', vi.fn()));
    act(() => {
      vi.advanceTimersByTime(1000);
    });
    expect(result.current.pending).toBeNull();
    act(() => result.current.run('mentors', vi.fn()));
    unmount();
    expect(vi.getTimerCount()).toBe(0);
  });
});
