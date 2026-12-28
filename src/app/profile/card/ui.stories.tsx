import type { Meta, StoryObj } from '@storybook/nextjs';
import { fn } from 'storybook/test';

import type { UserType } from '@/hooks/user/user-data/useUserData';

import ProfileCardUI from './ui';

const meta: Meta<typeof ProfileCardUI> = {
  title: '業務模組元件/個人檔案(Profile)/ProfileCardUI',
  component: ProfileCardUI,
  tags: ['autodocs'],
  parameters: {
    layout: 'fullscreen',
  },
};

export default meta;
type Story = StoryObj<typeof ProfileCardUI>;

const mockMenteeUserData: UserType = {
  user_id: 201,
  name: '陳大明 Alex Chen',
  avatar: 'https://api.dicebear.com/7.x/adventurer/svg?seed=alex',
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
    { subject_group: 'want-fe', subject: '前端工程師' },
    { subject_group: 'want-fs', subject: '全端工程師' },
  ],
  want_skill: [
    { subject_group: 'want-react', subject: 'React' },
    { subject_group: 'want-ts', subject: 'TypeScript' },
    { subject_group: 'want-sys', subject: 'System Design' },
  ],
  want_topic: [
    { subject_group: 'topic-transition', subject: '轉職經驗分享' },
    { subject_group: 'topic-resume', subject: '履歷健檢' },
  ],
  have_skill: [],
  have_topic: [],
  personalLinks: [
    { platform: 'linkedin', url: 'https://www.linkedin.com/in/alex-chen' },
    { platform: 'github', url: 'https://github.com/alex-chen' },
    { platform: 'website', url: 'https://alexchen.dev' },
  ],
};

const mockMentorUserData: UserType = {
  user_id: 101,
  name: '林小華 Hana Lin',
  avatar: 'https://api.dicebear.com/7.x/adventurer/svg?seed=hana',
  job_title: 'Senior Frontend Engineer',
  company: 'Google',
  is_mentor: true,
  about:
    '在 Google 帶前端團隊六年，熟悉大型產品的效能與設計系統。樂意陪你準備面試、檢視作品集，也聊聊從工程師走向技術主管的路。',
  location: '臺灣',
  years_of_experience: '5~10 年',
  want_position: [],
  want_skill: [],
  want_topic: [],
  have_skill: [
    { subject_group: 'fe-react', subject: 'React' },
    { subject_group: 'fe-ts', subject: 'TypeScript' },
    { subject_group: 'fe-next', subject: 'Next.js' },
  ],
  have_topic: [
    { subject_group: 'offer-resume', subject: '履歷健檢' },
    { subject_group: 'offer-mock', subject: '模擬面試' },
    { subject_group: 'offer-career', subject: '職涯發展諮詢' },
  ],
  personalLinks: [
    { platform: 'linkedin', url: 'https://www.linkedin.com/in/hana-lin' },
    { platform: 'twitter', url: 'https://x.com/hanalin' },
    { platform: 'youtube', url: 'https://www.youtube.com/@hanalin' },
    { platform: 'github', url: 'https://github.com/hanalin' },
    { platform: 'website', url: 'https://hanalin.dev' },
  ],
};

export const MenteeCompletedView: Story = {
  args: {
    userData: mockMenteeUserData,
    isMentor: false,
    onGoToMentorPool: fn(),
    onBackToProfile: fn(),
    onEditProfile: fn(),
  },
};

export const MenteeCompletedMobileView: Story = {
  name: '學員完成頁手機版（按鈕上下排，#1002）',
  args: { ...MenteeCompletedView.args },
  globals: { viewport: { value: 'mobile390', isRotated: false } },
};

export const FreshMenteePresetAvatarCompletedView: Story = {
  name: '新註冊學員完成引導（預設插畫 default_1 + 無工作經驗, #973）',
  args: {
    userData: {
      ...mockMenteeUserData,
      avatar: 'default_1',
      job_title: '',
      company: '',
      workExperiences: [],
      want_position: [{ subject_group: 'want-fe', subject: '前端工程師' }],
      personalLinks: [],
    },
    isMentor: false,
    onGoToMentorPool: fn(),
    onBackToProfile: fn(),
    onEditProfile: fn(),
  },
};

export const MentorCompletedView: Story = {
  args: {
    userData: mockMentorUserData,
    isMentor: true,
    onGoToMentorPool: fn(),
    onBackToProfile: fn(),
    onSetupSchedule: fn(),
    onEditProfile: fn(),
  },
};
