import type { Meta, StoryObj } from '@storybook/nextjs';
import React from 'react';

import { Checkbox } from './checkbox';
import { Label } from './label';

const meta: Meta<typeof Checkbox> = {
  title: '基礎/原子元件/Checkbox',
  component: Checkbox,
  tags: ['autodocs'],
  argTypes: {
    disabled: {
      control: 'boolean',
      description: '核取方塊是否已被禁用',
    },
    checked: {
      control: 'boolean',
      description: '核取方塊是否已被勾選',
    },
  },
};

export default meta;
type Story = StoryObj<typeof Checkbox>;

// 1. Basic Interactive Demo
export const Default: Story = {
  render: (args) => (
    <div className="flex items-center space-x-2">
      <Checkbox id="terms" {...args} />
      <Label htmlFor="terms">我同意服務條款與隱私權政策</Label>
    </div>
  ),
};

// 2. Disabled Checkbox
export const Disabled: Story = {
  render: (args) => (
    <div className="flex flex-col gap-2">
      <div className="flex items-center space-x-2">
        <Checkbox id="terms-disabled" {...args} disabled />
        <Label htmlFor="terms-disabled">未勾選且禁用</Label>
      </div>
      <div className="flex items-center space-x-2">
        <Checkbox
          id="terms-disabled-checked"
          {...args}
          disabled
          defaultChecked
        />
        <Label htmlFor="terms-disabled-checked">已勾選且禁用</Label>
      </div>
    </div>
  ),
};

// 3. Checked + keyboard focus (X-Tracker #1010)
/**
 * 已勾選時的鍵盤焦點：以前焦點框和勾選底色同為 #2CCBCB，看不出焦點；
 * 現在改用深青綠 brand-700（Design Hub `--ds-focus`）2px 單圈。右邊為靜態示意，
 * 左邊可按 Tab 實際聚焦。
 */
export const CheckedFocus: Story = {
  render: (args) => (
    <div className="flex items-center gap-6">
      <div className="flex items-center space-x-2">
        <Checkbox id="focus-live" {...args} defaultChecked />
        <Label htmlFor="focus-live">按 Tab 聚焦</Label>
      </div>
      <div className="flex items-center space-x-2">
        <Checkbox
          id="focus-static"
          {...args}
          defaultChecked
          className="ring-brand-700 ring-2 ring-offset-2"
        />
        <Label htmlFor="focus-static">焦點（靜態示意）</Label>
      </div>
    </div>
  ),
};
