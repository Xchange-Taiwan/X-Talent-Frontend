import type { Meta, StoryObj } from '@storybook/nextjs';
import React from 'react';

import { EditPageHeader, EditSaveBar } from './EditPageHeader';

const meta: Meta<typeof EditPageHeader> = {
  title: '業務模組元件/個人檔案(Profile)/Edit/EditPageHeader',
  component: EditPageHeader,
  tags: ['autodocs'],
  args: {
    isSaving: false,
    isMentorOnboarding: false,
    isMentor: false,
    onBack: () => console.log('Back button clicked'),
  },
};

export default meta;

type Story = StoryObj<typeof EditPageHeader>;

export const EditProfile: Story = {
  name: '學員編輯個人資訊',
  args: {
    isMentorOnboarding: false,
    isMentor: false,
    isSaving: false,
  },
};

export const MentorEditProfile: Story = {
  name: '導師編輯導師資料',
  args: {
    isMentorOnboarding: false,
    isMentor: true,
    isSaving: false,
  },
};

export const MentorOnboarding: Story = {
  name: '導師建立導師資料 (D-1)',
  args: {
    isMentorOnboarding: true,
    isMentor: true,
    isSaving: false,
  },
};

export const Saving: Story = {
  name: '儲存中狀態',
  args: {
    isMentorOnboarding: false,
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
