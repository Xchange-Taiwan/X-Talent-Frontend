'use client';

import { UserRound } from 'lucide-react';

import {
  EducationSection,
  WorkExperienceSection,
} from '@/components/profile/experience-section/ExperienceSection';
import { PersonalLinksGrid } from '@/components/profile/social-links/PersonalLinksGrid';
import type { ResolvedDisplaySocialLink } from '@/components/profile/social-links/platformLabelMap';
import { ProfileAboutText } from '@/components/profile/view/ProfileAboutText';
import { ProfileBadgeSection } from '@/components/profile/view/ProfileBadgeSection';
import {
  PROFILE_SECTION_DIVIDER_CLASS_NAME,
  PROFILE_SECTION_HEADING_CLASS_NAME,
} from '@/components/profile/view/profileSectionStyles';
import type { UserType } from '@/hooks/user/user-data/useUserData';
import { cn } from '@/lib/utils';

export interface MenteeProfileContentProps {
  userData: UserType;
  isEmpty: boolean;
  industryHashtag: string | null;
  personalLinks: ReadonlyArray<ResolvedDisplaySocialLink>;
}

export function MenteeProfileContent({
  userData,
  isEmpty,
  industryHashtag,
  personalLinks,
}: MenteeProfileContentProps) {
  if (isEmpty) {
    return (
      <div
        data-testid="mentee-profile-empty-state"
        className="bg-background-hover flex flex-col items-center justify-center gap-4 rounded-2xl px-6 py-8 text-center"
      >
        <span className="bg-background-white text-text-secondary grid size-10 place-items-center rounded-full">
          <UserRound className="size-5" aria-hidden="true" />
        </span>
        <h3 className="text-text-secondary text-sm leading-[22px] font-medium">
          尚未填寫個人資料
        </h3>
      </div>
    );
  }

  const hasAboutSection = Boolean(userData.about?.trim() || industryHashtag);
  // Skills and topics are independent of positions until the backend stores
  // them per position (#964 / #1000), so they are shown as two flat lists.
  const hasPreferencesSection = Boolean(
    userData.want_skill?.length || userData.want_topic?.length
  );

  const hasWork = Boolean(userData.workExperiences?.length);
  const hasEducation = Boolean(userData.educations?.length);

  let renderedBefore = false;
  const nextSpacing = () => {
    const cls = renderedBefore ? PROFILE_SECTION_DIVIDER_CLASS_NAME : undefined;
    renderedBefore = true;
    return cls;
  };

  return (
    <div>
      {hasAboutSection && (
        <section className={nextSpacing()}>
          <h2 className={PROFILE_SECTION_HEADING_CLASS_NAME}>關於我</h2>
          {industryHashtag && (
            <p
              data-testid="mentee-industry-hashtag"
              className={cn(
                'text-brand-700 text-sm font-medium break-words',
                userData.about?.trim() && 'mb-3'
              )}
            >
              {industryHashtag}
            </p>
          )}
          <ProfileAboutText text={userData.about} />
        </section>
      )}

      {hasPreferencesSection && (
        <section className={nextSpacing()}>
          <h2 className={PROFILE_SECTION_HEADING_CLASS_NAME}>交流偏好</h2>

          <div className="flex flex-col gap-6">
            <ProfileBadgeSection
              title="想加強的技能"
              items={userData.want_skill}
              tone="brand"
              subheading
            />
            <ProfileBadgeSection
              title="想了解的主題"
              items={userData.want_topic}
              tone="subtle"
              subheading
            />
          </div>
        </section>
      )}

      {hasWork && (
        <section className={nextSpacing()}>
          <h2 className={PROFILE_SECTION_HEADING_CLASS_NAME}>工作經驗</h2>
          <WorkExperienceSection
            workExperiences={userData.workExperiences ?? []}
            industries={userData.industries}
          />
        </section>
      )}

      {hasEducation && (
        <section className={nextSpacing()}>
          <h2 className={PROFILE_SECTION_HEADING_CLASS_NAME}>教育經歷</h2>
          <EducationSection educations={userData.educations ?? []} />
        </section>
      )}

      <section className={nextSpacing()}>
        <h2 className={PROFILE_SECTION_HEADING_CLASS_NAME}>個人連結</h2>
        <PersonalLinksGrid
          links={personalLinks}
          isMentor={false}
          location="profile_links_section"
        />
      </section>
    </div>
  );
}
