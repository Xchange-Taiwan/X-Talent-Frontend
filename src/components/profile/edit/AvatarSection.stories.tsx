import type { Meta, StoryObj } from '@storybook/nextjs';
import React from 'react';

import { AvatarSection } from './AvatarSection';
import { ProfileStoryWrapper } from './ProfileStoryWrapper';

const meta: Meta<typeof AvatarSection> = {
  title: '業務模組元件/個人檔案(Profile)/Edit/AvatarSection',
  component: AvatarSection,
  tags: ['autodocs'],
};

export default meta;

type Story = StoryObj<typeof AvatarSection>;

export const Default: Story = {
  parameters: {
    nextAuth: {
      user: {
        avatar: '',
      },
    },
  },
  render: () => (
    <ProfileStoryWrapper defaultValues={{ avatar: null }}>
      {(form) => (
        <AvatarSection control={form.control} name="avatar" isMentor={false} />
      )}
    </ProfileStoryWrapper>
  ),
};

export const WithInitialAvatar: Story = {
  parameters: {
    nextAuth: {
      user: {
        avatar:
          'https://images.unsplash.com/photo-1472099645785-5658abf4ff4e?auto=format&fit=crop&w=150&h=150&q=80',
      },
    },
  },
  render: () => (
    <ProfileStoryWrapper defaultValues={{ avatar: null }}>
      {(form) => (
        <AvatarSection control={form.control} name="avatar" isMentor={false} />
      )}
    </ProfileStoryWrapper>
  ),
};

export const MentorRequiredState: Story = {
  name: '導師必填狀態 (IsMentor)',
  parameters: {
    nextAuth: {
      user: {
        avatar: '',
      },
    },
  },
  render: () => (
    <ProfileStoryWrapper defaultValues={{ avatar: null }}>
      {(form) => (
        <AvatarSection control={form.control} name="avatar" isMentor={true} />
      )}
    </ProfileStoryWrapper>
  ),
};

export const HydratedFormAvatarOverridesStaleSession: Story = {
  name: '已水合表單頭像覆寫舊 Session 頭像 (#905)',
  parameters: {
    nextAuth: {
      user: {
        avatar: 'https://example.com/stale-session-avatar.png',
      },
    },
  },
  render: () => (
    <ProfileStoryWrapper
      defaultValues={{
        avatar:
          'https://images.unsplash.com/photo-1472099645785-5658abf4ff4e?auto=format&fit=crop&w=150&h=150&q=80',
      }}
    >
      {(form) => (
        <AvatarSection
          control={form.control}
          name="avatarFile"
          isMentor={true}
        />
      )}
    </ProfileStoryWrapper>
  ),
};

export const MenteeWithPresetPicker: Story = {
  name: '學員支援選擇 6 款預設插畫頭像 (#959)',
  parameters: {
    nextAuth: {
      user: {
        avatar: '',
      },
    },
  },
  render: () => (
    <ProfileStoryWrapper defaultValues={{ avatar: '/avatars/default_2.webp' }}>
      {(form) => (
        <AvatarSection
          control={form.control}
          name="avatarFile"
          isMentor={false}
          onSelectPresetAvatar={(url) =>
            form.setValue('avatar', url, { shouldDirty: true })
          }
        />
      )}
    </ProfileStoryWrapper>
  ),
};

export const CompactMenteePreset: Story = {
  name: '方案 A 緊湊頭像（學員預設插畫 + 相機徽章 #959）',
  parameters: {
    nextAuth: {
      user: {
        avatar: 'default_2',
      },
    },
  },
  render: () => (
    <ProfileStoryWrapper defaultValues={{ avatar: 'default_2' }}>
      {(form) => (
        <AvatarSection
          variant="compact"
          control={form.control}
          name="avatarFile"
          isMentor={false}
          onSelectPresetAvatar={(url) =>
            form.setValue('avatar', url, { shouldDirty: true })
          }
        />
      )}
    </ProfileStoryWrapper>
  ),
};

export const CompactMentorUpload: Story = {
  name: '方案 A 緊湊頭像（導師照片裁切上傳 #959）',
  parameters: {
    nextAuth: {
      user: {
        avatar: '',
      },
    },
  },
  render: () => (
    <ProfileStoryWrapper
      defaultValues={{
        avatar:
          'https://images.unsplash.com/photo-1472099645785-5658abf4ff4e?auto=format&fit=crop&w=150&h=150&q=80',
      }}
    >
      {(form) => (
        <AvatarSection
          variant="compact"
          control={form.control}
          name="avatarFile"
          isMentor={true}
        />
      )}
    </ProfileStoryWrapper>
  ),
};

