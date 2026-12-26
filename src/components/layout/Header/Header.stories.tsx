import type { Meta, StoryObj } from '@storybook/nextjs';
import React from 'react';

import { encodeSessionHint } from '@/lib/auth/sessionHint';
import {
  createInMemoryNotificationSource,
  notificationReadModel,
} from '@/lib/notifications';

import { Header } from './Header';

const meta: Meta<typeof Header> = {
  title: '佈局元件/Header/Header',
  component: Header,
  tags: ['autodocs'],
  parameters: {
    nextjs: {
      appDirectory: true,
    },
    docs: {
      description: {
        component:
          '全站頂部導覽列，支援預渲染身分提示與導覽連結低侵入式 `data-analytics-click` GA4 點擊埋點。',
      },
    },
  },
  decorators: [
    (Story) => {
      const storyNotificationSource = createInMemoryNotificationSource(
        [
          {
            id: 'header-story-1',
            type: 'reservation_requested',
            menteeName: '林學員 (Mentee)',
            role: 'mentor',
            createdAt: new Date().toISOString(),
            unread: true,
          },
        ],
        { requiresAuth: false }
      );
      notificationReadModel.setSource('mentor-123', storyNotificationSource);
      notificationReadModel.setSource('mentee-456', storyNotificationSource);
      return (
        <div className="bg-background-bottom min-h-[120px]">
          <Story />
        </div>
      );
    },
  ],
};

export default meta;
type Story = StoryObj<typeof Header>;

const mockMentorUser = {
  id: 'mentor-123',
  email: 'mentor@xchange.tw',
  name: '陳導師 (Mentor)',
  avatar:
    'https://images.unsplash.com/photo-1534528741775-53994a69daeb?auto=format&fit=crop&w=150&q=80',
  onBoarding: false,
  isMentor: true,
  jobTitle: 'Principal Product Manager',
  company: 'Google',
  personalLinks: [
    { platform: 'linkedin', url: 'https://linkedin.com/in/username' },
    { platform: 'github', url: 'https://github.com/username' },
  ],
};

const mockMenteeUser = {
  id: 'mentee-456',
  email: 'mentee@xchange.tw',
  name: '林學員 (Mentee)',
  avatar:
    'https://images.unsplash.com/photo-1507003211169-0a1dd7228f2d?auto=format&fit=crop&w=150&q=80',
  onBoarding: true,
  isMentor: false,
  jobTitle: 'UI/UX Design Student',
  company: 'National Taiwan University',
  personalLinks: [],
};

const mentorV2SessionHint = encodeSessionHint({
  isMentor: true,
  userId: mockMentorUser.id,
  avatar: mockMentorUser.avatar,
});

const menteeV2SessionHint = encodeSessionHint({
  isMentor: false,
  userId: mockMenteeUser.id,
  avatar: mockMenteeUser.avatar,
});

// 1. Unresolved / Loading State
export const UnresolvedState: Story = {
  parameters: {
    auth: {
      status: 'loading',
      session: null,
      sessionHint: undefined,
    },
  },
};

// 2. Guest State (Not Logged In)
export const GuestState: Story = {
  parameters: {
    auth: {
      status: 'unauthenticated',
      session: null,
      sessionHint: undefined,
    },
  },
};

// 2b. Guest on a phone (#1061): 註冊 / 登入 sit next to the menu button.
export const MobileGuestState: Story = {
  parameters: {
    viewport: { defaultViewport: 'mobile1' },
    auth: {
      status: 'unauthenticated',
      session: null,
      sessionHint: undefined,
    },
  },
};

// 3. Mentor Session
export const MentorSession: Story = {
  parameters: {
    auth: {
      status: 'authenticated',
      session: {
        user: mockMentorUser,
        expires: '2099-01-01T00:00:00.000Z',
      },
      sessionHint: mentorV2SessionHint,
    },
  },
};

// 4. Mentee Session
export const MenteeSession: Story = {
  parameters: {
    auth: {
      status: 'authenticated',
      session: {
        user: mockMenteeUser,
        expires: '2099-01-01T00:00:00.000Z',
      },
      sessionHint: menteeV2SessionHint,
    },
  },
};

// 5. Resolving User State (Logged in per v2 hint cookie with avatar & isMentor, while full session is loading)
export const ResolvingUserState: Story = {
  parameters: {
    auth: {
      status: 'loading',
      session: null,
      sessionHint: menteeV2SessionHint,
    },
  },
};

// 6. Resolving Mentor State with v2 sessionHint (avatar + isMentor=true projected before session resolves)
export const ResolvingMentorV2HintState: Story = {
  parameters: {
    auth: {
      status: 'loading',
      session: null,
      sessionHint: mentorV2SessionHint,
    },
  },
};

// 7. Active Route State (aria-current="page" on 關於 X-Talent)
export const AboutActiveRouteState: Story = {
  parameters: {
    nextjs: {
      appDirectory: true,
      navigation: {
        pathname: '/about',
      },
    },
    auth: {
      status: 'authenticated',
      session: {
        user: mockMentorUser,
        expires: '2099-01-01T00:00:00.000Z',
      },
      sessionHint: mentorV2SessionHint,
    },
  },
};

// 8. Mentee on Become-Mentor D-1 Edit Route (aria-current="page" teal underline on 成為導師, #969)
export const BecomeMentorActiveRouteState: Story = {
  parameters: {
    nextjs: {
      appDirectory: true,
      navigation: {
        pathname: `/profile/${mockMenteeUser.id}/edit`,
        query: { 'mentor-onboarding': 'true' },
      },
    },
    auth: {
      status: 'authenticated',
      session: {
        user: mockMenteeUser,
        expires: '2099-01-01T00:00:00.000Z',
      },
      sessionHint: menteeV2SessionHint,
    },
  },
};

// 9. Mobile Viewport Pre-Hydration Hint State (single --auth-avatar placeholder, no double skeleton)
export const MobilePreHydrationHintState: Story = {
  parameters: {
    viewport: { defaultViewport: 'mobile1' },
    auth: {
      status: 'loading',
      session: null,
      sessionHint: undefined,
    },
  },
  decorators: [
    (Story) => (
      <div
        className="group/auth-state min-h-[70px] max-w-[390px] [transform:translateZ(0)]"
        data-auth-state="mentee"
        style={
          {
            '--auth-avatar': `url("${mockMenteeUser.avatar}")`,
          } as React.CSSProperties
        }
      >
        <Story />
      </div>
    ),
  ],
};
