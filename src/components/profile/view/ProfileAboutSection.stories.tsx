import type { Meta, StoryObj } from '@storybook/nextjs';

import { ProfileAboutSection } from './ProfileAboutSection';

const meta: Meta<typeof ProfileAboutSection> = {
  title: '業務模組元件/個人檔案(Profile)/View/ProfileAboutSection',
  component: ProfileAboutSection,
  tags: ['autodocs'],
  parameters: { layout: 'padded' },
  decorators: [
    (Story) => (
      <div style={{ maxWidth: 688 }}>
        <Story />
      </div>
    ),
  ],
  args: {
    hashtagTestId: 'mentor-industry-hashtag',
  },
};

export default meta;
type Story = StoryObj<typeof ProfileAboutSection>;

export const WithHashtag: Story = {
  name: '產業 hashtag + 自我介紹',
  args: {
    about:
      '你好，我是 Zahra，目前在 CreativeUX Design Studio 擔任 Senior UX Designer，累積超過七年的數位產品設計經驗。\n\n從平面設計走向 UX 的過程中，我也曾經面對轉職的不確定與作品集整理的挑戰。',
    industryHashtag: '#設計及創意相關業',
  },
};

export const AboutOnly: Story = {
  name: '只有自我介紹（無 hashtag）',
  args: {
    about: '擅長領域包含：\n1. 跨國產品設計與體驗策略\n2. 設計系統架構與落地',
    industryHashtag: null,
  },
};

export const HashtagOnly: Story = {
  name: '只有 hashtag（自我介紹空白）',
  args: {
    about: '   ',
    industryHashtag: '#軟體及網路相關業',
  },
};

/** Whitespace-only about and no hashtag: renders nothing (no empty 關於我). */
export const WhitespaceOnlyHidden: Story = {
  name: '自我介紹只有空白且無 hashtag：整個區塊不顯示',
  args: {
    about: '  \n\t  ',
    industryHashtag: null,
  },
};

/** 390px viewport (below md): the #產業 hashtag is 14px with a 22px line-height (#1011). */
export const Mobile390: Story = {
  name: '手機 390px：產業 hashtag 行高 22px',
  args: WithHashtag.args,
  globals: { viewport: { value: 'mobile390', isRotated: false } },
  parameters: {
    layout: 'padded',
    viewport: {
      options: {
        mobile390: {
          name: 'Mobile 390',
          styles: { width: '390px', height: '844px' },
        },
      },
    },
  },
};
