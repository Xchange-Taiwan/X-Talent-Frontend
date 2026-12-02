import { zodResolver } from '@hookform/resolvers/zod';
import type { Meta, StoryObj } from '@storybook/nextjs';
import React, { useState } from 'react';
import { useForm } from 'react-hook-form';

import type { Category } from '@/components/ui/category-multi-select';
import { Form } from '@/components/ui/form';
import { totalWorkSpanOptions } from '@/constant/seniority';
import { useScrolledPast } from '@/hooks/useScrolledPast';
import {
  createProfileFormSchema,
  defaultValues,
  type ProfileFormInput,
  type ProfileFormValues,
} from '@/schemas/profileSchema';

import { AvatarFieldError, AvatarSection } from './AvatarSection';
import {
  CHAPTER_SCROLL_MARGIN,
  PROFILE_EDIT_COUNTER_CLASSES,
  PROFILE_EDIT_COVER_CLASSES,
  PROFILE_EDIT_FIELD_TITLE_CLASSES,
  PROFILE_EDIT_IDENTITY_CLASSES,
  PROFILE_EDIT_NAME_INPUT_CLASSES,
  PROFILE_EDIT_NAME_TITLE_CLASSES,
  PROFILE_EDIT_SHELL_CLASSES,
} from './editorLayout';
import { EditPageHeader, EditSaveBar } from './EditPageHeader';
import { EducationSection } from './educationSection/educationSection';
import { FieldLengthCounter } from './FieldLengthCounter';
import { SelectField, TextareaField, TextField } from './Fields';
import { JobExperienceSection } from './JobExperienceSection';
import { LinksSection } from './LinkSection';
import { MenteePreferenceSection } from './MenteePreferenceSection';
import { ProfileEditChapterNav } from './ProfileEditChapterNav';
import { Section } from './Section';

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
  const [pageHeader, setPageHeader] = useState<HTMLElement | null>(null);
  const isSaveBarVisible = useScrolledPast(pageHeader);
  React.useEffect(() => {
    if (avatarError) {
      form.setError('avatarFile', { type: 'manual', message: avatarError });
    }
  }, [avatarError, form]);
  const onBack = () => console.log('取消');

  return (
    <div className="bg-background-white">
      <EditPageHeader
        ref={setPageHeader}
        isSaving={isSaving}
        onBack={onBack}
        isMentor={false}
      />
      <div
        data-testid="profile-edit-shell"
        className={PROFILE_EDIT_SHELL_CLASSES}
      >
        <ProfileEditChapterNav isMentor={false} className="mb-6 lg:mb-0" />
        <div className="min-w-0 flex-1">
          <Form {...form}>
            <form
              id="edit-profile-form"
              onSubmit={form.handleSubmit((data) => console.log('儲存', data))}
              className="space-y-8"
            >
              <div id="basic-info" className={CHAPTER_SCROLL_MARGIN}>
                <div
                  aria-hidden="true"
                  className={PROFILE_EDIT_COVER_CLASSES}
                />
                <div className={PROFILE_EDIT_IDENTITY_CLASSES}>
                  <div className="flex flex-col items-start">
                    <AvatarSection
                      id="avatarFile"
                      variant="compact"
                      control={form.control}
                      name="avatarFile"
                      isMentor={false}
                      userName="陳小華"
                      onSelectPresetAvatar={(url) =>
                        form.setValue('avatar', url, { shouldDirty: true })
                      }
                      inlineError={false}
                    />
                  </div>
                  <Section
                    id="name"
                    variant="inline"
                    title="姓名"
                    titleClassName={PROFILE_EDIT_NAME_TITLE_CLASSES}
                    required
                    requiredPosition="suffix"
                    headerAction={
                      <FieldLengthCounter
                        control={form.control}
                        name="name"
                        max={20}
                        className={PROFILE_EDIT_COUNTER_CLASSES}
                      />
                    }
                  >
                    <TextField
                      control={form.control}
                      name="name"
                      maxLength={20}
                      placeholder="請填入您的姓名"
                      className={PROFILE_EDIT_NAME_INPUT_CLASSES}
                    />
                  </Section>
                  <AvatarFieldError
                    control={form.control}
                    name="avatarFile"
                    className="col-span-full"
                  />
                </div>
                <div className="grid grid-cols-1 gap-6 sm:grid-cols-2 sm:gap-5 md:grid-cols-[1fr_1fr_1.2fr]">
                  <Section
                    id="location"
                    variant="inline"
                    title="地區"
                    titleClassName={PROFILE_EDIT_FIELD_TITLE_CLASSES}
                  >
                    <SelectField
                      form={form}
                      name="location"
                      placeholder="選擇地區"
                      options={locations.map((l) => ({
                        value: l.value,
                        label: l.text,
                      }))}
                    />
                  </Section>
                  <Section
                    id="years_of_experience"
                    variant="inline"
                    title="經驗"
                    titleClassName={PROFILE_EDIT_FIELD_TITLE_CLASSES}
                  >
                    <SelectField
                      form={form}
                      name="years_of_experience"
                      placeholder="選擇工作年資"
                      options={totalWorkSpanOptions}
                    />
                  </Section>
                  <Section
                    id="industry"
                    variant="inline"
                    className="sm:col-span-2 md:col-span-1"
                    title="產業"
                    titleClassName={PROFILE_EDIT_FIELD_TITLE_CLASSES}
                  >
                    <SelectField
                      form={form}
                      name="industry"
                      placeholder="選擇產業"
                      options={industries.map((i) => ({
                        value: i.subject_group,
                        label: i.subject,
                      }))}
                    />
                  </Section>
                </div>
              </div>

              <Section
                id="about"
                variant="option-a"
                className={CHAPTER_SCROLL_MARGIN}
                title="關於我"
                headerAction={
                  <FieldLengthCounter
                    control={form.control}
                    name="about"
                    className={PROFILE_EDIT_COUNTER_CLASSES}
                  />
                }
              >
                <TextareaField
                  control={form.control}
                  name="about"
                  rows={7}
                  className="min-h-40 rounded-lg px-3.5 py-3"
                  placeholder="介紹自己、目前的方向與希望交流的內容…"
                />
              </Section>

              <div id="mentee-preferences" className={CHAPTER_SCROLL_MARGIN}>
                <MenteePreferenceSection
                  form={form}
                  wantPositionCategories={positionCategories}
                  wantSkillCategories={skillCategories}
                  wantTopicCategories={topicCategories}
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
        </div>
      </div>
      <EditSaveBar
        visible={isSaveBarVisible}
        isSaving={isSaving}
        onBack={onBack}
        isMentor={false}
      />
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
