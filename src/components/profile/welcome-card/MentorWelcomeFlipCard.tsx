'use client';

import { MapPin, RotateCcw } from 'lucide-react';
import Image from 'next/image';
import React, { useId, useState } from 'react';

import DefaultAvatarImgUrl from '@/assets/default-avatar.png';
import LogoImgUrl from '@/assets/logo.svg';
import { TotalWorkSpanEnum } from '@/constant/seniority';
import type { UserType } from '@/hooks/user/user-data/useUserData';
import { resolveAvatarDisplayUrl } from '@/lib/avatar/avatarUrl';
import { splitExperienceDisplay } from '@/lib/mentor/mentorStats';
import { resolveLocationLabel } from '@/lib/profile/locations';
import { resolveMenteeLatestRole } from '@/lib/profile/profileProjection';
import { FOCUS_RING_NO_OFFSET_CLASSES } from '@/lib/ui/focusRing';
import { cn } from '@/lib/utils';

export interface MentorWelcomeFlipCardProps {
  userData: UserType;
  defaultFlipped?: boolean;
  onEditProfile?: () => void;
  className?: string;
}

const LEGACY_SPAN_MAP: Readonly<Record<string, string>> = {
  ...TotalWorkSpanEnum,
  ONE_TO_THREE_YEARS: TotalWorkSpanEnum.ONE_TO_THREE,
  THREE_TO_FIVE_YEARS: TotalWorkSpanEnum.THREE_TO_FIVE,
  FIVE_TO_TEN_YEARS: TotalWorkSpanEnum.FIVE_TO_TEN,
  OVER_TEN_YEARS: TotalWorkSpanEnum.OVER_TEN_YEAR,
};

/**
 * Interests a learner picked during onboarding (#836), shown on the mentee
 * completion card like the original completion card did (#972). Each group
 * shows its first few tags so the card stays a card; the rest are counted.
 */
const MENTEE_INTEREST_TAG_LIMIT = 3;
const MENTEE_INTEREST_GROUPS = [
  { key: 'want_position', title: '有興趣多了解的職位方向' },
  { key: 'want_skill', title: '想多了解、加強的技能' },
  { key: 'want_topic', title: '想多了解的主題' },
] as const;

function resolveMenteeInterestGroups(userData: UserType) {
  return MENTEE_INTEREST_GROUPS.map(({ key, title }) => {
    const items = (userData[key] ?? []).filter((item) => item.subject?.trim());
    return {
      key,
      title,
      shown: items.slice(0, MENTEE_INTEREST_TAG_LIMIT),
      hiddenCount: Math.max(0, items.length - MENTEE_INTEREST_TAG_LIMIT),
    };
  }).filter((group) => group.shown.length > 0);
}

export function MentorWelcomeFlipCard(props: MentorWelcomeFlipCardProps) {
  return <WelcomeFlipCard {...props} variant="mentor" />;
}

export function MenteeWelcomeFlipCard(
  props: Pick<MentorWelcomeFlipCardProps, 'userData' | 'defaultFlipped'>
) {
  return <WelcomeFlipCard {...props} variant="mentee" />;
}

