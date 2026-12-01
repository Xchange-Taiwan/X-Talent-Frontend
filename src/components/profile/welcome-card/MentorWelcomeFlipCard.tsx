'use client';

import { MapPin } from 'lucide-react';
import React from 'react';

import DefaultAvatarImgUrl from '@/assets/default-avatar.png';
import { TotalWorkSpanEnum } from '@/constant/seniority';
import type { UserType } from '@/hooks/user/user-data/useUserData';
import { resolveAvatarDisplayUrl } from '@/lib/avatar/avatarUrl';
import { splitExperienceDisplay } from '@/lib/mentor/mentorStats';
import { resolveLocationLabel } from '@/lib/profile/locations';

import { WelcomeFlipCard } from './WelcomeFlipCard';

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

/** D-2 mentor completion card (#961). */
export function MentorWelcomeFlipCard({
  userData,
  defaultFlipped,
  onEditProfile,
  className,
}: MentorWelcomeFlipCardProps) {
  const avatarSrc =
    resolveAvatarDisplayUrl(userData.avatar, false) || DefaultAvatarImgUrl;
  const roleLine =
    userData.job_title && userData.company
      ? `${userData.job_title}\nat ${userData.company}`
      : userData.job_title || userData.company || '';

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

  return (
    <WelcomeFlipCard
      variant="mentor"
      name={userData.name}
      avatarSrc={avatarSrc}
      roleLine={roleLine}
      defaultFlipped={defaultFlipped}
      onEditProfile={onEditProfile}
      className={className}
    >
      {userData.about?.trim() && (
        <p className="text-text-secondary mt-4 line-clamp-2 text-left text-xs leading-relaxed">
          {userData.about}
        </p>
      )}

      {servicesSummary && (
        <p className="text-brand-700 mt-4 text-xs font-semibold">
          {servicesSummary}
        </p>
      )}

      {skills.length > 0 && (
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

      {metaParts.length > 0 && (
        <div className="text-text-tertiary mt-4 inline-flex items-center justify-center gap-1.5 text-xs font-medium">
          <MapPin className="size-3.5 shrink-0" aria-hidden="true" />
          <span>{metaParts.join(' · ')}</span>
        </div>
      )}
    </WelcomeFlipCard>
  );
}
