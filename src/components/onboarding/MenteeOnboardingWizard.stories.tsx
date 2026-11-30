import { zodResolver } from '@hookform/resolvers/zod';
import type { Meta, StoryObj } from '@storybook/nextjs';
import { useState } from 'react';
import { useForm } from 'react-hook-form';

import type { MenteeDirectionMap } from '@/lib/profile/menteeDirectionPreference';
import {
  onboardingDefaultValues,
  onboardingFormSchema,
  type ProfileFormValues,
} from '@/schemas/profileSchema';
import type { Category } from '@/types/category';

import { MenteeOnboardingWizard } from './MenteeOnboardingWizard';

const meta: Meta<typeof MenteeOnboardingWizard> = {
  title: '業務模組元件/新手引導(Onboarding)/MenteeOnboardingWizard',
  component: MenteeOnboardingWizard,
  tags: ['autodocs'],
  parameters: { layout: 'fullscreen' },
};

export default meta;
type Story = StoryObj<typeof MenteeOnboardingWizard>;

const positions: Category[] = [
  {
    key: 'software',
    label: '軟體與資料',
    options: [
      { value: 'frontend_engineer', label: '前端工程師' },
      { value: 'backend_engineer', label: '後端工程師' },
      { value: 'data_analyst', label: '資料分析師' },
    ],
  },
  {
    key: 'product',
    label: '產品、設計與商業',
    options: [
      { value: 'uiux_designer', label: 'UI/UX 設計師' },
      { value: 'product_manager', label: '產品經理' },
    ],
  },
];
const skills: Category[] = [
  {
    key: 'frontend',
    label: '前端',
    options: [
      { value: 'react', label: 'React' },
      { value: 'typescript', label: 'TypeScript' },
      { value: 'nextjs', label: 'Next.js' },
    ],
  },
];
const topics: Category[] = [
  {
    key: 'career',
    label: '職涯',
    options: [
      { value: 'resume_review', label: '履歷健檢' },
      { value: 'mock_interview', label: '模擬面試' },
      { value: 'career_planning', label: '職涯規劃' },
    ],
  },
];

function WizardStory({
  initialStepIndex = 0,
  values,
  directionMap: initialDirectionMap = {},
  isSubmitting = false,
}: {
  initialStepIndex?: number;
  values?: Partial<ProfileFormValues>;
  directionMap?: MenteeDirectionMap;
  isSubmitting?: boolean;
}) {
  const form = useForm<ProfileFormValues>({
    resolver: zodResolver(onboardingFormSchema),
    defaultValues: { ...onboardingDefaultValues, ...values },
  });
  const [directionMap, setDirectionMap] =
    useState<MenteeDirectionMap>(initialDirectionMap);
  return (
    <div className="bg-background-bottom min-h-screen">
      <MenteeOnboardingWizard
        form={form}
        locationOptions={[
          { value: 'TWN', label: '台灣' },
          { value: 'CAN', label: '加拿大' },
        ]}
        industries={[
          { subject_group: 'software', subject: '軟體及網路相關業' },
          { subject_group: 'design', subject: '設計及創意相關業' },
        ]}
        wantPositionCategories={positions}
        wantSkillCategories={skills}
        wantTopicCategories={topics}
        directionMap={directionMap}
        onDirectionMapChange={setDirectionMap}
        onAvatarFileChange={() => {}}
        onSelectPresetAvatar={(code) => form.setValue('avatar', code)}
        isSubmitting={isSubmitting}
        onSubmit={async () => {
          console.log('submit', form.getValues());
        }}
        initialStepIndex={initialStepIndex}
      />
    </div>
  );
}

const filled: Partial<ProfileFormValues> = {
  name: '陳大明',
  avatar: 'default_1',
  location: 'TWN',
  years_of_experience: 'ONE_TO_THREE_YEARS',
  industry: 'software',
  want_position: ['frontend_engineer'],
  want_skill: ['react'],
  want_topic: ['resume_review'],
};

export const Step1Profile: Story = {
  name: '第 1 步：個人資料',
  render: () => <WizardStory values={{ avatar: 'default_1' }} />,
};

export const Step2Career: Story = {
  name: '第 2 步：職涯背景',
  render: () => (
    <WizardStory initialStepIndex={1} values={{ name: '陳大明' }} />
  ),
};

export const Step3Positions: Story = {
  name: '第 3 步：探索職位',
  render: () => (
    <WizardStory
      initialStepIndex={2}
      values={{ ...filled, want_skill: [], want_topic: [] }}
    />
  ),
};

export const Step4Preferences: Story = {
  name: '第 4 步：交流偏好',
  render: () => (
    <WizardStory
      initialStepIndex={3}
      values={filled}
      directionMap={{
        frontend_engineer: { skills: ['react'], topics: ['resume_review'] },
      }}
    />
  ),
};

export const Submitting: Story = {
  name: '完成建立：送出中',
  render: () => (
    <WizardStory
      initialStepIndex={3}
      values={filled}
      directionMap={{
        frontend_engineer: { skills: ['react'], topics: ['resume_review'] },
      }}
      isSubmitting
    />
  ),
};
