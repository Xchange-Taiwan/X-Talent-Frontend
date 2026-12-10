import type { Meta, StoryObj } from '@storybook/nextjs';
import React from 'react';
import { useForm } from 'react-hook-form';

import AvatarUpload from './avatar-upload';

const meta: Meta<typeof AvatarUpload> = {
  title: '基礎/原子元件/AvatarUpload',
  component: AvatarUpload,
  tags: ['autodocs'],
};

export default meta;
type Story = StoryObj<typeof AvatarUpload>;

const AvatarUploadWrapper = (args: {
  avatarUrl?: string;
  compact?: boolean;
  onboarding?: boolean;
  errorMessage?: string;
}) => {
  const { control, setError } = useForm({
    defaultValues: {
      avatar: null,
    },
  });
  React.useEffect(() => {
    if (args.errorMessage) {
      setError('avatar', { type: 'manual', message: args.errorMessage });
    }
  }, [args.errorMessage, setError]);
  return (
    <AvatarUpload
      control={control}
      name="avatar"
      avatarUrl={args.avatarUrl}
      compact={args.compact}
      onboarding={args.onboarding}
    />
  );
};

export const Default: Story = {
  render: (args) => <AvatarUploadWrapper {...args} />,
  args: {
    avatarUrl: '',
  },
};

export const WithInitialAvatar: Story = {
  render: (args) => <AvatarUploadWrapper {...args} />,
  args: {
    avatarUrl:
      'https://images.unsplash.com/photo-1472099645785-5658abf4ff4e?auto=format&fit=crop&w=150&h=150&q=80',
  },
};

export const CompactOptionA: Story = {
  render: (args) => <AvatarUploadWrapper {...args} />,
  args: {
    avatarUrl: '/avatars/default_1.webp',
    compact: true,
  },
};

/** #1005: the error overflows to the right; the 88px column (and the title beside it) stays put. */
export const CompactWithError: Story = {
  render: () => (
    <div className="flex items-center gap-6">
      <AvatarUploadWrapper
        avatarUrl="/avatars/default_1.webp"
        compact
        errorMessage="請上傳真人照片，預設頭像僅供預覽"
      />
      <p className="text-text-primary text-sm font-bold">真人頭像</p>
    </div>
  ),
};

/** 新手引導導師第 2 步（#1015）：3px 白色外圈、編輯器陰影、28px 相機徽章。 */
export const OnboardingCompact: Story = {
  name: '新手引導外觀（桌機 88px）',
  render: (args) => <AvatarUploadWrapper {...args} />,
  args: {
    avatarUrl: '/avatars/default_1.webp',
    compact: true,
    onboarding: true,
  },
};

export const OnboardingCompactMobile390: Story = {
  name: '新手引導外觀（手機 390px，64px）',
  parameters: { viewport: { defaultViewport: 'mobile1' } },
  render: (args) => (
    <div className="w-[390px] p-5">
      <AvatarUploadWrapper {...args} />
    </div>
  ),
  args: {
    avatarUrl: '/avatars/default_1.webp',
    compact: true,
    onboarding: true,
  },
};

export const OnboardingCompactWithError: Story = {
  name: '新手引導外觀（紅色外圈）',
  render: () => (
    <div className="flex items-center gap-7">
      <AvatarUploadWrapper
        compact
        onboarding
        errorMessage="請上傳真人照片，預設頭像僅供預覽"
      />
      <p className="text-text-primary text-sm font-medium">個人頭像</p>
    </div>
  ),
};
