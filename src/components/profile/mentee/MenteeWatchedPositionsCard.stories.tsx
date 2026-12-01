import type { Meta, StoryObj } from '@storybook/nextjs';

import { MenteeWatchedPositionsCard } from './MenteeWatchedPositionsCard';

const meta: Meta<typeof MenteeWatchedPositionsCard> = {
  title: '業務模組元件/個人檔案(Profile)/MenteeWatchedPositionsCard',
  component: MenteeWatchedPositionsCard,
  tags: ['autodocs'],
  decorators: [
    (Story) => (
      <div className="max-w-[414px] p-4">
        <Story />
      </div>
    ),
  ],
};

export default meta;
type Story = StoryObj<typeof MenteeWatchedPositionsCard>;

export const WithPositions: Story = {
  name: '關注多個職位（技能與主題不綁定職位，#1000）',
  args: {
    positions: [
      { subject_group: 'uiux', subject: '產品設計／UIUX' },
      { subject_group: 'fe', subject: '前端工程' },
      { subject_group: 'pm', subject: '產品經理' },
    ],
  },
};

export const LongPositionName: Story = {
  name: '職位名稱很長時換行',
  args: {
    positions: [
      {
        subject_group: 'long',
        subject: '資料科學與機器學習平台工程師（MLOps／資料基礎建設）',
      },
    ],
  },
};

export const Empty: Story = {
  args: {
    positions: [],
  },
};
