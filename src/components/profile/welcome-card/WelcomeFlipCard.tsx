'use client';

import { RotateCcw } from 'lucide-react';
import Image, { type StaticImageData } from 'next/image';
import React, {
  type ReactNode,
  useEffect,
  useLayoutEffect,
  useRef,
  useState,
} from 'react';

import LogoImgUrl from '@/assets/logo.svg';
import { useMediaQuery } from '@/hooks/useMediaQuery';
import { FOCUS_RING_NO_OFFSET_CLASSES } from '@/lib/ui/focusRing';
import { cn } from '@/lib/utils';

export type WelcomeFlipCardVariant = 'mentor' | 'mentee';

/** How long the back face shows before the intro flips to the front. */
export const WELCOME_CARD_INTRO_DELAY_MS = 500;
/** Flip animation length (D-2 design: 0.95s). */
export const WELCOME_CARD_FLIP_DURATION_MS = 950;

const REDUCED_MOTION_QUERY = '(prefers-reduced-motion: reduce)';

/**
 * Tag chip shared by both cards (mentor skills, mentee interests):
 * 12px 400, .6px tracking, 5px 9px padding (D-2 design, #1004).
 */
export const WELCOME_CARD_TAG_CLASSES =
  'bg-welcome-card-tag-bg text-welcome-card-tag-text inline-flex max-w-full items-center rounded-[20px] px-[9px] py-[5px] text-xs leading-4 font-normal tracking-[0.6px] [overflow-wrap:anywhere]';

/** Everything that differs between the D-2 mentor card and the mentee card. */
const VARIANT_CONFIG: Readonly<
  Record<
    WelcomeFlipCardVariant,
    {
      roleLabel: string;
      badge: string;
      backFooter: string;
      /** Mentor: welcome copy block; mentee: one big headline (Bonny 11/30). */
      backCopy: 'welcome' | 'headline';
      /** Small round flip hint on the cover (mentee prototype only). */
      showFlipHint: boolean;
      /** Learners' names and avatars are masked from session replay. */
      maskPersonalData: boolean;
      nameClassName: string;
    }
  >
> = {
  mentor: {
    roleLabel: '導師',
    badge: 'MENTOR',
    backFooter: 'X-Talent Mentor',
    backCopy: 'welcome',
    showFlipHint: false,
    maskPersonalData: false,
    nameClassName: 'truncate',
  },
  mentee: {
    roleLabel: '學員',
    badge: 'MENTEE',
    backFooter: 'X-Talent Mentee',
    backCopy: 'headline',
    showFlipHint: true,
    maskPersonalData: true,
    nameClassName: '[overflow-wrap:anywhere]',
  },
};

/**
 * Flip lifecycle. The card only lives in a 3D rendering context while it
 * turns (`prepare` → `flipping`); at `rest` it is a plain 2D rotation so the
 * tilted text is rasterised crisply (#1004, option B).
 * - `prepare`: 3D start pose, no transition (committed for one style flush)
 * - `flipping`: 3D end pose with the 0.95s transition
 * - `settle`: back to the 2D pose, transition off for one style flush
 */
export type WelcomeFlipCardPhase = 'rest' | 'prepare' | 'flipping' | 'settle';

const FLIP_EASING = 'ease-[cubic-bezier(0.2,0.72,0.16,1)]';

// 2D resting pose. Both faces show the same visual -1.5deg tilt: the back's
// 3D pose `rotateY(180deg) rotate(1.5deg)` mirrors to -1.5deg on screen, so
// returning to 2D after a flip never jumps. Hover lifts 3px and straightens;
// a visible keyboard ring (drawn unrotated) also straightens the card.
const REST_TRANSFORM =
  'motion-safe:[transform:rotate(-1.5deg)_translateY(0px)] motion-safe:group-hover:[transform:rotate(0deg)_translateY(-3px)] motion-safe:group-has-[:focus-visible]:[transform:rotate(0deg)_translateY(0px)] motion-reduce:[transform:none]';
