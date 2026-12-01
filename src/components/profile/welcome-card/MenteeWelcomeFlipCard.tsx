'use client';

import React, { useId } from 'react';

import DefaultAvatarImgUrl from '@/assets/default-avatar.png';
import type { UserType } from '@/hooks/user/user-data/useUserData';
import { resolveAvatarDisplayUrl } from '@/lib/avatar/avatarUrl';
import {
  resolveMenteeCompleteRole,
  resolveMenteeInterestGroups,
} from '@/lib/profile/profileProjection';

import { WelcomeFlipCard } from './WelcomeFlipCard';

export interface MenteeWelcomeFlipCardProps {
  userData: UserType;
  defaultFlipped?: boolean;
  className?: string;
}

/**
 * Mentee completion card (#972): the D-2 flip card with the learner's role
 * and the interests picked during onboarding (positions, skills, topics).
 */
export function MenteeWelcomeFlipCard({
  userData,
  defaultFlipped,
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
      roleLine={role ? `${role.jobTitle}\nat ${role.company}` : ''}
      defaultFlipped={defaultFlipped}
      className={className}
    >
      {interestGroups.length > 0 && (
        <div className="mt-5 space-y-4">
          {interestGroups.map((group) => {
            const titleId = `${idBase}-${group.key}`;
            return (
              <div key={group.key} role="group" aria-labelledby={titleId}>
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
