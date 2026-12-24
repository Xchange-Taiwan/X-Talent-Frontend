import type { Meta, StoryObj } from '@storybook/nextjs';
import React from 'react';

import { RequiredIndicator } from './RequiredIndicator';

const meta: Meta<typeof RequiredIndicator> = {
  title: '業務模組元件/個人檔案(Profile)/Edit/RequiredIndicator',
  component: RequiredIndicator,
  tags: ['autodocs'],
  argTypes: {
    show: {
      control: 'boolean',
      description: '是否顯示必填指示器 (紅色星號)',
      table: {
        type: { summary: 'boolean' },
        defaultValue: { summary: 'true' },
      },
    },
    position: {
      control: 'inline-radio',
      options: ['prefix', 'suffix'],
      description:
        '星號位置：prefix 放在標籤前（「* 標籤」），suffix 放在標籤後（「標籤 *」，編輯頁姓名、學員第 4 步使用）',
      table: {
        type: { summary: "'prefix' | 'suffix'" },
        defaultValue: { summary: 'prefix' },
      },
    },
  },
  args: {
    show: true,
    position: 'prefix',
  },
};

export default meta;

type Story = StoryObj<typeof RequiredIndicator>;

export const Default: Story = {
  args: {
    show: true,
  },
  render: (args) => (
    <div className="flex items-center gap-2">
      <RequiredIndicator {...args} />
      <span>必填欄位範例</span>
    </div>
  ),
};

export const Hidden: Story = {
  args: {
    show: false,
  },
  render: (args) => (
    <div className="flex items-center gap-2">
      <RequiredIndicator {...args} />
      <span>非必填欄位範例</span>
    </div>
  ),
};
