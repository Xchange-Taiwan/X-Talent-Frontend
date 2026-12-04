'use client';

import { useCallback, useEffect, useRef, useState } from 'react';

/**
 * A busy primary CTA recovers on its own if navigation never happens (the
 * handler did nothing, or the route change was blocked): after this long.
 */
export const PENDING_CTA_TIMEOUT_MS = 8000;

/**
 * Busy state for CTAs that navigate away: the pressed CTA shows busy so it
 * cannot fire twice. It is always released: right away if the handler throws
 * (the error is rethrown) or its promise settles, otherwise by a timeout
 * fallback when nothing navigates away.
 */
export function usePendingCta<T extends string>(
  timeoutMs: number = PENDING_CTA_TIMEOUT_MS
) {
  const [pending, setPending] = useState<T | null>(null);
  const timer = useRef<ReturnType<typeof setTimeout>>();

  useEffect(() => () => clearTimeout(timer.current), []);

  const run = useCallback(
    (cta: T, handler: () => void | Promise<void>) => {
      const release = () => {
        clearTimeout(timer.current);
        setPending(null);
      };
      setPending(cta);
      clearTimeout(timer.current);
      timer.current = setTimeout(release, timeoutMs);
      try {
        const result = handler();
        if (result && typeof result.then === 'function') {
          void result.then(release, release);
        }
      } catch (error) {
        release();
        throw error;
      }
    },
    [timeoutMs]
  );

  return { pending, run };
}
