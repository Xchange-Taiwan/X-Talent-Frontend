import type { Meta, StoryObj } from '@storybook/nextjs';
import React, { useState } from 'react';

import { SectionLayoutProvider } from '@/components/form-layout/sectionLayout';
import type { Category } from '@/components/ui/category-multi-select';
import type { ProfileFormContext } from '@/hooks/user/profile/useProfileEditorSession';
import {
  hydrateMenteeDirectionMap,
  type MenteeDirectionMap,
} from '@/lib/profile/menteeDirectionPreference';
import {
  createProfileFormSchema,
  defaultValues,
} from '@/schemas/profileSchema';

import {
  MenteeDirectionPreferenceSection,
  type MenteeDirectionPreferenceSectionProps,
} from './MenteeDirectionPreferenceSection';
import { ProfileStoryWrapper } from './ProfileStoryWrapper';

const mockPositions: Category[] = [
  {
    key: 'software_dev',
    label: '軟體開發',
    options: [
      { value: 'frontend_engineer', label: '前端工程師' },
      { value: 'backend_engineer', label: '後端工程師' },
      { value: 'fullstack_engineer', label: '全端工程師' },
    ],
  },
  {
    key: 'product_design',
    label: '產品設計',
    options: [
      { value: 'product_manager', label: '產品經理' },
      { value: 'uiux_designer', label: 'UI/UX 設計師' },
    ],
  },
];

const mockSkills: Category[] = [
  {
    key: 'software_dev',
    label: '軟體開發',
    options: [
      { value: 'react', label: 'React' },
      { value: 'typescript', label: 'TypeScript' },
      { value: 'nextjs', label: 'Next.js' },
      { value: 'go', label: 'Go' },
      { value: 'python', label: 'Python' },
    ],
  },
];

const mockTopics: Category[] = [
  {
    key: 'career_skill_dev',
    label: '求職技能發展',
    options: [
      { value: 'portfolio_guidance', label: '求職作品指導' },
      { value: 'interview_skills', label: '面試說話技巧' },
      { value: 'career_transition', label: '未來轉職規劃' },
    ],
  },
];

const meta: Meta<typeof MenteeDirectionPreferenceSection> = {
  title: '業務模組元件/個人檔案(Profile)/Edit/MenteeDirectionPreferenceSection',
  component: MenteeDirectionPreferenceSection,
  tags: ['autodocs'],
};

export default meta;

type Story = StoryObj<typeof MenteeDirectionPreferenceSection>;

function DirectionPreferenceDemo({
  initialPositions,
  initialSkills,
  initialTopics,
  part,
  stacked = false,
}: {
  initialPositions: string[];
  initialSkills: string[];
  initialTopics: string[];
  part?: MenteeDirectionPreferenceSectionProps['part'];
  stacked?: boolean;
}) {
  const [directionMap, setDirectionMap] = useState<MenteeDirectionMap>(() =>
    hydrateMenteeDirectionMap({
      positions: initialPositions,
      flatSkills: initialSkills,
      flatTopics: initialTopics,
    })
  );

  return (
    <ProfileStoryWrapper
      schema={createProfileFormSchema(false)}
      defaultValues={{
        ...defaultValues,
        want_position: initialPositions,
        want_skill: initialSkills,
        want_topic: initialTopics,
      }}
    >
      {(form: ProfileFormContext) => (
        <SectionLayoutProvider value={{ stacked }}>
          <MenteeDirectionPreferenceSection
            form={form}
            wantPositionCategories={mockPositions}
            wantSkillCategories={mockSkills}
            wantTopicCategories={mockTopics}
            directionMap={directionMap}
            onDirectionMapChange={setDirectionMap}
            required={stacked}
            part={part}
          />
        </SectionLayoutProvider>
      )}
    </ProfileStoryWrapper>
  );
}

export const SingleDirectionFilled: Story = {
  name: '已選擇單一職位方向（含技能與主題膠囊）',
  render: () => (
    <DirectionPreferenceDemo
      initialPositions={['frontend_engineer']}
      initialSkills={['react', 'typescript']}
      initialTopics={['portfolio_guidance', 'interview_skills']}
    />
  ),
};

export const EmptyDirections: Story = {
  name: '尚未選擇職位方向',
  render: () => (
    <DirectionPreferenceDemo
      initialPositions={[]}
      initialSkills={[]}
      initialTopics={[]}
    />
  ),
};

export const WizardPositionsOnly: Story = {
  name: '多步驟：只顯示職位（探索職位，#993）',
  render: () => (
    <DirectionPreferenceDemo
      initialPositions={['frontend_engineer']}
      initialSkills={[]}
      initialTopics={[]}
      part="positions"
      stacked
    />
  ),
};

export const WizardPreferencesOnly: Story = {
  name: '多步驟：只顯示技能與主題（交流偏好，#993）',
  render: () => (
    <DirectionPreferenceDemo
      initialPositions={['frontend_engineer']}
      initialSkills={['react']}
      initialTopics={['portfolio_guidance']}
      part="preferences"
      stacked
    />
  ),
};
