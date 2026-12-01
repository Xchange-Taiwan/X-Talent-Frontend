import {
  EDUCATION_SECTION_TITLE,
  JOB_EXPERIENCE_SECTION_TITLE,
  LINKS_SECTION_TITLE,
} from '@/components/profile/edit/sectionTitles';
import type { StepDefinition } from '@/hooks/useStepForm';
import type { ProfileFormValues } from '@/schemas/profileSchema';

/**
 * First-time mentor creation (D-1, #992): the same profile form and save path
 * as before, split into six pages. `fields` are the form paths validated when
 * leaving each page; required rules themselves still live in
 * `createProfileFormSchema`.
 */
export const MENTOR_ONBOARDING_STEPS = [
  { id: 'identity', title: '身分資料', fields: ['name', 'links.linkedin'] },
  {
    id: 'basic',
    title: '基本資料',
    fields: [
      'avatarFile',
      'location',
      'years_of_experience',
      'industry',
      'about',
      'agreed_guidelines',
    ],
  },
  {
    id: 'expertise',
    title: '服務與專長',
    fields: ['have_topic', 'have_skill'],
  },
  {
    id: 'work',
    title: JOB_EXPERIENCE_SECTION_TITLE,
    fields: ['work_experiences'],
  },
  { id: 'education', title: EDUCATION_SECTION_TITLE, fields: ['educations'] },
  { id: 'links', title: LINKS_SECTION_TITLE, fields: ['links'] },
] as const satisfies readonly StepDefinition<ProfileFormValues>[];

export type MentorOnboardingStepId =
  (typeof MENTOR_ONBOARDING_STEPS)[number]['id'];

/** DOM id of the element that wraps a form path, used to scroll to errors. */
export function fieldToDomId(field: string): string {
  return field.replace(/\./g, '-');
}
