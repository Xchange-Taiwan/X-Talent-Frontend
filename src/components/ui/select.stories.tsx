import type { Meta, StoryObj } from '@storybook/nextjs';
import React from 'react';

import {
  Select,
  SelectContent,
  SelectGroup,
  SelectItem,
  SelectLabel,
  SelectTrigger,
  SelectValue,
} from './select';

const meta: Meta<typeof Select> = {
  title: '基礎/原子元件/Select',
  component: Select,
  tags: ['autodocs'],
};

export default meta;
type Story = StoryObj<typeof Select>;

// 1. Basic Interactive Demo
export const Default: Story = {
  render: (args) => (
    <div className="w-[180px]">
      <Select {...args}>
        <SelectTrigger>
          <SelectValue placeholder="選擇年資範圍" />
        </SelectTrigger>
        <SelectContent>
          <SelectGroup>
            <SelectLabel>年資 (Work Span)</SelectLabel>
            <SelectItem value="below-1">1 年以下</SelectItem>
            <SelectItem value="1-3">1~3 年</SelectItem>
            <SelectItem value="3-5">3~5 年</SelectItem>
            <SelectItem value="5-10">5~10 年</SelectItem>
            <SelectItem value="above-10">10 年以上</SelectItem>
          </SelectGroup>
        </SelectContent>
      </Select>
    </div>
  ),
};

// 2. Disabled Select
export const Disabled: Story = {
  render: (args) => (
    <div className="w-[180px]">
      <Select {...args} disabled>
        <SelectTrigger>
          <SelectValue placeholder="選擇諮詢狀態" />
        </SelectTrigger>
        <SelectContent>
          <SelectItem value="pending">待處理 (PENDING)</SelectItem>
          <SelectItem value="accept">已接受 (ACCEPT)</SelectItem>
          <SelectItem value="reject">已拒絕 (REJECT)</SelectItem>
        </SelectContent>
      </Select>
    </div>
  ),
};

// 3. Invalid Select (aria-invalid="true", e.g. set by FormControl on error)
/** 驗證失敗時外框變成錯誤紅 #EE3911（hover 也維持紅色），所有 SelectTrigger 共用（#1005）。 */
export const Invalid: Story = {
  render: (args) => (
    <div className="w-[180px] space-y-2">
      <Select {...args}>
        <SelectTrigger aria-invalid="true">
          <SelectValue placeholder="請選擇年份" />
        </SelectTrigger>
        <SelectContent>
          <SelectItem value="2024">2024</SelectItem>
          <SelectItem value="2023">2023</SelectItem>
        </SelectContent>
      </Select>
      <p className="text-status-error-default text-sm font-medium">
        請選擇開始年份
      </p>
    </div>
  ),
};

// 4. Shared field spec (Bonny 12/02 Q10, X-Tracker #1010)
/**
 * 與 Input 共用：16px 圓角、`#76808F` 框線、`#474D57` 字色、桌機 44px／手機 48px，
 * 一圈 2px 深青綠焦點框（無白色 offset），選項文字字距 5%。第二個為焦點靜態示意。
 */
export const FieldSpec: Story = {
  render: (args) => (
    <div className="flex w-[280px] flex-col gap-4">
      <Select {...args} defaultValue="1-3">
        <SelectTrigger>
          <SelectValue placeholder="選擇年資範圍" />
        </SelectTrigger>
        <SelectContent>
          <SelectItem value="1-3">1~3 年</SelectItem>
          <SelectItem value="3-5">3~5 年</SelectItem>
        </SelectContent>
      </Select>
      <Select {...args}>
        <SelectTrigger className="ring-brand-700 ring-2 ring-offset-0">
          <SelectValue placeholder="焦點（靜態示意）" />
        </SelectTrigger>
        <SelectContent>
          <SelectItem value="a">臺灣</SelectItem>
        </SelectContent>
      </Select>
    </div>
  ),
};

/**
 * 尚未選擇時 placeholder 一律 text-tertiary 灰（#76808F），選好的值是 text-secondary（#474D57），
 * 「選擇…」不會看起來像已選（#1010）。
 */
export const PlaceholderVsValue: Story = {
  render: (args) => (
    <div className="flex w-[280px] flex-col gap-4">
      <Select {...args}>
        <SelectTrigger aria-label="經驗（未選）">
          <SelectValue placeholder="選擇工作年資" />
        </SelectTrigger>
        <SelectContent>
          <SelectItem value="1-3">1~3 年</SelectItem>
        </SelectContent>
      </Select>
      <Select {...args} defaultValue="1-3">
        <SelectTrigger aria-label="經驗（已選）">
          <SelectValue placeholder="選擇工作年資" />
        </SelectTrigger>
        <SelectContent>
          <SelectItem value="1-3">1~3 年</SelectItem>
        </SelectContent>
      </Select>
    </div>
  ),
};
