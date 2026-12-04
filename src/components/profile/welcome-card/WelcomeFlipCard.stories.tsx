import type { Meta, StoryObj } from '@storybook/nextjs';
import { fn } from 'storybook/test';

import defaultAvatar from '@/assets/default-avatar.png';

import { WelcomeFlipCard } from './WelcomeFlipCard';

const meta: Meta<typeof WelcomeFlipCard> = {
  title: '業務模組元件/個人檔案(Profile)/WelcomeFlipCard',
  component: WelcomeFlipCard,
  tags: ['autodocs'],
  parameters: {
    docs: {
      description: {
        component:
          '導師卡與學員卡共用的翻面小卡外框（#1004）：封面、徽章、翻面提示、頭像、姓名、職稱兩行、底部「編輯資料」與背面「歡迎成為 / X-Talent 導師／學員」。Jack 12/03：導師紫（Bonny v76）、學員青綠，固定 490 高。平常只用 2D 旋轉，翻面時才開 3D，傾斜狀態文字保持清晰。',
      },
    },
  },
  args: {
    name: 'Zahra Mirzakhani',
    avatarSrc: defaultAvatar,
    jobTitle: 'Senior UX Designer',
    company: 'CreativeUX Design Studio',
    playIntro: false,
  },
};

export default meta;
type Story = StoryObj<typeof WelcomeFlipCard>;

export const MentorFront: Story = {
  args: { variant: 'mentor', onEditProfile: fn() },
};

export const MentorBack: Story = {
  args: { variant: 'mentor', defaultFlipped: true, onEditProfile: fn() },
};

export const MenteeFront: Story = {
  args: {
    variant: 'mentee',
    name: '陳大明 Alex Chen',
    onEditProfile: fn(),
  },
};

export const MenteeBack: Story = {
  args: {
    variant: 'mentee',
    name: '陳大明 Alex Chen',
    defaultFlipped: true,
    onEditProfile: fn(),
  },
};

export const IntroAnimation: Story = {
  args: { variant: 'mentor', playIntro: true, onEditProfile: fn() },
};
