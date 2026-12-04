'use client';

import { MapPin } from 'lucide-react';
import React from 'react';

import DefaultAvatarImgUrl from '@/assets/default-avatar.png';
import { TotalWorkSpanEnum } from '@/constant/seniority';
import type { UserType } from '@/hooks/user/user-data/useUserData';
import { resolveAvatarDisplayUrl } from '@/lib/avatar/avatarUrl';
import { splitExperienceDisplay } from '@/lib/mentor/mentorStats';
import { resolveLocationLabel } from '@/lib/profile/locations';
import { cn } from '@/lib/utils';

import { WelcomeCardTagRow } from './WelcomeCardTagRow';
import { WELCOME_CARD_THEMES } from './welcomeCardTheme';
import { WelcomeFlipCard } from './WelcomeFlipCard';

/** Visible skills; the rest collapse into 「+N」 (Bonny Q3 / Q5). */
const MAX_VISIBLE_SKILLS = 3;

export interface MentorWelcomeFlipCardProps {
  userData: UserType;
  defaultFlipped?: boolean;
  /** Back face first, then flip to the front (D-2 intro). Default on. */
  playIntro?: boolean;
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

/** D-2 mentor completion card (#961, design parity #1004). */
export function MentorWelcomeFlipCard({
  userData,
  defaultFlipped,
  playIntro,
  onEditProfile,
  className,
}: MentorWelcomeFlipCardProps) {
  const avatarSrc =
    resolveAvatarDisplayUrl(userData.avatar, false) || DefaultAvatarImgUrl;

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
  const allSkills = (userData.have_skill ?? []).filter((s) =>
    s.subject?.trim()
  );
  const skills = allSkills.slice(0, MAX_VISIBLE_SKILLS).map((skill, idx) => ({
    key: `${skill.subject_group}-${idx}`,
    label: skill.subject,
  }));
  const hiddenSkillCount = allSkills.length - skills.length;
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
      jobTitle={userData.job_title?.trim()}
      company={userData.company?.trim()}
      defaultFlipped={defaultFlipped}
      playIntro={playIntro}
      onEditProfile={onEditProfile}
      className={className}
    >
      {userData.about?.trim() && (
        // Centred per Jack (12/01, reconfirmed 12/03); v76 shows it left-aligned.
        <p className="text-welcome-card-about mx-6 mt-4 line-clamp-2 max-w-[300px] text-center text-xs leading-5 whitespace-pre-line max-[700px]:mx-5">
          {userData.about}
        </p>
      )}

      {servicesSummary && (
        <p
          className={cn(
            'text-11 max-w-full truncate px-5 pt-3 leading-[1.6] font-normal',
            WELCOME_CARD_THEMES.mentor.ink
          )}
        >
          {servicesSummary}
        </p>
      )}

      <WelcomeCardTagRow
        variant="mentor"
        data-testid="mentor-card-skills"
        items={skills}
        hiddenCount={hiddenSkillCount}
        className="mx-4 mt-4 max-w-[calc(100%-32px)]"
      />

      {metaParts.length > 0 && (
        <div
          data-testid="mentor-card-meta"
          className="text-text-tertiary mx-3 mt-4 flex flex-wrap items-center justify-center gap-1.5 text-xs leading-4 font-normal"
        >
          <MapPin className="size-3.5 shrink-0" aria-hidden="true" />
          {metaParts.map((part, idx) => (
            <React.Fragment key={part}>
              {idx > 0 && <span aria-hidden="true">·</span>}
              <span>{part}</span>
            </React.Fragment>
          ))}
        </div>
      )}
    </WelcomeFlipCard>
  );
}
