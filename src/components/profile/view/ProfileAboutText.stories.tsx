import type { Meta, StoryObj } from '@storybook/nextjs';

import { ProfileAboutText } from './ProfileAboutText';

const meta: Meta<typeof ProfileAboutText> = {
  title: '業務模組元件/個人檔案(Profile)/View/ProfileAboutText',
  component: ProfileAboutText,
  tags: ['autodocs'],
  parameters: { layout: 'padded' },
  decorators: [
    (Story) => (
      <div style={{ maxWidth: 688 }}>
        <Story />
      </div>
    ),
  ],
};

export default meta;
type Story = StoryObj<typeof ProfileAboutText>;

export const TwoParagraphs: Story = {
  args: {
    text: '你好，我是 Zahra，目前在 CreativeUX Design Studio 擔任 Senior UX Designer，累積超過七年的數位產品設計經驗。\n\n從平面設計走向 UX 的過程中，我也曾經面對轉職的不確定與作品集整理的挑戰。',
  },
};

export const SingleParagraphWithLineBreaks: Story = {
  args: {
    text: '擅長領域包含：\n1. 跨國產品設計與體驗策略\n2. 設計系統架構與落地',
  },
};
