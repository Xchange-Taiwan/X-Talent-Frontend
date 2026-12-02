import { zodResolver } from '@hookform/resolvers/zod';
import type { Meta, StoryObj } from '@storybook/nextjs';
import React from 'react';
import { useForm } from 'react-hook-form';

import type { Category } from '@/components/ui/category-multi-select';
import { Form } from '@/components/ui/form';
import { totalWorkSpanOptions } from '@/constant/seniority';
import {
  createProfileFormSchema,
  defaultValues,
  type ProfileFormInput,
  type ProfileFormValues,
} from '@/schemas/profileSchema';

import { CHAPTER_SCROLL_MARGIN, EDIT_PROFILE_FORM_ID } from './editorLayout';
import { EducationSection } from './educationSection/educationSection';
import { JobExperienceSection } from './JobExperienceSection';
import { LinksSection } from './LinkSection';
import { MenteePreferenceSection } from './MenteePreferenceSection';
import {
  ProfileEditAboutSection,
  ProfileEditBasicInfo,
} from './ProfileEditBasicInfo';
import { ProfileEditLayout } from './ProfileEditLayout';

/**
 * Whole-page composition of the profile editor (`/profile/[id]/edit`) with
 * the same layout classes as `edit/container.tsx`, for comparing against
 * Design Hub `mentee-edit` (#1007): header, chapter nav, cover, avatar + name
 * row, fields, cards, and the bottom save bar that slides in once the header
 * scrolls away.
 */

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

function ProfileEditPage({
  initialValues,
  isSaving = false,
  avatarError,
}: {
  initialValues: ProfileFormInput;
  isSaving?: boolean;
  /** Shows an avatar field error (e.g. an upload failure, #981). */
  avatarError?: string;
}) {
  const form = useForm<ProfileFormInput, unknown, ProfileFormValues>({
    resolver: zodResolver(createProfileFormSchema(false)),
    defaultValues: initialValues,
  });
  React.useEffect(() => {
    if (avatarError) {
      form.setError('avatarFile', { type: 'manual', message: avatarError });
    }
  }, [avatarError, form]);
  const onBack = () => console.log('取消');

  return (
    <div className="bg-background-white">
      <ProfileEditLayout isMentor={false} isSaving={isSaving} onBack={onBack}>
        <Form {...form}>
          <form
            id={EDIT_PROFILE_FORM_ID}
            onSubmit={form.handleSubmit((data) => console.log('儲存', data))}
            className="space-y-8"
          >
            <ProfileEditBasicInfo
              form={form}
              isMentor={false}
              userName="陳小華"
              locationOptions={locations.map((l) => ({
                value: l.value,
                label: l.text,
              }))}
              industries={industries}
              onSelectPresetAvatar={(url) =>
                form.setValue('avatar', url, { shouldDirty: true })
              }
            />

            <ProfileEditAboutSection form={form} isMentor={false} />

            <div id="mentee-preferences" className={CHAPTER_SCROLL_MARGIN}>
              <MenteePreferenceSection
                form={form}
                wantPositionCategories={positionCategories}
                wantSkillCategories={skillCategories}
                wantTopicCategories={topicCategories}
                // Same as edit/container.tsx (dual-track v2 off): positions
                // get a red *, skills and topics can stay empty (#1009 Q12).
                required
                requirePreferences={false}
              />
            </div>

            <div id="work_experiences" className={CHAPTER_SCROLL_MARGIN}>
              <JobExperienceSection
                industries={industries}
                locations={locations}
                form={form}
                isMentor={false}
              />
            </div>

            <div id="educations" className={CHAPTER_SCROLL_MARGIN}>
              <EducationSection form={form} isMentor={false} />
            </div>

            <LinksSection
              id="links"
              form={form}
              className={CHAPTER_SCROLL_MARGIN}
            />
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