const FRONT_3D_TRANSFORM =
  '[transform:rotateY(0deg)_rotate(-1.5deg)_translateY(0px)] group-hover:[transform:rotateY(0deg)_rotate(0deg)_translateY(-3px)] group-has-[:focus-visible]:[transform:rotateY(0deg)_rotate(0deg)_translateY(0px)]';
const BACK_3D_TRANSFORM =
  '[transform:rotateY(180deg)_rotate(1.5deg)_translateY(0px)] group-hover:[transform:rotateY(180deg)_rotate(0deg)_translateY(-3px)] group-has-[:focus-visible]:[transform:rotateY(180deg)_rotate(0deg)_translateY(0px)]';

export interface WelcomeFlipCardMotionClasses {
  /** Wrapper around the flip surface and rotator (perspective lives here). */
  stage: string;
  rotator: string;
  front: string;
  back: string;
}

/**
 * Class decisions for each flip phase. Pure so the "3D only while flipping"
 * rule is unit-testable without a layout engine.
 */
export function getWelcomeFlipCardMotionClasses({
  phase,
  isFlipped,
  introPending = false,
}: {
  phase: WelcomeFlipCardPhase;
  isFlipped: boolean;
  /** Intro is waiting to flip to the front: keep reduced-motion users on it. */
  introPending?: boolean;
}): WelcomeFlipCardMotionClasses {
  const is3D = phase === 'prepare' || phase === 'flipping';

  if (is3D) {
    return {
      stage: '[perspective:1400px]',
      rotator: cn(
        '[transform-style:preserve-3d]',
        isFlipped ? BACK_3D_TRANSFORM : FRONT_3D_TRANSFORM,
        phase === 'flipping'
          ? cn('transition-transform duration-[950ms]', FLIP_EASING)
          : 'transition-none'
      ),
      front: '[backface-visibility:hidden]',
      back: '[backface-visibility:hidden] [transform:rotateY(180deg)]',
    };
  }

  return {
    stage: '',
    rotator: cn(
      REST_TRANSFORM,
      phase === 'settle'
        ? 'transition-none'
        : 'motion-safe:transition-transform motion-safe:duration-[950ms] motion-safe:ease-[cubic-bezier(0.2,0.72,0.16,1)]'
    ),
    front: cn(
      isFlipped && 'invisible',
      introPending && 'motion-reduce:visible'
    ),
    back: cn(
      !isFlipped && 'invisible',
      introPending && 'motion-reduce:invisible'
    ),
  };
}

export interface WelcomeFlipCardProps {
  variant: WelcomeFlipCardVariant;
  name: string;
  avatarSrc: string | StaticImageData;
  /** First role line (14px). */
  jobTitle?: string;
  /** Second role line, rendered as "at {company}" (12px, muted). */
  company?: string;
  /** Variant-specific front content rendered under the name and role. */
  children?: ReactNode;
  defaultFlipped?: boolean;
  /**
   * Show the back face first and flip to the front after ~0.5s (D-2 intro).
   * Skipped for `defaultFlipped` and for `prefers-reduced-motion`.
   */
  playIntro?: boolean;
  onEditProfile?: () => void;
  className?: string;
}

/**
 * Shared two-sided welcome card (D-2, #961 / #972 / #1004): the flip
 * interaction, front frame (cover, badge, avatar, name, footer) and the
 * welcome back face. Each role supplies only its own front content.
 */
