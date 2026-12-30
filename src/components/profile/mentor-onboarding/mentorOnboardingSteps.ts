import {
  Briefcase,
  GraduationCap,
  Link2,
  MapPin,
  Stars,
  UserRound,
} from 'lucide-react';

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
  {
    id: 'identity',
    title: '歡迎註冊成為導師',
    label: '姓名與 LinkedIn',
    icon: UserRound,
    fields: ['name', 'links.linkedin'],
  },
  {
    id: 'basic',
    title: '基本資料',
    progressLabel: '頭像與個人簡介',
    icon: MapPin,
    // In the order they appear on the page: 下一步 focuses the first invalid one.
    fields: [
      'avatarFile',
      'agreed_guidelines',
      'location',
      'years_of_experience',
      'industry',
      'about',
    ],
  },
  {
    id: 'expertise',
    title: '服務與專長',
    progressLabel: '交流主題與技能',
    icon: Stars,
    fields: ['have_topic', 'have_skill'],
  },
  {
    id: 'work',
    title: JOB_EXPERIENCE_SECTION_TITLE,
    progressLabel: '職稱與公司',
    icon: Briefcase,
    fields: ['work_experiences'],
  },
  {
    id: 'education',
    title: EDUCATION_SECTION_TITLE,
    progressLabel: '學校與科系',
    icon: GraduationCap,
    fields: ['educations'],
  },
  {
    id: 'links',
    title: LINKS_SECTION_TITLE,
    progressLabel: '社群與網站',
    icon: Link2,
    fields: ['links'],
  },
] as const satisfies readonly StepDefinition<ProfileFormValues>[];

export type MentorOnboardingStepId =
  (typeof MENTOR_ONBOARDING_STEPS)[number]['id'];
