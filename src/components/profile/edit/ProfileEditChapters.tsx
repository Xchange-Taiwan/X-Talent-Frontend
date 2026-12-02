'use client';

import type { ComponentProps, ComponentType } from 'react';
import type { UseFormReturn } from 'react-hook-form';

import type { Category } from '@/components/ui/category-multi-select';
import { isDualTrackV2Enabled } from '@/lib/featureFlags';
import type { ProfileFormValues } from '@/schemas/profileSchema';

import { CategoryMultiSelectField } from './CategoryMultiSelectField';
import { CHAPTER_SCROLL_MARGIN } from './editorLayout';
import type { EducationSection } from './educationSection/educationSection';
import type { JobExperienceSection } from './JobExperienceSection';
import type { LinksSection } from './LinkSection';
import { MenteePreferenceSection } from './MenteePreferenceSection';
import { PROFILE_EDIT_CHAPTER_IDS } from './ProfileEditChapterNav';
import { Section } from './Section';

/**
 * The chapters of the profile editor after 關於我 (#1007): 服務與專長
 * (mentors) or 交流偏好 (mentees), then the shared 工作經驗、教育經歷、
 * 個人連結. Used by `edit/container.tsx` and the `ProfileEditPage` story, so
 * the story cannot drift from the page. Each component returns a fragment so
 * every chapter stays a direct child of the form and keeps its `space-y-8`
 * rhythm.
 */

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

/**
 * id of the links Section inside the 個人連結 chapter. The chapter wrapper
 * owns `#links` (nav target, scroll-to-error target), so the section needs
 * an id of its own.
 */
export const PROFILE_EDIT_LINKS_SECTION_ID = 'links-section';

export interface ProfileEditExperienceChaptersProps {
  form: UseFormReturn<ProfileFormValues>;
  isMentor: boolean;
  industries: JobExperienceSectionProps['industries'];
  locations: JobExperienceSectionProps['locations'];
  sections: ProfileEditExperienceSections;
}

/**
 * 工作經驗、教育經歷、個人連結 chapters, shared by mentors and mentees.
 *
 * Each chapter target is a plain wrapper rendered right away: the sections
 * inside load lazily (`next/dynamic`, a skeleton first), and the chapter nav
 * looks its targets up once on mount, so a target inside a lazy section
 * would never be observed.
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

      <div
        id={PROFILE_EDIT_CHAPTER_IDS.links}
        className={CHAPTER_SCROLL_MARGIN}
      >
        <Links id={PROFILE_EDIT_LINKS_SECTION_ID} form={form} />
      </div>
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

/** Mentee chapters: 交流偏好, then the shared experience and link chapters. */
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

export interface ProfileEditMentorChaptersProps extends Omit<
  ProfileEditExperienceChaptersProps,
  'isMentor'
> {
  haveTopicCategories: Category[];
  haveSkillCategories: Category[];
}

/**
 * Mentor chapters: 服務與專長 (我能提供的服務 and 專業能力 under one
 * divider), then the shared experience and link chapters.
 */
export function ProfileEditMentorChapters({
  form,
  industries,
  locations,
  haveTopicCategories,
  haveSkillCategories,
  sections,
}: ProfileEditMentorChaptersProps) {
  return (
    <>
      <div
        id={PROFILE_EDIT_CHAPTER_IDS.mentorExpertise}
        className={`border-background-border space-y-8 border-t pt-8 ${CHAPTER_SCROLL_MARGIN}`}
      >
        <Section
          id="have_topic"
          variant="option-a"
          noBorderTop
          title="我能提供的服務"
          required
          subtitle="選擇最有把握協助的項目。建議選擇 2–4 項。"
        >
          <CategoryMultiSelectField
            form={form}
            name="have_topic"
            categories={haveTopicCategories}
            maxSelected={10}
            addLabel="新增服務"
            searchPlaceholder="搜尋服務"
          />
        </Section>

        <Section
          id="have_skill"
          variant="option-a"
          noBorderTop
          title="專業能力"
          required
          subtitle="加入學員可能搜尋的技能。建議選擇 3–8 項。"
        >
          <CategoryMultiSelectField
            form={form}
            name="have_skill"
            categories={haveSkillCategories}
            maxSelected={10}
            addLabel="新增技能"
            searchPlaceholder="搜尋專業能力"
          />
        </Section>
      </div>

      <ProfileEditExperienceChapters
        form={form}
        isMentor
        industries={industries}
        locations={locations}
        sections={sections}
      />
    </>
  );
}
