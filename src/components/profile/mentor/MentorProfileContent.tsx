'use client';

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

export interface MentorProfileContentProps {
  userData: UserType;
  industryHashtag?: string | null;
  personalLinks: ReadonlyArray<ResolvedDisplaySocialLink>;
}

/**
 * Mentor 簡介 content (#1006): 關於我, 服務與專長, 工作經驗, 教育經歷 and
 * 個人連結, with dividers only between rendered blocks.
 * Mirrors MenteeProfileContent.
 *
 * 給導生的話 (`personal_statement`) is intentionally not shown (#1009 Q8,
 * Evan 12/05): the saved text stays in the profile data, but the public page
 * neither renders it nor merges it into 關於我.
 */
export function MentorProfileContent({
  userData,
  industryHashtag,
  personalLinks,
}: MentorProfileContentProps) {
  const hasAboutSection = hasProfileAboutContent(
    userData.about,
    industryHashtag
  );
  const hasBadgeSection = Boolean(
    userData.have_topic?.length || userData.have_skill?.length
  );
  const hasWork = Boolean(userData.workExperiences?.length);
  const hasEducation = Boolean(userData.educations?.length);

  // Dividers only between consecutive rendered blocks (#1009 Q8).
  const nextSpacing = createProfileSectionDividers();
  const aboutClassName = hasAboutSection ? nextSpacing() : undefined;
  const badgeClassName = hasBadgeSection ? nextSpacing() : undefined;
  const workClassName = hasWork ? nextSpacing() : undefined;
  const educationClassName = hasEducation ? nextSpacing() : undefined;
  const linksClassName = nextSpacing();

  return (
    <div>
      {hasAboutSection && (
        <ProfileAboutSection
          about={userData.about}
          industryHashtag={industryHashtag}
          hashtagTestId="mentor-industry-hashtag"
          className={aboutClassName}
        />
      )}

      {hasBadgeSection && (
        <ProfileSection title="服務與專長" className={badgeClassName}>
          <div className="flex flex-col gap-6">
            <ProfileBadgeSection
              title="我能提供的服務"
              items={userData.have_topic}
              tone="brand"
              subheading
            />
            <ProfileBadgeSection
              title="專業能力"
              items={userData.have_skill}
              tone="subtle"
              subheading
            />
          </div>
        </ProfileSection>
      )}

      {hasWork && (
        <ProfileSection title="工作經驗" className={workClassName}>
          <WorkExperienceSection
            workExperiences={userData.workExperiences}
            industries={userData.industries}
          />
        </ProfileSection>
      )}

      {hasEducation && (
        <ProfileSection title="教育經歷" className={educationClassName}>
          <EducationSection educations={userData.educations} />
        </ProfileSection>
      )}

      <ProfileSection title="個人連結" className={linksClassName}>
        <PersonalLinksGrid
          links={personalLinks}
          isMentor={Boolean(userData.is_mentor)}
          location="profile_links_section"
        />
      </ProfileSection>
    </div>
  );
}