export function WelcomeFlipCard({
  variant,
  name,
  avatarSrc,
  jobTitle,
  company,
  children,
  defaultFlipped = false,
  playIntro = true,
  onEditProfile,
  className,
}: WelcomeFlipCardProps) {
  const config = VARIANT_CONFIG[variant];
  const maskAttr = config.maskPersonalData ? 'true' : undefined;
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

  // Intro: back face for ~0.5s, then flip to the front.
  useEffect(() => {
    if (!introPending) return;
    if (prefersReducedMotion) {
      // Hydrated before the media query resolved: go straight to the front.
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
      WELCOME_CARD_FLIP_DURATION_MS + 50
    );
    return () => window.clearTimeout(timer);
  }, [phase, isFlipped]);

  const motion = getWelcomeFlipCardMotionClasses({
    phase,
    isFlipped,
    introPending,
  });

  const primaryRoleLine = jobTitle || company || '';
  const secondaryRoleLine = jobTitle && company ? `at ${company}` : '';

  return (
    <div className={cn('mx-auto w-[336px] max-w-full p-2', className)}>
      <div className={cn('group relative isolate', motion.stage)}>
        <button
          type="button"
          data-testid={`${variant}-welcome-flip-card`}
          aria-pressed={isFlipped}
          aria-label={`顯示${config.roleLabel}小卡背面`}
          onClick={() => {
            setIntroPending(false);
            startFlip(!isFlipped);
          }}
          className={cn(
            // Ring hugs the card edge (no offset), so the dark back face never
            // shows a white gap between card and ring; forced-colors mode drops
            // box-shadow rings, so it gets a system-colour outline instead.
            FOCUS_RING_NO_OFFSET_CLASSES,
            'absolute inset-0 z-0 cursor-pointer rounded-3xl bg-transparent forced-colors:focus-visible:outline-2 forced-colors:focus-visible:outline-[Highlight] forced-colors:focus-visible:outline-solid'
          )}
        />
        <div
          ref={rotatorRef}
          data-testid={`${variant}-card-rotator`}
          onTransitionEnd={(event) => {
            if (event.target === event.currentTarget && phase === 'flipping') {
              setPhase('settle');
            }
          }}
          className={cn(
            'pointer-events-none relative z-10 w-full rounded-3xl text-left',
            motion.rotator
          )}
        >
          <div
            data-testid={`${variant}-card-front`}
            aria-hidden={isFlipped}
            className={cn(
              'border-background-white bg-background-white shadow-welcome-card pointer-events-none flex min-h-[490px] w-full flex-col items-center overflow-hidden rounded-3xl border text-center',
              motion.front
            )}
          >
            <div className="flex w-full flex-1 flex-col items-center pb-3">
              <div className="bg-welcome-card-cover after:border-background-white/69 after:shadow-welcome-card-cover-rings relative h-[104px] w-full shrink-0 after:pointer-events-none after:absolute after:top-[-110px] after:right-[-26px] after:size-[180px] after:rounded-full after:border after:content-['']">
                <Image
                  src={LogoImgUrl}
                  alt="X-Talent"
                  width={102}
                  height={20}
                  className="absolute top-[22px] left-5 z-[1] h-auto w-[102px]"
                />
                <span className="bg-background-white/79 text-welcome-card-ink text-10 absolute top-5 right-4 z-[1] inline-flex items-center rounded-[20px] px-2 py-1 leading-4 font-bold tracking-[0.1em] uppercase">
                  {config.badge}
                </span>
                {config.showFlipHint && (
                  <span
                    data-testid={`${variant}-card-flip-hint`}
                    aria-hidden="true"
                    className="bg-background-white text-welcome-card-ink shadow-welcome-card-portrait absolute right-4 bottom-[10px] z-[1] grid size-7 place-items-center rounded-full"
                  >
                    <RotateCcw className="size-4" strokeWidth={1.7} />
                  </span>
                )}
              </div>

              <div
                data-clarity-mask={maskAttr}
                className="border-background-white bg-background-white shadow-welcome-card-portrait relative -mt-10 size-[84px] shrink-0 overflow-hidden rounded-full border-4"
              >
                <Image
                  src={avatarSrc}
                  alt={`Avatar of ${name}`}
                  fill
                  sizes="84px"
                  className="object-cover"
                />
              </div>

              <div
                data-clarity-mask={maskAttr}
                className="flex w-full flex-col items-center"
              >
                <div className="mx-5 mt-4 flex max-w-[calc(100%-40px)] flex-col items-center gap-1">
                  <h2
                    // Plain concatenation: tailwind-merge would read the
                    // custom `text-22` size as a colour and drop the colour.
                    className={`text-text-primary text-22 max-w-full leading-[30px] font-bold max-[700px]:text-xl max-[700px]:leading-[30px] ${config.nameClassName}`}
                  >
                    {name}
                  </h2>

                  {primaryRoleLine && (
                    <p className="text-text-secondary mt-1 max-w-full text-sm leading-5 font-normal [overflow-wrap:anywhere]">
                      {primaryRoleLine}
                    </p>
                  )}
                  {secondaryRoleLine && (
                    <p className="text-text-tertiary max-w-full text-xs leading-4 font-normal [overflow-wrap:anywhere]">
                      {secondaryRoleLine}
                    </p>
                  )}
                </div>

                {children}
              </div>
            </div>

            <div className="border-welcome-card-divider mx-5 w-[calc(100%-40px)] shrink-0 border-t px-5 pt-[10px] pb-4">
              {onEditProfile ? (
                <button
                  type="button"
                  tabIndex={isFlipped ? -1 : 0}
                  disabled={isFlipped}
                  onClick={() => {
                    if (!isFlipped) onEditProfile();
                  }}
                  className={cn(
                    FOCUS_RING_NO_OFFSET_CLASSES,
                    'text-brand-700 hover:bg-welcome-card-tag-bg relative z-20 flex h-10 w-full cursor-pointer items-center justify-center rounded-lg text-sm leading-5 font-medium transition-colors max-[700px]:h-12',
                    !isFlipped && 'pointer-events-auto'
                  )}
                >
                  編輯資料
                </button>
              ) : (
                <span className="text-brand-700 flex h-10 items-center justify-center text-xs leading-4">
                  點卡片翻面
                </span>
              )}
            </div>
          </div>

          <div
            data-testid={`${variant}-card-back`}
            aria-hidden={!isFlipped}
            className={cn(
              'border-background-white text-text-white shadow-welcome-card bg-welcome-card-back pointer-events-none absolute inset-0 flex flex-col items-start overflow-hidden rounded-3xl border p-[30px] text-left',
              motion.back
            )}
          >
            <span
              aria-hidden="true"
              className="border-welcome-card-orbit/26 shadow-welcome-card-orbit pointer-events-none absolute top-20 right-[-200px] size-[340px] rounded-full border"
            />

            <Image
              src={LogoImgUrl}
              alt="X-Talent"
              width={124}
              height={25}
              className="relative h-auto w-[124px] brightness-0 invert"
            />

            {config.backCopy === 'welcome' ? (
              <div className="relative mt-[50px] flex flex-col gap-4">
                <p className="text-welcome-card-back-eyebrow text-xs leading-4 font-normal tracking-[1.3px]">
                  WELCOME TO X-TALENT
                </p>
                <p className="text-28 leading-10 font-bold tracking-[1px]">
                  很高興，
                  <br />
                  有你一起。
                </p>
                <p className="text-welcome-card-back-text text-sm leading-[22px] tracking-[0.7px]">
                  讓經驗成為連結，
                  <br />
                  陪伴下一段成長。
                </p>
              </div>
            ) : (
              <div className="relative flex w-full flex-1 flex-col justify-center">
                <p className="text-28 leading-10 font-bold tracking-[1px]">
                  歡迎成為
                  <br />
                  X-Talent 學員
                </p>
              </div>
            )}

            <div className="border-background-white/14 text-welcome-card-back-text relative mt-auto flex w-full items-center justify-between border-t pt-4 text-xs leading-4 font-normal">
              <span>{config.backFooter}</span>
              <RotateCcw className="size-4 shrink-0" aria-hidden="true" />
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
