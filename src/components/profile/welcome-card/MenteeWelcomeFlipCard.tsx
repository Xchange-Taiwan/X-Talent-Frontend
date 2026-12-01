'use client';

import React, { useId } from 'react';

import DefaultAvatarImgUrl from '@/assets/default-avatar.png';
import type { UserType } from '@/hooks/user/user-data/useUserData';
import { resolveAvatarDisplayUrl } from '@/lib/avatar/avatarUrl';
import {
  resolveMenteeCompleteRole,
  resolveMenteeInterestGroups,
} from '@/lib/profile/profileProjection';

import { WELCOME_CARD_TAG_CLASSES, WelcomeFlipCard } from './WelcomeFlipCard';

export interface MenteeWelcomeFlipCardProps {
  userData: UserType;
  defaultFlipped?: boolean;
  /** Back face first, then flip to the front (D-2 intro). Default on. */
  playIntro?: boolean;
  className?: string;
}

/**
 * Mentee completion card (#972, design parity #1004): the D-2 flip card with
 * the learner's role and the interests picked during onboarding (positions,
 * skills, topics; up to 3 each, the rest as "+N").
 */
export function MenteeWelcomeFlipCard({
  userData,
  defaultFlipped,
  playIntro,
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
      className={className}
    >
      {interestGroups.length > 0 && (
        <div
          data-testid="mentee-card-interests"
          className="mt-4 w-full space-y-4 px-4"
        >
          {interestGroups.map((group) => {
            const titleId = `${idBase}-${group.key}`;
            return (
              <div key={group.key} role="group" aria-labelledby={titleId}>
                {/* Heading style kept as-is: no design yet (pending Bonny). */}
                <p
                  id={titleId}
                  className="text-text-secondary text-xs font-semibold"
                >
                  {group.title}
                </p>
                <div className="mt-2 flex flex-wrap justify-center gap-1.5">
                  {group.shown.map((item, index) => (
                    <span
                      key={`${item.subject_group}-${index}`}
                      className={WELCOME_CARD_TAG_CLASSES}
                    >
                      {item.subject}
                    </span>
                  ))}
                  {group.hiddenCount > 0 && (
                    <span className="border-background-border text-text-secondary inline-flex items-center rounded-[20px] border px-[9px] py-1 text-xs leading-4">
                      <span aria-hidden="true">+{group.hiddenCount}</span>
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
    </WelcomeFlipCard>
  );
}
