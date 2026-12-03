import type { Meta, StoryObj } from '@storybook/nextjs';

import NotFoundPage from './not-found';

const meta: Meta<typeof NotFoundPage> = {
  title: 'System/NotFoundPage',
  component: NotFoundPage,
  parameters: {
    layout: 'fullscreen',
    docs: {
      description: {
        component:
          '404 頁面：「返回首頁」是共用主要按鈕、「探索導師」是外框按鈕（#1010），都是 16px 圓角、單圈無 offset 焦點框。',
      },
    },
  },
};

export default meta;
type Story = StoryObj<typeof NotFoundPage>;

export const Default: Story = {};
