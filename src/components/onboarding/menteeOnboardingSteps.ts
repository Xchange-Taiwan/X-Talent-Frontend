import { Briefcase, Compass, MessagesSquare, UserRound } from 'lucide-react';

import type { StepDefinition } from '@/hooks/useStepForm';
import type { ProfileFormValues } from '@/schemas/profileSchema';

/**
 * Registration onboarding for Mentees (#993): the same onboarding form and
 * save request as the single page, split into four pages. Required rules
 * still live in `onboardingFormSchema`; `fields` only decide which of them
 * are checked when leaving each page. `label`, `progressLabel` and `icon`
 * only feed the progress bar (Bonny 12/09 prototype, #1015).
 */
export const MENTEE_ONBOARDING_STEPS = [
  {
    id: 'profile',
    title: '個人資料',
    label: '個人資料',
    progressLabel: '頭像與姓名',
    icon: UserRound,
    fields: ['name', 'avatarFile'],
  },
  {
    id: 'career',
    title: '職涯背景',
    label: '職涯背景',
    progressLabel: '年資與產業',
    icon: Briefcase,
    fields: ['location', 'years_of_experience', 'industry'],
  },
  {
    id: 'positions',
    title: '探索職位',
    label: '探索職位',
    progressLabel: '目標職位',
    icon: Compass,
    fields: ['want_position'],
  },
  {
    id: 'preferences',
    title: '交流偏好',
    label: '交流偏好',
    progressLabel: '技能與主題',
    icon: MessagesSquare,
    fields: ['want_skill', 'want_topic'],
  },
] as const satisfies readonly StepDefinition<ProfileFormValues>[];

export type MenteeOnboardingStepId =
  (typeof MENTEE_ONBOARDING_STEPS)[number]['id'];
