import type { StepDefinition } from '@/hooks/useStepForm';
import type { ProfileFormValues } from '@/schemas/profileSchema';

/**
 * Registration onboarding for Mentees (#993): the same onboarding form and
 * save request as the single page, split into four pages. Required rules
 * still live in `onboardingFormSchema`; `fields` only decide which of them
 * are checked when leaving each page.
 */
export const MENTEE_ONBOARDING_STEPS = [
  { id: 'profile', title: '個人資料', fields: ['name', 'avatarFile'] },
  {
    id: 'career',
    title: '職涯背景',
    fields: ['location', 'years_of_experience', 'industry'],
  },
  { id: 'positions', title: '探索職位', fields: ['want_position'] },
  {
    id: 'preferences',
    title: '交流偏好',
    fields: ['want_skill', 'want_topic'],
  },
] as const satisfies readonly StepDefinition<ProfileFormValues>[];

export type MenteeOnboardingStepId =
  (typeof MENTEE_ONBOARDING_STEPS)[number]['id'];
