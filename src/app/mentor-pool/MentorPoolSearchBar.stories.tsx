import type { Meta, StoryObj } from '@storybook/nextjs';
import React from 'react';

import MentorPoolSearchBar from './MentorPoolSearchBar';

/**
 * GA（X-Tracker #1039）：按「搜尋」或在輸入框按 Enter，各送一次
 * `mentor_pool_search_submit`（`search_bar`），不帶關鍵字；在輸入框內按住 Enter
 * 的自動連發與輸入法選字確認的 Enter 不計，搜尋按鈕依實際 click 次數記錄。
 */
const meta: Meta<typeof MentorPoolSearchBar> = {
  title: '業務模組元件/導師池(MentorPool)/MentorPoolSearchBar',
  component: MentorPoolSearchBar,
  tags: ['autodocs'],
  parameters: {
    layout: 'fullscreen',
    nextjs: {
      appDirectory: true,
    },
  },
  decorators: [
    (Story) => (
      <div className="relative h-[280px] w-full">
        <Story />
      </div>
    ),
  ],
};

export default meta;
type Story = StoryObj<typeof MentorPoolSearchBar>;

export const Default: Story = {};

export const WithPrefilledQuery: Story = {
  parameters: {
    nextjs: {
      appDirectory: true,
      navigation: {
        pathname: '/mentor-pool',
        query: {
          q: '前端工程師',
        },
      },
    },
  },
};
