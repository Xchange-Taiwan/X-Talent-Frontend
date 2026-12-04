'use client';

import {
  type RefObject,
  type TransitionEvent,
  useCallback,
  useEffect,
  useLayoutEffect,
  useRef,
  useState,
} from 'react';

import { useMediaQuery } from '@/hooks/useMediaQuery';

/** How long the back face shows before the intro flips to the front. */
export const WELCOME_CARD_INTRO_DELAY_MS = 500;
/** Flip animation length (latest v76 / v8 computed transition: 0.55s). */
export const WELCOME_CARD_FLIP_DURATION_MS = 550;
/**
 * Ends a flip when `transitionend` never fires (background tab, interrupted).
 * Restarts whenever the flip reverses mid-flight.
 */
export const WELCOME_CARD_FLIP_FALLBACK_MS = WELCOME_CARD_FLIP_DURATION_MS + 50;

const REDUCED_MOTION_QUERY = '(prefers-reduced-motion: reduce)';

/**
 * Flip lifecycle. The card only lives in a 3D rendering context while it
 * turns (`prepare` → `flipping`); at `rest` it is a plain 2D rotation so the
 * tilted text is rasterised crisply (#1004, option B).
 * - `prepare`: 3D start pose, no transition (committed for one style flush)
 * - `flipping`: 3D end pose with the 0.55s transition
 * - `settle`: back to the 2D pose, transition off for one style flush
 */
export type WelcomeFlipCardPhase = 'rest' | 'prepare' | 'flipping' | 'settle';

export interface WelcomeFlipCardMotion {
  /** Which face is (or is turning to be) shown; drives aria state. */
  isFlipped: boolean;
  phase: WelcomeFlipCardPhase;
  /** The intro is still waiting to flip from the back to the front. */
  introPending: boolean;
  /** Attach to the rotating element (forces the style flush per swap). */
  rotatorRef: RefObject<HTMLDivElement>;
  /** Flip to the other face (click / Enter / Space). */
  toggle: () => void;
  /** Attach as the rotator's `onTransitionEnd`. */
  onRotatorTransitionEnd: (event: TransitionEvent<HTMLElement>) => void;
}

/**
 * State machine for the welcome card flip (#1004): the 0.5s back-face intro,
 * the 2D → 3D → 2D flip phases, ending on the rotator's own `transitionend`
 * (or a fallback timer), and `prefers-reduced-motion` (no intro, no 3D,
 * instant face swap — including when the setting changes mid-flip).
 */
export function useWelcomeFlipCardMotion({
  defaultFlipped = false,
  playIntro = true,
}: {
  defaultFlipped?: boolean;
  playIntro?: boolean;
} = {}): WelcomeFlipCardMotion {
  const prefersReducedMotion = useMediaQuery(REDUCED_MOTION_QUERY);

  const [introPending, setIntroPending] = useState<boolean>(
    () => playIntro && !defaultFlipped && !prefersReducedMotion
  );
  const [isFlipped, setIsFlipped] = useState<boolean>(
    () => defaultFlipped || introPending
  );
  const [phase, setPhase] = useState<WelcomeFlipCardPhase>('rest');
  const pendingFlipRef = useRef<boolean>(isFlipped);
  const rotatorRef = useRef<HTMLDivElement>(null);

  const startFlip = (next: boolean) => {
    if (prefersReducedMotion) {
      setPhase('rest');
      setIsFlipped(next);
      return;
    }
    if (phase === 'flipping') {
      // Reverse mid-flight; the transition continues from the current pose.
      setIsFlipped(next);
      return;
    }
    pendingFlipRef.current = next;
    setPhase('prepare');
  };

  const startFlipRef = useRef(startFlip);
  useEffect(() => {
    startFlipRef.current = startFlip;
  });

  // Intro: back face for ~0.5s, then flip to the front. Reduced motion
  // (also when it resolves only after hydration) goes straight to the front.
  useEffect(() => {
    if (!introPending) return;
    if (prefersReducedMotion) {
      setIntroPending(false);
      setIsFlipped(false);
      return;
    }
    const timer = window.setTimeout(() => {
      setIntroPending(false);
      startFlipRef.current(false);
    }, WELCOME_CARD_INTRO_DELAY_MS);
    return () => window.clearTimeout(timer);
  }, [introPending, prefersReducedMotion]);

  // Reduced motion switched on while turning: drop the 3D context at once.
  useEffect(() => {
    if (prefersReducedMotion) {
      setPhase('rest');
    }
  }, [prefersReducedMotion]);

  // Each 3D/2D swap is committed for one style flush with transitions off,
  // so the flip interpolates rotateY() function by function (not a matrix)
  // and the hand-back to 2D happens between visually identical poses.
  useLayoutEffect(() => {
    if (phase !== 'prepare' && phase !== 'settle') return;
    void rotatorRef.current?.getBoundingClientRect();
    if (phase === 'prepare') {
      setIsFlipped(pendingFlipRef.current);
      setPhase('flipping');
    } else {
      setPhase('rest');
    }
  }, [phase]);

  // Fallback when transitionend never fires (background tab, interrupted).
  useEffect(() => {
    if (phase !== 'flipping') return;
    const timer = window.setTimeout(
      () => setPhase('settle'),
      WELCOME_CARD_FLIP_FALLBACK_MS
    );
    return () => window.clearTimeout(timer);
  }, [phase, isFlipped]);

  const toggle = () => {
    setIntroPending(false);
    startFlip(!isFlipped);
  };

  const onRotatorTransitionEnd = useCallback(
    (event: TransitionEvent<HTMLElement>) => {
      // Children (e.g. the 編輯資料 hover) bubble their own transitions.
      if (event.target !== event.currentTarget) return;
      setPhase((current) => (current === 'flipping' ? 'settle' : current));
    },
    []
  );

  return {
    isFlipped,
    phase,
    introPending,
    rotatorRef,
    toggle,
    onRotatorTransitionEnd,
  };
}
