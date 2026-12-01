'use client';

import { RotateCcw } from 'lucide-react';
import Image, { type StaticImageData } from 'next/image';
import React, { type ReactNode, useState } from 'react';

import LogoImgUrl from '@/assets/logo.svg';
import { FOCUS_RING_NO_OFFSET_CLASSES } from '@/lib/ui/focusRing';
import { cn } from '@/lib/utils';

export type WelcomeFlipCardVariant = 'mentor' | 'mentee';

/** Everything that differs between the D-2 mentor card and the mentee card. */
const VARIANT_CONFIG: Readonly<
  Record<
    WelcomeFlipCardVariant,
    {
      roleLabel: string;
      badge: string;
      backFooter: string;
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
    maskPersonalData: false,
    nameClassName: 'truncate',
  },
  mentee: {
    roleLabel: '學員',
    badge: 'MENTEE',
    backFooter: 'X-Talent Mentee',
    maskPersonalData: true,
    nameClassName: '[overflow-wrap:anywhere]',
  },
};

export interface WelcomeFlipCardProps {
  variant: WelcomeFlipCardVariant;
  name: string;
  avatarSrc: string | StaticImageData;
  /** "job\nat company" line under the name; omitted when empty. */
  roleLine?: string;
  /** Variant-specific front content rendered under the name and role. */
  children?: ReactNode;
  defaultFlipped?: boolean;
  onEditProfile?: () => void;
  className?: string;
}

/**
 * Shared two-sided welcome card (D-2, #961 / #972): the flip interaction,
 * front frame (logo, badge, avatar, name, footer) and the welcome back face.
 * Each role supplies only its own front content as children.
 */
export function WelcomeFlipCard({
  variant,
  name,
  avatarSrc,
  roleLine,
  children,
  defaultFlipped = false,
  onEditProfile,
  className,
}: WelcomeFlipCardProps) {
  const [isFlipped, setIsFlipped] = useState<boolean>(defaultFlipped);
  const config = VARIANT_CONFIG[variant];
  const maskAttr = config.maskPersonalData ? 'true' : undefined;

  return (
    <div className={cn('mx-auto w-full max-w-[368px] p-2', className)}>
      <div className="group relative isolate [perspective:1200px]">
        <button
          type="button"
          data-testid={`${variant}-welcome-flip-card`}
          aria-pressed={isFlipped}
          aria-label={`顯示${config.roleLabel}小卡背面`}
          onClick={() => setIsFlipped((prev) => !prev)}
          className={cn(
            // Ring hugs the card edge (no offset), so the dark back face never
            // shows a white gap between card and ring; forced-colors mode drops
            // box-shadow rings, so it gets a system-colour outline instead.
            FOCUS_RING_NO_OFFSET_CLASSES,
            'absolute inset-0 z-0 cursor-pointer rounded-3xl bg-transparent forced-colors:focus-visible:outline-2 forced-colors:focus-visible:outline-[Highlight] forced-colors:focus-visible:outline-solid'
          )}
        />
        <div
          className={cn(
            'pointer-events-none relative z-10 min-h-[476px] w-full rounded-3xl text-left [transform-style:preserve-3d] motion-safe:transition-transform motion-safe:duration-500',
            isFlipped
              ? 'motion-safe:[transform:rotateY(180deg)]'
              : // Straighten only while the keyboard ring shows (it is drawn
                // unrotated), so a mouse click doesn't drop the resting tilt.
                'motion-safe:-rotate-1 motion-safe:group-hover:rotate-0 motion-safe:group-has-[:focus-visible]:rotate-0'
          )}
        >
          <div
            data-testid={`${variant}-card-front`}
            aria-hidden={isFlipped}
            className={cn(
              'border-background-border bg-background-white pointer-events-none flex min-h-[476px] w-full flex-col justify-between overflow-hidden rounded-3xl border shadow-lg [backface-visibility:hidden]',
              isFlipped && 'motion-reduce:invisible'
            )}
          >
            <div>
              <div className="from-auth-gradient-1 via-auth-gradient-2/60 to-auth-gradient-3 relative flex h-28 items-start justify-between bg-gradient-to-br px-6 pt-5">
                <Image
                  src={LogoImgUrl}
                  alt="X-Talent"
                  width={92}
                  height={18}
                  className="h-[18px] w-auto"
                />
                <span className="bg-background-white/90 text-text-primary text-11 inline-flex items-center rounded-full px-3 py-1 font-bold tracking-wider uppercase shadow-xs">
                  {config.badge}
                </span>
              </div>

              <div
                data-clarity-mask={maskAttr}
                className="border-background-white bg-background-white relative mx-auto -mt-11 size-[84px] overflow-hidden rounded-full border-4 shadow-sm"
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
                className="px-6 pt-3 pb-5 text-center"
              >
                <h2
                  className={cn(
                    'text-text-primary text-2xl font-bold',
                    config.nameClassName
                  )}
                >
                  {name}
                </h2>

                {roleLine && (
                  <p className="text-text-secondary mt-1.5 text-xs leading-relaxed font-medium whitespace-pre-line">
                    {roleLine}
                  </p>
                )}

                {children}
              </div>
            </div>

            <div className="border-background-border border-t px-6 py-3.5 text-center">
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
                    'text-brand-700 hover:text-brand-500 relative z-20 inline-block cursor-pointer rounded-sm px-2 py-0.5 text-xs font-semibold transition-colors',
                    !isFlipped && 'pointer-events-auto'
                  )}
                >
                  編輯資料
                </button>
              ) : (
                <span className="text-brand-700 text-xs font-semibold">
                  點卡片翻面
                </span>
              )}
            </div>
          </div>

          <div
            data-testid={`${variant}-card-back`}
            aria-hidden={!isFlipped}
            className={cn(
              'from-brand-800 via-brand-900 to-brand-900 text-text-white pointer-events-none absolute inset-0 flex min-h-[476px] w-full flex-col justify-between overflow-hidden rounded-3xl bg-gradient-to-br p-7 shadow-lg [backface-visibility:hidden] motion-safe:[transform:rotateY(180deg)]',
              !isFlipped && 'motion-reduce:invisible'
            )}
          >
            <div
              aria-hidden="true"
              className="border-background-white/10 pointer-events-none absolute top-1/2 -right-24 size-[340px] -translate-y-1/2 rounded-full border-[22px]"
            />
            <div
              aria-hidden="true"
              className="border-background-white/5 pointer-events-none absolute top-1/2 -right-14 size-[236px] -translate-y-1/2 rounded-full border-[14px]"
            />

            <div className="relative z-10 flex items-center justify-between">
              <Image
                src={LogoImgUrl}
                alt="X-Talent"
                width={96}
                height={19}
                className="h-[19px] w-auto brightness-0 invert"
              />
            </div>

            <div className="relative z-10 my-6 space-y-3">
              <p className="text-brand-200/80 text-11 font-semibold tracking-widest uppercase">
                WELCOME TO X-TALENT
              </p>
              <p className="sm:text-28 text-2xl leading-snug font-bold">
                很高興，
                <br />
                有你一起。
              </p>
              <p className="text-text-white/80 pt-1 text-sm leading-relaxed">
                讓經驗成為連結，
                <br />
                陪伴下一段成長。
              </p>
            </div>

            <div className="border-background-white/15 relative z-10 flex items-center justify-between border-t pt-4">
              <span className="text-text-white/85 text-xs font-medium tracking-wide">
                {config.backFooter}
              </span>
              <RotateCcw
                className="text-text-white/75 size-4 shrink-0"
                aria-hidden="true"
              />
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
