'use client';

import { MapPin } from 'lucide-react';
import React from 'react';

import DefaultAvatarImgUrl from '@/assets/default-avatar.png';
import type { UserType } from '@/hooks/user/user-data/useUserData';
import { resolveAvatarDisplayUrl } from '@/lib/avatar/avatarUrl';
import {
  resolveMenteeCardAbout,
  resolveMenteeCardMeta,
  resolveMenteeCardSkills,
  resolveMenteeCompleteRole,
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
 * Mentee completion card (#972, design parity #1004, content #998): the D-2
 * flip card. The front is a summary only (Evan 12/12, Bonny 12/06): avatar and
 * name, 「職稱 at 公司」, a two-line intro, one row of skills the learner wants
 * to strengthen ending in 「+N」, and 地區・年資 above the footer. Empty fields
 * collapse without a fill-in hint; positions and topics live on the profile.
 */
export function MenteeWelcomeFlipCard({
  userData,
  defaultFlipped,
  playIntro,
  onEditProfile,
  className,
}: MenteeWelcomeFlipCardProps) {
  const avatarSrc =
    resolveAvatarDisplayUrl(userData.avatar, true) || DefaultAvatarImgUrl;
  const role = resolveMenteeCompleteRole(userData);
  const about = resolveMenteeCardAbout(userData);
  const skills = resolveMenteeCardSkills(userData);
  const { location, years } = resolveMenteeCardMeta(userData);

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
      bottomContent={
        (location || years) && (
          // -mb-0.5: 10px above the footer divider (the content area keeps a
          // 12px bottom padding for the mentor card).
          <div
            data-testid="mentee-card-meta"
            className="text-text-tertiary -mb-0.5 flex max-w-full min-w-0 items-center justify-center gap-1.5 px-5 text-xs leading-4 font-normal"
          >
            {location && (
              <>
                <MapPin className="size-3.5 shrink-0" aria-hidden="true" />
                <span className="min-w-0 truncate">{location}</span>
              </>
            )}
            {location && years && <span aria-hidden="true">·</span>}
            {years && <span className="shrink-0">{years}</span>}
          </div>
        )
      }
    >
      {(about || skills.length > 0) && (
        // 12px under the role, 8px between intro and skills (12/06 prototype).
        <div
          data-testid="mentee-card-summary"
          className="mt-3 flex w-full flex-col items-center gap-2 px-[22px]"
        >
          {about && (
            <p
              data-testid="mentee-card-about"
              className="text-welcome-card-about line-clamp-2 w-full text-center text-xs leading-5 break-words"
            >
              {about}
            </p>
          )}
          {skills.length > 0 && (
            <div role="group" aria-label="想加強的技能" className="w-full">
              <WelcomeCardTagRow
                variant="mentee"
                size="comfortable"
                data-testid="mentee-card-skills"
                items={skills.map((skill, index) => ({
                  key: `${skill.subject_group}-${index}`,
                  label: skill.subject,
                }))}
                hiddenCount={0}
              />
            </div>
          )}
        </div>
      )}
    </WelcomeFlipCard>
  );
}
