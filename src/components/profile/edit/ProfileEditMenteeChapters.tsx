'use client';

import type { ComponentProps, ComponentType } from 'react';
import type { UseFormReturn } from 'react-hook-form';

import type { Category } from '@/components/ui/category-multi-select';
import { isDualTrackV2Enabled } from '@/lib/featureFlags';
import type { ProfileFormValues } from '@/schemas/profileSchema';

import { CHAPTER_SCROLL_MARGIN } from './editorLayout';
import type { EducationSection } from './educationSection/educationSection';
import type { JobExperienceSection } from './JobExperienceSection';
import type { LinksSection } from './LinkSection';
import { MenteePreferenceSection } from './MenteePreferenceSection';
import { PROFILE_EDIT_CHAPTER_IDS } from './ProfileEditChapterNav';

type JobExperienceSectionProps = ComponentProps<typeof JobExperienceSection>;

/**
 * The experience and link sections the chapters render. Injected so the
 * page can pass its lazily loaded versions (`PROFILE_EDIT_LAZY_SECTIONS`)
 * while the `ProfileEditPage` story passes the plain components.
 */
export interface ProfileEditExperienceSections {
  JobExperienceSection: ComponentType<JobExperienceSectionProps>;
  EducationSection: ComponentType<ComponentProps<typeof EducationSection>>;
  LinksSection: ComponentType<ComponentProps<typeof LinksSection>>;
}

export interface ProfileEditExperienceChaptersProps {
  form: UseFormReturn<ProfileFormValues>;
  isMentor: boolean;
  industries: JobExperienceSectionProps['industries'];
  locations: JobExperienceSectionProps['locations'];
  sections: ProfileEditExperienceSections;
}

/**
 * 工作經驗、教育經歷、個人連結 chapters of the profile editor (#1007),
 * shared by mentors and mentees. Returns a fragment so each chapter stays a
 * direct child of the form and keeps its `space-y-8` rhythm.
 */
export function ProfileEditExperienceChapters({
  form,
  isMentor,
  industries,
  locations,
  sections: {
    JobExperienceSection: Jobs,
    EducationSection: Educations,
    LinksSection: Links,
  },
}: ProfileEditExperienceChaptersProps) {
  return (
    <>
      <div
        id={PROFILE_EDIT_CHAPTER_IDS.workExperiences}
        className={CHAPTER_SCROLL_MARGIN}
      >
        <Jobs
          industries={industries}
          locations={locations}
          form={form}
          isMentor={isMentor}
        />
      </div>

      <div
        id={PROFILE_EDIT_CHAPTER_IDS.educations}
        className={CHAPTER_SCROLL_MARGIN}
      >
        <Educations form={form} isMentor={isMentor} />
      </div>

      <Links
        id={PROFILE_EDIT_CHAPTER_IDS.links}
        form={form}
        className={CHAPTER_SCROLL_MARGIN}
      />
    </>
  );
}

export interface ProfileEditMenteeChaptersProps extends Omit<
  ProfileEditExperienceChaptersProps,
  'isMentor'
> {
  wantPositionCategories: Category[];
  wantSkillCategories: Category[];
  wantTopicCategories: Category[];
}

/**
 * Mentee chapters of the profile editor after 關於我 (#1007): 交流偏好, then
 * the shared experience and link chapters. Used by `edit/container.tsx` and
 * the `ProfileEditPage` story, so the story cannot drift from the page.
 */
export function ProfileEditMenteeChapters({
  form,
  industries,
  locations,
  wantPositionCategories,
  wantSkillCategories,
  wantTopicCategories,
  sections,
}: ProfileEditMenteeChaptersProps) {
  return (
    <>
      <div
        id={PROFILE_EDIT_CHAPTER_IDS.menteePreferences}
        className={CHAPTER_SCROLL_MARGIN}
      >
        <MenteePreferenceSection
          form={form}
          wantPositionCategories={wantPositionCategories}
          wantSkillCategories={wantSkillCategories}
          wantTopicCategories={wantTopicCategories}
          // Positions get a red * until dual-track v2 makes them optional.
          required={!isDualTrackV2Enabled()}
          // Skills and topics can be left empty here (#1009 Q12).
          requirePreferences={false}
        />
      </div>

      <ProfileEditExperienceChapters
        form={form}
        isMentor={false}
        industries={industries}
        locations={locations}
        sections={sections}
      />
    </>
  );
}
