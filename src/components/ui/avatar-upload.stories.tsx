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
