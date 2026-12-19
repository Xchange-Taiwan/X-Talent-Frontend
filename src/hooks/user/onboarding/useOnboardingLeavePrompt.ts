'use client';

import { useCallback, useEffect, useRef, useState } from 'react';

import { replayClickWithoutTracking } from '@/lib/analyticsClickReplay';

export interface OnboardingLeavePrompt {
  isOpen: boolean;
  /** 繼續填寫 / × / Esc: close the dialog and stay on the page. */
  stay: () => void;
  /** 離開: close the dialog and go where the user was heading. */
  leave: () => void;
  /**
   * For navigation the page starts itself (e.g. 上一步 on the first step):
   * asks first while the prompt is enabled, otherwise runs `action` at once.
   */
  guardNavigate: (action: () => void) => void;
}

/**
 * The 離開資料建立 prompt of the onboarding wizards (#1022, Bonny prototype).
 *
 * While `enabled`, a click on an in-app link (the site logo, the header
 * navigation, any other same-origin `<a>`) is held back and the dialog opens,
 * on every step and whether or not anything was typed. 離開 then goes to the
 * clicked link; the draft is already in localStorage, so nothing is lost.
 *
 * It deliberately leaves alone what the prototype does not guard: external
 * links, links that open a new tab or download, modified clicks (Ctrl / Cmd /
 * Shift / Alt), `#hash` links and a link to the page the user is on. It adds no
 * `beforeunload` prompt and does not touch browser back / forward.
 *
 * App Router has no routeChangeStart hook, so the click is caught on `document`
 * in the capture phase (before Next's `<Link>` handler). 離開 replays the very
 * same click on the same link with the guard stepped aside, so the link
 * behaves exactly as it would have (a Next `<Link>` navigates client-side with
 * its own options, a plain `<a>` loads the page). That also keeps the hook
 * free of the router, so it works wherever the wizard is rendered.
 */
export function useOnboardingLeavePrompt(
  enabled: boolean
): OnboardingLeavePrompt {
  const [pendingAction, setPendingAction] = useState<(() => void) | null>(null);
  const isReplayingRef = useRef(false);

  useEffect(() => {
    if (!enabled) return undefined;
    const handler = (event: MouseEvent) => {
      if (isReplayingRef.current) return;
      if (event.defaultPrevented) return;
      if (event.button !== 0) return;
      if (event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) {
        return;
      }
      const anchor = (event.target as HTMLElement | null)?.closest?.('a');
      if (!anchor) return;
      const target = anchor.getAttribute('target');
      if (target && target !== '_self') return;
      if (anchor.hasAttribute('download')) return;
      const href = anchor.getAttribute('href');
      if (!href || href.startsWith('#')) return;

      let url: URL;
      try {
        url = new URL(href, window.location.href);
      } catch {
        return;
      }
      if (url.origin !== window.location.origin) return;
      const destination = url.pathname + url.search + url.hash;
      const current =
        window.location.pathname +
        window.location.search +
        window.location.hash;
      if (destination === current) return;

      event.preventDefault();
      event.stopPropagation();
      setPendingAction(() => () => {
        if (!anchor.isConnected) {
          window.location.assign(url.href);
          return;
        }
        isReplayingRef.current = true;
        try {
          // The original click was already sent to GA; do not count the replay.
          replayClickWithoutTracking(anchor);
        } finally {
          isReplayingRef.current = false;
        }
      });
    };
    document.addEventListener('click', handler, true);
    return () => document.removeEventListener('click', handler, true);
  }, [enabled]);

  // A prompt left open when the guard turns off must not stay on screen.
  useEffect(() => {
    if (!enabled) setPendingAction(null);
  }, [enabled]);

  const stay = useCallback(() => setPendingAction(null), []);

  const leave = useCallback(() => {
    const action = pendingAction;
    setPendingAction(null);
    action?.();
  }, [pendingAction]);

  const guardNavigate = useCallback(
    (action: () => void) => {
      if (enabled) {
        setPendingAction(() => action);
      } else {
        action();
      }
    },
    [enabled]
  );

  return { isOpen: pendingAction !== null, stay, leave, guardNavigate };
}