function WelcomeFlipCard({
  variant,
  userData,
  defaultFlipped = false,
  onEditProfile,
  className,
}: MentorWelcomeFlipCardProps & { variant: 'mentor' | 'mentee' }) {
  const [isFlipped, setIsFlipped] = useState<boolean>(defaultFlipped);
  const interestIdBase = useId();

  const isMentee = variant === 'mentee';
  const roleLabel = isMentee ? '學員' : '導師';
  const menteeInterestGroups = isMentee
    ? resolveMenteeInterestGroups(userData)
    : [];
  const avatarSrc =
    resolveAvatarDisplayUrl(userData.avatar, isMentee) || DefaultAvatarImgUrl;
  const resolvedLocation =
    userData.location?.trim() ||
    resolveLocationLabel(
      userData.workExperiences?.find((e) => e.is_primary)?.job_location ||
        userData.workExperiences?.[0]?.job_location,
      'zh_TW'
    ) ||
    '';

  const servicesSummary = (userData.have_topic ?? [])
    .map((item) => item.subject)
    .filter(Boolean)
    .join(' · ');

  const skills = (userData.have_skill ?? []).slice(0, 6);
  const rawYears = userData.years_of_experience?.trim() ?? '';
  const localizedYears = Object.hasOwn(LEGACY_SPAN_MAP, rawYears)
    ? LEGACY_SPAN_MAP[rawYears]
    : rawYears;
  const expParts = splitExperienceDisplay(localizedYears);
  const formattedExp =
    expParts.primary && expParts.primary !== '—'
      ? `${expParts.primary}${expParts.unit ? ` ${expParts.unit}` : ''}經驗`
      : '';
  const metaParts = [resolvedLocation, formattedExp].filter(Boolean);

  const latestRole = isMentee
    ? resolveMenteeLatestRole({
        workExperiences: userData.workExperiences?.filter(
          ({ job, company }) => job.trim() && company.trim()
        ),
      })
    : null;
  const menteeRoleLine =
    latestRole?.jobTitle && latestRole.company
      ? `${latestRole.jobTitle}\nat ${latestRole.company}`
      : '';
  const mentorRoleLine =
    userData.job_title && userData.company
      ? `${userData.job_title}\nat ${userData.company}`
      : userData.job_title || userData.company || '';

  const roleLine = isMentee ? menteeRoleLine : mentorRoleLine;

  return (
    <div className={cn('mx-auto w-full max-w-[368px] p-2', className)}>
      <div className="group relative isolate [perspective:1200px]">
        <button
          type="button"
          data-testid={`${variant}-welcome-flip-card`}
          aria-pressed={isFlipped}
          aria-label={`顯示${roleLabel}小卡背面`}
          onClick={() => setIsFlipped((prev) => !prev)}
          className="text-text-primary absolute inset-0 z-0 cursor-pointer rounded-3xl bg-transparent focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-current forced-colors:focus-visible:outline-[Highlight]"
        />
        <div
          className={cn(
            'pointer-events-none relative z-10 min-h-[476px] w-full rounded-3xl text-left [transform-style:preserve-3d] motion-safe:transition-transform motion-safe:duration-500',
            isFlipped
              ? 'motion-safe:[transform:rotateY(180deg)]'
              : 'motion-safe:-rotate-1 motion-safe:group-focus-within:rotate-0 motion-safe:group-hover:rotate-0'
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
                  {isMentee ? 'MENTEE' : 'MENTOR'}
                </span>
              </div>

              <div
                data-clarity-mask={isMentee ? 'true' : undefined}
                className="border-background-white bg-background-white relative mx-auto -mt-11 size-[84px] overflow-hidden rounded-full border-4 shadow-sm"
              >
                <Image
                  src={avatarSrc}
                  alt={`Avatar of ${userData.name}`}
                  fill
                  sizes="84px"
                  className="object-cover"
                />
              </div>

              <div
                data-clarity-mask={isMentee ? 'true' : undefined}
                className="px-6 pt-3 pb-5 text-center"
              >
                <h2
                  className={cn(
                    'text-text-primary text-2xl font-bold',
                    isMentee ? '[overflow-wrap:anywhere]' : 'truncate'
                  )}
                >
                  {userData.name}
                </h2>

                {roleLine && (
                  <p className="text-text-secondary mt-1.5 text-xs leading-relaxed font-medium whitespace-pre-line">
                    {roleLine}
                  </p>
                )}

                {menteeInterestGroups.length > 0 && (
                  <div className="mt-5 space-y-4">
                    {menteeInterestGroups.map((group) => {
                      const titleId = `${interestIdBase}-${group.key}`;
                      return (
                        <div
                          key={group.key}
                          role="group"
                          aria-labelledby={titleId}
                        >
                          <p
                            id={titleId}
                            className="text-text-secondary text-xs font-semibold"
                          >
                            {group.title}
                          </p>
                          <div className="mt-2 flex flex-wrap justify-center gap-2">
                            {group.shown.map((item, index) => (
                              <span
                                key={`${item.subject_group}-${index}`}
                                className="bg-brand-50 text-brand-700 inline-flex max-w-full items-center rounded-full px-3 py-1 text-xs font-medium [overflow-wrap:anywhere]"
                              >
                                {item.subject}
                              </span>
                            ))}
                            {group.hiddenCount > 0 && (
                              <span className="border-background-border text-text-secondary inline-flex items-center rounded-full border px-3 py-1 text-xs font-medium">
                                <span aria-hidden="true">
                                  +{group.hiddenCount}
                                </span>
                                <span className="sr-only">
                                  還有 {group.hiddenCount} 項
                                </span>
                              </span>
                            )}
                          </div>
                        </div>
                      );
                    })}
                  </div>
                )}

                {!isMentee && userData.about?.trim() && (
                  <p className="text-text-secondary mt-4 line-clamp-2 text-left text-xs leading-relaxed">
                    {userData.about}
                  </p>
                )}

                {!isMentee && servicesSummary && (
                  <p className="text-brand-700 mt-4 text-xs font-semibold">
                    {servicesSummary}
                  </p>
                )}

                {!isMentee && skills.length > 0 && (
                  <div className="mt-3 flex flex-wrap justify-center gap-2">
                    {skills.map((skill, idx) => (
                      <span
                        key={`${skill.subject_group}-${idx}`}
                        className="bg-brand-50 text-brand-700 inline-flex items-center rounded-full px-3 py-1 text-xs font-medium"
                      >
                        {skill.subject}
                      </span>
                    ))}
                  </div>
                )}

                {!isMentee && metaParts.length > 0 && (
                  <div className="text-text-tertiary mt-4 inline-flex items-center justify-center gap-1.5 text-xs font-medium">
                    <MapPin className="size-3.5 shrink-0" aria-hidden="true" />
                    <span>{metaParts.join(' · ')}</span>
                  </div>
                )}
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
                X-Talent {isMentee ? 'Mentee' : 'Mentor'}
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
