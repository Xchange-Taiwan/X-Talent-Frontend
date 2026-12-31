import { zodResolver } from '@hookform/resolvers/zod';
import type { Meta, StoryObj } from '@storybook/nextjs';
import React from 'react';
import { useForm } from 'react-hook-form';

import type { Category } from '@/components/ui/category-multi-select';
import { Form } from '@/components/ui/form';
import { totalWorkSpanOptions } from '@/constant/seniority';
import { useFormErrorScroll } from '@/hooks/user/profile/useFormErrorScroll';
import { isDualTrackV2Enabled } from '@/lib/featureFlags';
import {
  createProfileFormSchema,
  defaultValues,
  type ProfileFormInput,
  type ProfileFormValues,
} from '@/schemas/profileSchema';

import { EDIT_PROFILE_FORM_ID } from './editorLayout';
import { EducationSection } from './educationSection/educationSection';
import { JobExperienceSection } from './JobExperienceSection';
import { LinksSection } from './LinkSection';
import {
  ProfileEditAboutSection,
  ProfileEditBasicInfo,
} from './ProfileEditBasicInfo';
import {
  type ProfileEditExperienceSections,
  ProfileEditMenteeChapters,
  ProfileEditMentorChapters,
} from './ProfileEditChapters';
import { ProfileEditLayout } from './ProfileEditLayout';

/**
 * Whole-page composition of the profile editor (`/profile/[id]/edit`) with
 * the same chapter components as `edit/container.tsx` (mentee and mentor), for comparing against
 * Design Hub `mentee-edit` (#1007): header, chapter nav, cover, avatar + name
 * row, fields, cards, and the bottom save bar that slides in once the header
 * scrolls away.
 */

/** The page loads these lazily; the story renders them directly. */
const sections: ProfileEditExperienceSections = {
  JobExperienceSection,
  EducationSection,
  LinksSection,
};

const industries = [
  { subject: '設計及創意相關業', subject_group: 'DESIGN' },
  { subject: '軟體及網路相關業', subject_group: 'SOFTWARE' },
];
const locations = [
  { value: 'TWN', text: '臺灣' },
  { value: 'JPN', text: '日本' },
];

const positionCategories: Category[] = [
  {
    key: 'design',
    label: '設計',
    options: [
      { value: 'uiux', label: '產品設計／UIUX' },
      { value: 'frontend', label: '前端工程' },
    ],
  },
];
const skillCategories: Category[] = [
  {
    key: 'design',
    label: '設計',
    options: [
      { value: 'ux_research', label: 'UX Research' },
      { value: 'design_system', label: '設計系統' },
    ],
  },
];
const topicCategories: Category[] = [
  {
    key: 'career',
    label: '職涯',
    options: [
      { value: 'portfolio', label: '作品集檢視' },
      { value: 'career_plan', label: '職涯規劃' },
    ],
  },
];

const filledValues: ProfileFormInput = {
  ...defaultValues,
  is_mentor: false,
  name: '陳小華',
  location: 'TWN',
  years_of_experience: totalWorkSpanOptions[1]?.value ?? '',
  industry: 'DESIGN',
  about:
    '我是一名正在累積產品設計經驗的設計師，喜歡透過研究理解使用者的需求。\n\n希望與不同領域的夥伴交流，精進作品集敘事、設計系統與跨部門合作的能力。',
  want_position: ['uiux', 'frontend'],
  want_skill: ['ux_research', 'design_system'],
  want_topic: ['portfolio', 'career_plan'],
  work_experiences: [
    {
      id: 1,
      job: 'Product Designer',
      company: 'Flow Studio',
      job_period_start: '2024',
      job_period_end: 'now',
      industry: 'DESIGN',
      job_location: 'TWN',
      description: '參與產品介面設計與使用者研究，和工程團隊一起改善使用流程。',
      is_primary: true,
    },
  ],
  educations: [
    {
      id: 1,
      subject: '視覺傳達設計學系',
      school: '國立雲林科技大學',
      education_period_start: '2020',
      education_period_end: '2024',
    },
  ],
};

const haveTopicCategories: Category[] = [
  {
    key: 'career',
    label: '職涯',
    options: [
      { value: 'portfolio', label: '作品集檢視' },
      { value: 'career_plan', label: '職涯規劃' },
      { value: 'interview', label: '模擬面談' },
    ],
  },
];
const haveSkillCategories: Category[] = [
  {
    key: 'design',
    label: '設計',
    options: [
      { value: 'ux_research', label: 'UX Research' },
      { value: 'design_system', label: '設計系統' },
      { value: 'figma', label: 'Figma' },
    ],
  },
];

const mentorFilledValues: ProfileFormInput = {
  ...filledValues,
  is_mentor: true,
  name: '林怡君',
  have_topic: ['portfolio', 'career_plan'],
  have_skill: ['ux_research', 'design_system', 'figma'],
};

