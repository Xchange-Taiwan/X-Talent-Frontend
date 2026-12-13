import type { Meta, StoryObj } from '@storybook/nextjs';
import React from 'react';

import { SectionLayoutProvider } from '@/components/form-layout/sectionLayout';
import type { Category } from '@/components/ui/category-multi-select';
import type { ProfileFormContext } from '@/hooks/user/profile/useProfileEditorSession';
import {
  createProfileFormSchema,
  defaultValues,
} from '@/schemas/profileSchema';

import {
  MenteePreferenceSection,
  type MenteePreferenceSectionProps,
} from './MenteePreferenceSection';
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

const meta: Meta<typeof MenteePreferenceSection> = {
  title: '業務模組元件/個人檔案(Profile)/Edit/MenteePreferenceSection',
  component: MenteePreferenceSection,
  tags: ['autodocs'],
};

export default meta;

type Story = StoryObj<typeof MenteePreferenceSection>;

function PreferenceDemo({
  initialPositions,
  initialSkills,
  initialTopics,
  part,
  stacked = false,
  required = stacked,
  requirePreferences,
  positionPicker,
}: {
  initialPositions: string[];
  initialSkills: string[];
  initialTopics: string[];
  part?: MenteePreferenceSectionProps['part'];
  stacked?: boolean;
  required?: boolean;
  requirePreferences?: boolean;
  positionPicker?: MenteePreferenceSectionProps['positionPicker'];
}) {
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
          <MenteePreferenceSection
            form={form}
            wantPositionCategories={mockPositions}
            wantSkillCategories={mockSkills}
            wantTopicCategories={mockTopics}
            required={required}
            requirePreferences={requirePreferences}
            part={part}
            positionPicker={positionPicker}
          />
        </SectionLayoutProvider>
      )}
    </ProfileStoryWrapper>
  );
}

export const Filled: Story = {
  name: '職位、技能、主題各自獨立（多個職位，#1000）',
  render: () => (
    <PreferenceDemo
      initialPositions={['frontend_engineer', 'product_manager']}
      initialSkills={['react', 'typescript']}
      initialTopics={['portfolio_guidance', 'interview_skills']}
    />
  ),
};

export const Empty: Story = {
  name: '尚未選擇任何職位、技能、主題',
  render: () => (
    <PreferenceDemo
      initialPositions={[]}
      initialSkills={[]}
      initialTopics={[]}
    />
  ),
};

export const WizardPositionsOnly: Story = {
  name: '多步驟：只顯示職位（探索職位，#993）',
  render: () => (
    <PreferenceDemo
      initialPositions={['frontend_engineer', 'backend_engineer']}
      initialSkills={[]}
      initialTopics={[]}
      part="positions"
      stacked
    />
  ),
};

export const WizardPositionsChecklist: Story = {
  name: '多步驟：職位改為頁內分組勾選（學員第 3 步，#1014）',
  render: () => (
    <PreferenceDemo
      initialPositions={['frontend_engineer']}
      initialSkills={[]}
      initialTopics={[]}
      part="positions"
      positionPicker="checklist"
      stacked
    />
  ),
};

export const WizardPreferencesOnly: Story = {
  name: '多步驟：只顯示技能與主題（交流偏好，不分職位，#993 / #1000）',
  render: () => (
    <PreferenceDemo
      initialPositions={['frontend_engineer', 'product_manager']}
      initialSkills={['react']}
      initialTopics={['portfolio_guidance']}
      part="preferences"
      stacked
    />
  ),
};

export const EditorCountsAndRequired: Story = {
  name: '編輯頁：各自「已選 N / 10」、只有職位標 *（#1009 Q11 / Q12）',
  render: () => (
    <PreferenceDemo
      initialPositions={['frontend_engineer', 'product_manager']}
      initialSkills={['react', 'typescript', 'nextjs']}
      initialTopics={['portfolio_guidance']}
      required
      requirePreferences={false}
    />
  ),
};

export const DesktopTwoColumn: Story = {
  name: '編輯頁桌機版：左欄標題、右欄選擇器',
  parameters: { viewport: { defaultViewport: 'desktop' } },
  render: () => (
    <PreferenceDemo
      initialPositions={['fullstack_engineer']}
      initialSkills={['go', 'python', 'nextjs']}
      initialTopics={['career_transition']}
    />
  ),
};
