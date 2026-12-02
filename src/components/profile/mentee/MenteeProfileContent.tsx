'use client';

import { UserRound } from 'lucide-react';

import {
  EducationSection,
  WorkExperienceSection,
} from '@/components/profile/experience-section/ExperienceSection';
import { PersonalLinksGrid } from '@/components/profile/social-links/PersonalLinksGrid';
import type { ResolvedDisplaySocialLink } from '@/components/profile/social-links/platformLabelMap';
import {
  hasProfileAboutContent,
  ProfileAboutSection,
} from '@/components/profile/view/ProfileAboutSection';
import { ProfileBadgeSection } from '@/components/profile/view/ProfileBadgeSection';
import { ProfileSection } from '@/components/profile/view/ProfileSection';
import { createProfileSectionDividers } from '@/components/profile/view/profileSectionStyles';
import type { UserType } from '@/hooks/user/user-data/useUserData';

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

  const hasAboutSection = hasProfileAboutContent(
    userData.about,
    industryHashtag
  );
  // Skills and topics are independent of positions until the backend stores
  // them per position (#964 / #1000), so they are shown as two flat lists.
  const hasPreferencesSection = Boolean(
    userData.want_skill?.length || userData.want_topic?.length
  );

  const hasWork = Boolean(userData.workExperiences?.length);
  const hasEducation = Boolean(userData.educations?.length);

  const nextSpacing = createProfileSectionDividers();

  return (
    <div>
      {hasAboutSection && (
        <ProfileAboutSection
          about={userData.about}
          industryHashtag={industryHashtag}
          hashtagTestId="mentee-industry-hashtag"
          className={nextSpacing()}
        />
      )}

      {hasPreferencesSection && (
        <ProfileSection title="交流偏好" className={nextSpacing()}>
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
        </ProfileSection>
      )}

      {hasWork && (
        <ProfileSection title="工作經驗" className={nextSpacing()}>
          <WorkExperienceSection
            workExperiences={userData.workExperiences ?? []}
            industries={userData.industries}
          />
        </ProfileSection>
      )}

      {hasEducation && (
        <ProfileSection title="教育經歷" className={nextSpacing()}>
          <EducationSection educations={userData.educations ?? []} />
        </ProfileSection>
      )}

      <ProfileSection title="個人連結" className={nextSpacing()}>
        <PersonalLinksGrid
          links={personalLinks}
          isMentor={false}
          location="profile_links_section"
        />
      </ProfileSection>
    </div>
  );
}
