import type { Meta, StoryObj } from '@storybook/nextjs';
import { fn } from 'storybook/test';

import defaultAvatar from '@/assets/default-avatar.png';
import type { UserType } from '@/hooks/user/user-data/useUserData';

import { MentorWelcomeFlipCard } from './MentorWelcomeFlipCard';

const meta: Meta<typeof MentorWelcomeFlipCard> = {
  title: '業務模組元件/個人檔案(Profile)/MentorWelcomeFlipCard',
  component: MentorWelcomeFlipCard,
  tags: ['autodocs'],
  parameters: {
    docs: {
      description: {
        component:
          'D-2 導師小卡（#961 / #1004）。Jack 12/03：配色改 Bonny 導師站 v76 的紫色（封面、徽章、服務、技能、編輯資料、背面），背面「歡迎成為 / X-Talent 導師」，「關於我」維持置中。卡片固定 320 × 490（含 focus ring 留白共 336 寬），內容過長時以「…」截斷、技能最多 3 個加 +N，底部按鈕位置固定。平常是 2D 傾斜 -1.5°，只有翻面那 0.55 秒啟用 3D；系統開啟「減少動態」時不傾斜、不播開場。',
      },
    },
  },
};

export default meta;
type Story = StoryObj<typeof MentorWelcomeFlipCard>;

const sampleMentor: UserType = {
  user_id: 101,
  name: 'Zahra Mirzakhani',
  avatar: defaultAvatar.src,
  job_title: 'Senior UX Designer',
  company: 'CreativeUX Design Studio',
  is_mentor: true,
  about:
    '你好，我是 Zahra，目前在 CreativeUX Design Studio 擔任 Senior UX Designer，累積超過七年的數位產品設計經驗。喜歡從使用者研究出發，將複雜問題轉化為清楚、實用的產品體驗。',
  location: '臺灣',
  years_of_experience: '5~10 年',
  want_position: [],
  want_skill: [],
  want_topic: [],
  have_topic: [
    { subject_group: 'resume', subject: '履歷健檢' },
    { subject_group: 'portfolio', subject: '作品集檢視' },
    { subject_group: 'career', subject: '職涯規劃' },
  ],
  have_skill: [
    { subject_group: 'ui', subject: 'UI Design' },
    { subject_group: 'ux', subject: 'UX Research' },
    { subject_group: 'ds', subject: '設計系統' },
  ],
};

/** Static front face, as on the completion page once the intro has played. */
export const FrontFace: Story = {
  args: {
    userData: sampleMentor,
    defaultFlipped: false,
    playIntro: false,
    onEditProfile: fn(),
  },
};

export const BackFace: Story = {
  args: {
    userData: sampleMentor,
    defaultFlipped: true,
    onEditProfile: fn(),
  },
};

/** Production behaviour: back face for ~0.5s, then a 0.55s flip to the front. */
export const WithIntro: Story = {
  args: {
    userData: sampleMentor,
    onEditProfile: fn(),
  },
};

/** Without an edit handler the card has no footer (no 「點卡片翻面」 text). */
export const WithoutEditAction: Story = {
  args: {
    userData: sampleMentor,
    playIntro: false,
  },
};

/** Fixed 490px: long name, title, about, services and many skills all end in 「…」 / +N. */
export const LongContentTruncated: Story = {
  name: '長內容截斷（固定 490 高）',
  args: {
    playIntro: false,
    onEditProfile: fn(),
    userData: {
      ...sampleMentor,
      name: 'Zahra Mirzakhani-Ahmadi Christopher Wellington',
      job_title: 'Principal Staff Senior UX Designer, Design Systems Platform',
      company: 'CreativeUX Design Studio International Holdings Limited',
      about:
        '你好，我是 Zahra，目前在 CreativeUX Design Studio 擔任 Senior UX Designer，累積超過七年的數位產品設計經驗。喜歡從使用者研究出發，將複雜問題轉化為清楚、實用的產品體驗。也很樂意分享設計系統、跨部門協作與作品集準備的經驗，陪你一起找到下一步。',
      have_topic: [
        ...sampleMentor.have_topic!,
        { subject_group: 'interview', subject: '模擬面試' },
        { subject_group: 'switch', subject: '轉職經驗分享' },
      ],
      have_skill: [
        { subject_group: 'ui', subject: 'UI Design' },
        { subject_group: 'ux', subject: 'UX Research and Usability Testing' },
        { subject_group: 'ds', subject: '設計系統 Design Systems' },
        { subject_group: 'fig', subject: 'Figma' },
        { subject_group: 'proto', subject: '原型製作' },
      ],
    },
  },
};
