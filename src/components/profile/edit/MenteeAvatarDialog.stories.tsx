import type { Meta, StoryObj } from '@storybook/nextjs';
import React, { useState } from 'react';

import { Button } from '@/components/ui/button';

import { MenteeAvatarDialog } from './MenteeAvatarDialog';

const meta: Meta<typeof MenteeAvatarDialog> = {
  title: '業務模組元件/個人檔案(Profile)/Edit/MenteeAvatarDialog',
  component: MenteeAvatarDialog,
  tags: ['autodocs'],
};

export default meta;

type Story = StoryObj<typeof MenteeAvatarDialog>;

function DialogDemo({
  initialUrl = '',
  appearance = 'default',
}: {
  initialUrl?: string;
  appearance?: 'default' | 'onboarding';
}) {
  const [open, setOpen] = useState(true);
  const [avatarUrl, setAvatarUrl] = useState(initialUrl);
  const [customFile, setCustomFile] = useState<File | undefined>(undefined);

  return (
    <div className="p-6">
      <Button type="button" variant="outline" onClick={() => setOpen(true)}>
        開啟編輯頭像視窗
      </Button>
      <MenteeAvatarDialog
        appearance={appearance}
        open={open}
        onOpenChange={setOpen}
        currentAvatarUrl={avatarUrl}
        currentAvatarFile={customFile}
        userName="陳大明 Alex Chen"
        onSavePreset={(url) => {
          setCustomFile(undefined);
          setAvatarUrl(url);
        }}
        onSaveCustomFile={(file) => {
          setCustomFile(file);
        }}
      />
    </div>
  );
}

export const DefaultUnselected: Story = {
  name: '尚未選擇頭像（顯示預設頭像佔位）',
  render: () => <DialogDemo initialUrl="" />,
};

export const PresetSelected: Story = {
  name: '已選擇預設插畫頭像',
  render: () => <DialogDemo initialUrl="/avatars/default_1.webp" />,
};

/** 註冊新手引導外觀（#1015）：可見的「上傳照片」按鈕、青綠外框「取消」、44px 底部按鈕。 */
export const OnboardingAppearance: Story = {
  name: '新手引導外觀（桌機）：上傳照片按鈕＋青綠取消',
  render: () => (
    <DialogDemo initialUrl="/avatars/default_2.webp" appearance="onboarding" />
  ),
};

export const OnboardingAppearanceMobile390: Story = {
  name: '新手引導外觀（手機 390px）',
  globals: { viewport: { value: 'mobile390', isRotated: false } },
  render: () => (
    <DialogDemo initialUrl="/avatars/default_2.webp" appearance="onboarding" />
  ),
};
