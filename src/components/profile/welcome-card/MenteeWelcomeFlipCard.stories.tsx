import type { Meta, StoryObj } from '@storybook/nextjs';

import type { UserType } from '@/hooks/user/user-data/useUserData';

import { MenteeWelcomeFlipCard } from './MenteeWelcomeFlipCard';

const meta: Meta<typeof MenteeWelcomeFlipCard> = {
  title: '業務模組元件/個人檔案(Profile)/MenteeWelcomeFlipCard',
  component: MenteeWelcomeFlipCard,
  tags: ['autodocs'],
  parameters: {
    docs: {
      description: {
        component:
          '學員小卡（#972 / #1004）。背面是「歡迎成為 / X-Talent 學員」，封面右下有翻面提示。三類興趣各最多 3 個，其餘以 +N 表示；內容多時卡片會長高（最小 490，待 Bonny 確認）。',
      },
    },
  },
};

export default meta;
type Story = StoryObj<typeof MenteeWelcomeFlipCard>;

const mentee: UserType = {
  user_id: 201,
  name: '陳大明 Alex Chen',
  avatar: 'default_3',
  job_title: 'Junior Web Developer',
  company: 'Startup Studio',
  workExperiences: [
    {
      job: 'Junior Web Developer',
      company: 'Startup Studio',
      job_period_start: '2022',
      job_period_end: 'now',
      industry: '',
      job_location: '',
      description: '',
      is_primary: true,
    },
  ],
  is_mentor: false,
  want_position: [
    { subject_group: 'fe', subject: '前端工程師' },
    { subject_group: 'fs', subject: '全端工程師' },
    { subject_group: 'be', subject: '後端工程師' },
  ],
  want_skill: [
    { subject_group: 'react', subject: 'React' },
    { subject_group: 'ts', subject: 'TypeScript' },
  ],
  want_topic: [
    { subject_group: 'resume', subject: '履歷健檢' },
    { subject_group: 'interview', subject: '模擬面試' },
  ],
  have_skill: [],
  have_topic: [],
};

export const FrontFace: Story = {
  args: { userData: mentee, playIntro: false },
};

export const BackFace: Story = {
  args: { userData: mentee, defaultFlipped: true },
};

/** Production behaviour: back face for ~0.5s, then a 0.95s flip to the front. */
export const WithIntro: Story = { args: { userData: mentee } };

export const WithoutExperienceOrInterests: Story = {
  args: {
    playIntro: false,
    userData: {
      ...mentee,
      avatar: '',
      job_title: '',
      company: '',
      workExperiences: [],
      want_position: [],
      want_skill: [],
      want_topic: [],
    },
  },
};

export const ManyInterests: Story = {
  name: '每類最多顯示 3 個，其餘以 +N 表示',
  args: {
    playIntro: false,
    userData: {
      ...mentee,
      want_position: [
        ...mentee.want_position!,
        { subject_group: 'pm', subject: '產品經理' },
      ],
      want_skill: [
        { subject_group: 'react', subject: 'React' },
        { subject_group: 'ts', subject: 'TypeScript' },
        { subject_group: 'next', subject: 'Next.js' },
        { subject_group: 'test', subject: '軟體測試' },
        { subject_group: 'perf', subject: '效能優化' },
      ],
      want_topic: [
        { subject_group: 'resume', subject: '履歷健檢' },
        { subject_group: 'interview', subject: '模擬面試' },
        { subject_group: 'career', subject: '職涯規劃' },
        { subject_group: 'switch', subject: '轉職經驗分享' },
      ],
    },
  },
};

export const LongName: Story = {
  args: {
    playIntro: false,
    userData: { ...mentee, name: '陳大明亞歷山大安東尼Christopher' },
  },
};
