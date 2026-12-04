'use client';

import React, { useId } from 'react';

import DefaultAvatarImgUrl from '@/assets/default-avatar.png';
import type { UserType } from '@/hooks/user/user-data/useUserData';
import { resolveAvatarDisplayUrl } from '@/lib/avatar/avatarUrl';
import {
  resolveMenteeCompleteRole,
  resolveMenteeInterestGroups,
} from '@/lib/profile/profileProjection';

import { WelcomeCardTagRow } from './WelcomeCardTagRow';
import { WelcomeFlipCard } from './WelcomeFlipCard';

export interface MenteeWelcomeFlipCardProps {
  userData: UserType;
  defaultFlipped?: boolean;
  /** Back face first, then flip to the front (D-2 intro). Default on. */
  playIntro?: boolean;
  /** Footer 「編輯資料」 (Jack 12/03), same as the mentor card. */
  onEditProfile?: () => void;
  className?: string;
}

/**
 * Mentee completion card (#972, design parity #1004): the D-2 flip card with
 * the learner's role and the interests picked during onboarding (positions,
 * skills, topics; up to 3 each on one row, the rest as "+N"). Jack 12/03
 * keeps these three groups instead of Bonny's v8 services line + skills.
 */
export function MenteeWelcomeFlipCard({
  userData,
  defaultFlipped,
  playIntro,
  onEditProfile,
  className,
}: MenteeWelcomeFlipCardProps) {
  const idBase = useId();
  const avatarSrc =
    resolveAvatarDisplayUrl(userData.avatar, true) || DefaultAvatarImgUrl;
  const role = resolveMenteeCompleteRole(userData);
  const interestGroups = resolveMenteeInterestGroups(userData);

  return (
    <WelcomeFlipCard
      variant="mentee"
      name={userData.name}
      avatarSrc={avatarSrc}
      jobTitle={role?.jobTitle}
      company={role?.company}
      defaultFlipped={defaultFlipped}
      playIntro={playIntro}
      onEditProfile={onEditProfile}
      className={className}
    >
      {interestGroups.length > 0 && (
        // 6px under the role, 6px between groups and 2px under each heading
        // so all three groups of 28px tags fit the fixed 490px card next to
        // a two-line role, 8px clear of the footer divider at 390px (Q3).
        <div
          data-testid="mentee-card-interests"
          className="mt-1.5 w-full space-y-1.5 px-4"
        >
          {interestGroups.map((group) => {
            const titleId = `${idBase}-${group.key}`;
            return (
              <div key={group.key} role="group" aria-labelledby={titleId}>
                {/* Bonny Q4: 12px / 18px, 600, #474D57. */}
                <p
                  id={titleId}
                  className="text-text-secondary truncate text-xs leading-[18px] font-semibold"
                >
                  {group.title}
                </p>
                <WelcomeCardTagRow
                  variant="mentee"
                  data-testid="mentee-card-tags"
                  className="mt-0.5"
                  items={group.shown.map((item, index) => ({
                    key: `${item.subject_group}-${index}`,
                    label: item.subject,
                  }))}
                  hiddenCount={group.hiddenCount}
                />
              </div>
            );
          })}
        </div>
      )}
    </WelcomeFlipCard>
  );
}