function ProfileEditPage({
  initialValues,
  isMentor = false,
  isSaving = false,
  avatarError,
}: {
  initialValues: ProfileFormInput;
  /** Mentor editor: 服務與專長 instead of 交流偏好, like `edit/container.tsx`. */
  isMentor?: boolean;
  isSaving?: boolean;
  /** Shows an avatar field error (e.g. an upload failure, #981). */
  avatarError?: string;
}) {
  const form = useForm<ProfileFormInput, unknown, ProfileFormValues>({
    // Same schema as the page (useProfileEditorSession).
    resolver: zodResolver(
      createProfileFormSchema(isMentor, false, {
        requireMenteePosition: !isDualTrackV2Enabled(),
      })
    ),
    defaultValues: initialValues,
  });
  React.useEffect(() => {
    if (avatarError) {
      form.setError('avatarFile', { type: 'manual', message: avatarError });
    }
  }, [avatarError, form]);
  const onBack = () => console.log('取消');
  // Same invalid-submit handling as the page (useProfileEditorSession):
  // scroll to the first invalid field; react-hook-form focuses it.
  const { formRef, onError } = useFormErrorScroll<ProfileFormValues>();

  return (
    <div className="bg-background-white">
      <ProfileEditLayout
        isMentor={isMentor}
        isSaving={isSaving}
        onBack={onBack}
      >
        <Form {...form}>
          <form
            id={EDIT_PROFILE_FORM_ID}
            ref={formRef}
            onSubmit={form.handleSubmit(
              (data) => console.log('儲存', data),
              onError
            )}
            className="space-y-8"
          >
            <ProfileEditBasicInfo
              form={form}
              isMentor={isMentor}
              userName={initialValues.name}
              locationOptions={locations.map((l) => ({
                value: l.value,
                label: l.text,
              }))}
              industries={industries}
              onSelectPresetAvatar={(url) =>
                form.setValue('avatar', url, { shouldDirty: true })
              }
            />

            <ProfileEditAboutSection form={form} isMentor={isMentor} />

            {isMentor ? (
              <ProfileEditMentorChapters
                form={form}
                industries={industries}
                locations={locations}
                haveTopicCategories={haveTopicCategories}
                haveSkillCategories={haveSkillCategories}
                sections={sections}
              />
            ) : (
              <ProfileEditMenteeChapters
                form={form}
                industries={industries}
                locations={locations}
                wantPositionCategories={positionCategories}
                wantSkillCategories={skillCategories}
                wantTopicCategories={topicCategories}
                sections={sections}
              />
            )}
          </form>
        </Form>
      </ProfileEditLayout>
    </div>
  );
}

const meta: Meta<typeof ProfileEditPage> = {
  title: '業務模組元件/個人檔案(Profile)/Edit/ProfileEditPage',
  component: ProfileEditPage,
  parameters: {
    layout: 'fullscreen',
    nextAuth: { user: { avatar: '' } },
  },
};

export default meta;
type Story = StoryObj<typeof ProfileEditPage>;

/** Scroll down: the bottom save bar slides in once the header is gone. */
export const MenteeFilled: Story = {
  name: '學員編輯頁（已填寫，捲動顯示底部儲存列）',
  args: { initialValues: filledValues },
};

export const MenteeEmpty: Story = {
  name: '學員編輯頁（空資料）',
  args: {
    initialValues: {
      ...defaultValues,
      is_mentor: false,
      name: '陳小華',
    },
  },
};

/** Mentor editor: 服務與專長 chapter, mentor-only required markers. */
export const MentorFilled: Story = {
  name: '導師編輯頁（已填寫）',
  args: { initialValues: mentorFilledValues, isMentor: true },
};

/**
 * Scroll down and press 儲存變更 in the bottom bar: like the page, the
 * editor scrolls back to the first invalid field (姓名) and focuses it.
 */
export const MenteeInvalidSubmit: Story = {
  name: '學員編輯頁（必填未填，儲存捲到第一個錯誤欄位）',
  args: { initialValues: { ...filledValues, name: '' } },
};

/** Press 儲存變更: 地區 and 工作年資 show their messages (#828). */
export const MenteeMissingRegionAndExperience: Story = {
  name: '學員編輯頁（地區與工作年資未填）',
  args: {
    initialValues: { ...filledValues, location: '', years_of_experience: '' },
  },
};

export const Saving: Story = {
  name: '儲存中',
  args: { initialValues: filledValues, isSaving: true },
};

/** 390px: an avatar error sits on its own row under the avatar + name. */
export const MenteeAvatarError390: Story = {
  name: '學員編輯頁 390（頭像錯誤另起一列）',
  args: {
    initialValues: filledValues,
    avatarError: '頭像上傳失敗，請重新選擇。',
  },
  parameters: { viewport: { defaultViewport: 'mobile1' } },
};
