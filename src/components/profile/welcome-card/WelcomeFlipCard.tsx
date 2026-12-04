'use client';

import { RotateCcw } from 'lucide-react';
import Image, { type StaticImageData } from 'next/image';
import React, { type ReactNode } from 'react';

import LogoImgUrl from '@/assets/logo.svg';
import {
  FOCUS_RING_NO_OFFSET_CLASSES,
  FOCUS_RING_STRONG_COLOR_CLASSES,
} from '@/lib/ui/focusRing';
import { cn } from '@/lib/utils';

import {
  useWelcomeFlipCardMotion,
  type WelcomeFlipCardPhase,
} from './useWelcomeFlipCardMotion';

export {
  WELCOME_CARD_FLIP_DURATION_MS,
  WELCOME_CARD_INTRO_DELAY_MS,
  type WelcomeFlipCardPhase,
} from './useWelcomeFlipCardMotion';

export type WelcomeFlipCardVariant = 'mentor' | 'mentee';

/** Colour classes of one role (Jack 12/03: mentor purple v76, mentee teal). */
export interface WelcomeCardTheme {
  faceShadow: string;
  portraitShadow: string;
  cover: string;
  badge: string;
  /** Cover flip hint. */
  ink: string;
  /** 編輯資料 text and hover fill. */
  edit: string;
  tag: string;
  back: string;
  orbit: string;
  backText: string;
  /**
   * Card keyboard focus ring colour: mentor purple (v76), mentee brand-700
   * (`--ds-focus`), both drawn as one no-offset ring.
   */
  cardFocusRing: string;
}

export const WELCOME_CARD_THEMES: Readonly<
  Record<WelcomeFlipCardVariant, WelcomeCardTheme>
> = {
  mentor: {
    faceShadow: 'shadow-welcome-card-mentor',
    portraitShadow: 'shadow-welcome-card-mentor-portrait',
    cover: 'bg-welcome-card-mentor-cover',
    badge: 'bg-background-white/92 text-welcome-card-mentor-ink',
    ink: 'text-welcome-card-mentor-ink',
    edit: 'text-welcome-card-mentor-ink hover:bg-welcome-card-mentor-tint',
    tag: 'bg-welcome-card-mentor-tint text-welcome-card-mentor-ink',
    back: 'bg-welcome-card-mentor-back',
    orbit:
      'border-welcome-card-mentor-orbit/32 shadow-welcome-card-mentor-orbit',
    backText: 'text-welcome-card-mentor-back-text',
    cardFocusRing: 'focus-visible:ring-welcome-card-mentor-ink',
  },
  mentee: {
    faceShadow: 'shadow-welcome-card',
    portraitShadow: 'shadow-welcome-card-portrait',
    cover: 'bg-welcome-card-cover',
    badge: 'bg-background-white/79 text-welcome-card-ink',
    ink: 'text-welcome-card-ink',
    edit: 'text-brand-700 hover:bg-welcome-card-tag-bg',
    tag: 'bg-welcome-card-tag-bg text-welcome-card-tag-text',
    back: 'bg-welcome-card-back',
    orbit: 'border-welcome-card-orbit/26 shadow-welcome-card-orbit',
    backText: 'text-welcome-card-back-text',
    cardFocusRing: FOCUS_RING_STRONG_COLOR_CLASSES,
  },
};

/** Everything else that differs between the mentor and the mentee card. */
const VARIANT_CONFIG: Readonly<
  Record<
    WelcomeFlipCardVariant,
    {
      roleLabel: string;
      badge: string;
      backFooter: string;
      /** Second line of the 「歡迎成為 / X-Talent …」 back headline. */
      backHeadline: string;
      /** Learners' names and avatars are masked from session replay. */
      maskPersonalData: boolean;
    }
  >