/** Mirrors avatarUploadFailure.ts: marks avatarFile once after mount. */
function SimulateAvatarUploadFailure({
  setError,
}: {
  setError: (
    name: 'avatarFile',
    error: { type: string; message: string }
  ) => void;
}) {
  React.useEffect(() => {
    setError('avatarFile', {
      type: 'manual',
      message: '頭像上傳失敗，請重新選擇。',
    });
  }, [setError]);
  return null;
}

function MenteeAvatarUploadFailedStory({
  variant,
}: {
  variant: 'default' | 'compact';
}) {
  return (
    <ProfileStoryWrapper defaultValues={{ avatar: '/avatars/default_2.webp' }}>
      {(form) => {
        return (
          <>
            <SimulateAvatarUploadFailure setError={form.setError} />
            <AvatarSection
              variant={variant}
              control={form.control}
              name="avatarFile"
              isMentor={false}
              onSelectPresetAvatar={(url) =>
                form.setValue('avatar', url, { shouldDirty: true })
              }
            />
          </>
        );
      }}
    </ProfileStoryWrapper>
  );
}

export const MenteeAvatarUploadFailed: Story = {
  name: '學員頭像上傳失敗欄位錯誤 (#981)',
  parameters: { nextAuth: { user: { avatar: '' } } },
  render: () => <MenteeAvatarUploadFailedStory variant="default" />,
};

export const CompactMenteeAvatarUploadFailed: Story = {
  name: '方案 A 緊湊頭像（學員頭像上傳失敗 #981）',
  parameters: { nextAuth: { user: { avatar: '' } } },
  render: () => <MenteeAvatarUploadFailedStory variant="compact" />,
};

const ONBOARDING_HINT = '可上傳照片，或點擊頭像選擇預設插畫。';

/**
 * 學員新手引導第 1 步（#1015）：頭像、「個人頭像」、外框「編輯頭像」按鈕和提示
 * 是同一個按鈕，點下去開對話框，裡面有「上傳照片」和 6 款預設插畫。
 */
export const OnboardingMentee: Story = {
  name: '新手引導：學員頭像選擇（桌機，#1015）',
  parameters: { nextAuth: { user: { avatar: 'default_2' } } },
  render: () => (
    <ProfileStoryWrapper defaultValues={{ avatar: 'default_2' }}>
      {(form) => (
        <AvatarSection
          variant="onboarding"
          control={form.control}
          name="avatarFile"
          isMentor={false}
          hint={ONBOARDING_HINT}
          onSelectPresetAvatar={(url) =>
            form.setValue('avatar', url, { shouldDirty: true })
          }
        />
      )}
    </ProfileStoryWrapper>
  ),
};

export const OnboardingMenteeMobile390: Story = {
  name: '新手引導：學員頭像選擇（手機 390px，76px 頭像）',
  globals: { viewport: { value: 'mobile390', isRotated: false } },
  parameters: {
    nextAuth: { user: { avatar: 'default_2' } },
  },
  render: () => (
    <div className="border-background-border bg-background-white box-border w-[350px] rounded-2xl border p-6">
      <ProfileStoryWrapper defaultValues={{ avatar: 'default_2' }}>
        {(form) => (
          <AvatarSection
            variant="onboarding"
            control={form.control}
            name="avatarFile"
            isMentor={false}
            hint={ONBOARDING_HINT}
            onSelectPresetAvatar={(url) =>
              form.setValue('avatar', url, { shouldDirty: true })
            }
          />
        )}
      </ProfileStoryWrapper>
    </div>
  ),
};

export const OnboardingMenteeUploadFailed: Story = {
  name: '新手引導：學員頭像上傳失敗（#1015、#981）',
  parameters: { nextAuth: { user: { avatar: '' } } },
  render: () => (
    <ProfileStoryWrapper defaultValues={{ avatar: '/avatars/default_2.webp' }}>
      {(form) => (
        <>
          <SimulateAvatarUploadFailure setError={form.setError} />
          <AvatarSection
            variant="onboarding"
            control={form.control}
            name="avatarFile"
            isMentor={false}
            hint={ONBOARDING_HINT}
            onSelectPresetAvatar={(url) =>
              form.setValue('avatar', url, { shouldDirty: true })
            }
          />
        </>
      )}
    </ProfileStoryWrapper>
  ),
};

export const OnboardingMentor: Story = {
  name: '新手引導：導師頭像（3px 白外圈 + 28px 相機徽章，#1015）',
  parameters: { nextAuth: { user: { avatar: '' } } },
  render: () => (
    <ProfileStoryWrapper
      defaultValues={{
        avatar:
          'https://images.unsplash.com/photo-1472099645785-5658abf4ff4e?auto=format&fit=crop&w=150&h=150&q=80',
      }}
    >
      {(form) => (
        <AvatarSection
          variant="onboarding"
          control={form.control}
          name="avatarFile"
          isMentor={true}
        />
      )}
    </ProfileStoryWrapper>
  ),
};
