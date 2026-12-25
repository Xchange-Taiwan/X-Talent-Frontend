import type { Meta, StoryObj } from '@storybook/nextjs';
import React from 'react';

import { EditPageHeader, EditSaveBar } from './EditPageHeader';

/**
 * GA 點擊（X-Tracker #1038）：「取消」送 `profile_edit_cancel_click`、「儲存變更」送
 * `profile_edit_save_click`；頁首 button_location=profile_edit_header，底部儲存列
 * profile_edit_save_bar。儲存中或停用時不送；儲存結果看 `profile_update_submitted`（#950）。
 */
const meta: Meta<typeof EditPageHeader> = {
  title: '業務模組元件/個人檔案(Profile)/Edit/EditPageHeader',
  component: EditPageHeader,
  tags: ['autodocs'],
  args: {
    isSaving: false,
    isMentor: false,
    onBack: () => console.log('Back button clicked'),
  },
};

export default meta;

type Story = StoryObj<typeof EditPageHeader>;

export const EditProfile: Story = {
  name: '學員編輯個人資訊',
  args: {
    isMentor: false,
    isSaving: false,
  },
};

export const MentorEditProfile: Story = {
  name: '導師編輯導師資料',
  args: {
    isMentor: true,
    isSaving: false,
  },
};

export const Saving: Story = {
  name: '儲存中狀態',
  args: {
    isSaving: true,
  },
};

export const SaveBarVisible: StoryObj<typeof EditSaveBar> = {
  name: '底部儲存列（頁首捲出畫面後）',
  render: (args) => (
    <div className="bg-background-bottom flex min-h-[320px] flex-col justify-end">
      <EditSaveBar {...args} visible />
    </div>
  ),
  args: {
    isSaving: false,
    isMentor: false,
    onBack: () => console.log('取消'),
  },
  parameters: { layout: 'fullscreen' },
};

export const SaveBarSaving: StoryObj<typeof EditSaveBar> = {
  name: '底部儲存列（儲存中）',
  render: (args) => (
    <div className="bg-background-bottom flex min-h-[320px] flex-col justify-end">
      <EditSaveBar {...args} visible />
    </div>
  ),
  args: {
    isSaving: true,
    isMentor: false,
    onBack: () => console.log('取消'),
  },
  parameters: { layout: 'fullscreen' },
};