> = {
  mentor: {
    roleLabel: '導師',
    badge: 'MENTOR',
    backFooter: 'X-Talent Mentor',
    backHeadline: 'X-Talent 導師',
    maskPersonalData: false,
  },
  mentee: {
    roleLabel: '學員',
    badge: 'MENTEE',
    backFooter: 'X-Talent Mentee',
    backHeadline: 'X-Talent 學員',
    maskPersonalData: true,
  },
};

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
          ? cn('transition-transform duration-[550ms]', FLIP_EASING)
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
        : 'motion-safe:transition-transform motion-safe:duration-[550ms] motion-safe:ease-[cubic-bezier(0.2,0.72,0.16,1)]'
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
  const theme = WELCOME_CARD_THEMES[variant];
  const maskAttr = config.maskPersonalData ? 'true' : undefined;
  const {
    isFlipped,
    phase,
    introPending,
    rotatorRef,
    toggle,
    onRotatorTransitionEnd,
  } = useWelcomeFlipCardMotion({ defaultFlipped, playIntro });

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
          onClick={toggle}
          className={cn(
            // Ring hugs the card edge (no offset), so the dark back face never
            // shows a white gap between card and ring; forced-colors mode drops
            // box-shadow rings, so it gets a system-colour outline instead.
            FOCUS_RING_NO_OFFSET_CLASSES,
            theme.cardFocusRing,
            'absolute inset-0 z-0 cursor-pointer rounded-3xl bg-transparent forced-colors:focus-visible:outline-2 forced-colors:focus-visible:outline-[Highlight] forced-colors:focus-visible:outline-solid'
          )}
        />
        <div
          ref={rotatorRef}
          data-testid={`${variant}-card-rotator`}
          onTransitionEnd={onRotatorTransitionEnd}
          className={cn(
            'pointer-events-none relative z-10 w-full rounded-3xl text-left',
            motion.rotator
          )}
        >
          <div
            data-testid={`${variant}-card-front`}
            aria-hidden={isFlipped}
            className={cn(
              // Fixed 490px (Bonny Q3): the content is clipped above the
              // footer divider and long text ends in an ellipsis instead.
              'border-background-white bg-background-white pointer-events-none flex h-[490px] w-full flex-col items-center overflow-hidden rounded-3xl border text-center',
              theme.faceShadow,
              motion.front
            )}
          >
            <div
              data-testid={`${variant}-card-content`}
              className="flex min-h-0 w-full flex-1 flex-col items-center overflow-hidden pb-3"
            >
              <div
                data-testid={`${variant}-card-cover`}
                className={cn(
                  "after:border-background-white/69 after:shadow-welcome-card-cover-rings relative h-[104px] w-full shrink-0 after:pointer-events-none after:absolute after:top-[-110px] after:right-[-26px] after:size-[180px] after:rounded-full after:border after:content-['']",
                  theme.cover
                )}
              >
                <Image
                  src={LogoImgUrl}
                  alt="X-Talent"
                  width={102}
                  height={20}
                  className="absolute top-[22px] left-5 z-[1] h-auto w-[102px]"
                />
                <span
                  className={cn(
                    'text-10 absolute top-5 right-4 z-[1] inline-flex items-center rounded-[20px] px-2 py-1 leading-4 font-bold tracking-[0.1em] uppercase',
                    theme.badge
                  )}
                >
                  {config.badge}
                </span>
                <span
                  data-testid={`${variant}-card-flip-hint`}
                  aria-hidden="true"
                  className={cn(
                    'bg-background-white absolute right-4 bottom-[10px] z-[1] grid size-7 place-items-center rounded-full',
                    theme.ink,
                    theme.portraitShadow
                  )}
                >
                  <RotateCcw className="size-4" strokeWidth={1.7} />
                </span>
              </div>

              <div
                data-clarity-mask={maskAttr}
                className={cn(
                  'border-background-white bg-background-white relative -mt-10 size-[84px] shrink-0 overflow-hidden rounded-full border-4',
                  theme.portraitShadow
                )}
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
                className="flex w-full min-w-0 flex-col items-center"
              >
                <div className="mx-5 mt-4 flex max-w-[calc(100%-40px)] flex-col items-center gap-1">
                  <h2 className="text-text-primary text-22 max-w-full truncate leading-[30px] font-bold max-[700px]:text-xl max-[700px]:leading-[30px]">
                    {name}
                  </h2>

                  {primaryRoleLine && (
                    <p className="text-text-secondary mt-1 line-clamp-1 max-w-full text-sm leading-5 font-normal [overflow-wrap:anywhere]">
                      {primaryRoleLine}
                    </p>
                  )}
                  {secondaryRoleLine && (
                    <p className="text-text-tertiary line-clamp-1 max-w-full text-xs leading-4 font-normal [overflow-wrap:anywhere]">
                      {secondaryRoleLine}
                    </p>
                  )}
                </div>

                {children}
              </div>
            </div>

            {onEditProfile && (
              <div
                data-testid={`${variant}-card-footer`}
                className="border-welcome-card-divider mx-5 w-[calc(100%-40px)] shrink-0 border-t px-5 pt-[10px] pb-4"
              >
                <button
                  type="button"
                  tabIndex={isFlipped ? -1 : 0}
                  disabled={isFlipped}
                  onClick={() => {
                    if (!isFlipped) onEditProfile();
                  }}
                  className={cn(
                    FOCUS_RING_NO_OFFSET_CLASSES,
                    // --ds-focus (#1A7A7A) on both roles, as on v76 / v8.
                    FOCUS_RING_STRONG_COLOR_CLASSES,
                    // Bonny's v76 / v8 card action: 44px (48px at 700px and
                    // below), 16px radius, 14px Regular in the role colour.
                    'relative z-20 flex h-11 w-full cursor-pointer items-center justify-center rounded-2xl text-sm leading-5 font-normal transition-colors max-[700px]:h-12',
                    theme.edit,
                    !isFlipped && 'pointer-events-auto'
                  )}
                >
                  編輯資料
                </button>
              </div>
            )}
          </div>

          <div
            data-testid={`${variant}-card-back`}
            aria-hidden={!isFlipped}
            className={cn(
              'border-background-white text-text-white pointer-events-none absolute inset-0 flex flex-col items-start overflow-hidden rounded-3xl border p-[30px] text-left',
              theme.back,
              theme.faceShadow,
              motion.back
            )}
          >
            <span
              aria-hidden="true"
              data-testid={`${variant}-card-orbit`}
              className={cn(
                'pointer-events-none absolute top-20 right-[-200px] size-[340px] rounded-full border',
                theme.orbit
              )}
            />

            <Image
              src={LogoImgUrl}
              alt="X-Talent"
              width={124}
              height={25}
              className="relative h-auto w-[124px] brightness-0 invert"
            />

            {/* Both roles: one centred headline (mentee 11/30, mentor v76). */}
            <div className="relative flex w-full flex-1 flex-col justify-center">
              <p className="text-28 leading-10 font-bold tracking-[1px]">
                歡迎成為
                <br />
                {config.backHeadline}
              </p>
            </div>

            <div
              className={cn(
                'border-background-white/14 relative mt-auto flex w-full items-center justify-between border-t pt-4 text-xs leading-4 font-normal',
                theme.backText
              )}
            >
              <span>{config.backFooter}</span>
              <RotateCcw className="size-4 shrink-0" aria-hidden="true" />
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
