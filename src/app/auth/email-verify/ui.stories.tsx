import type { Meta, StoryObj } from '@storybook/nextjs';

import EmailVerificationPage from './ui';

const meta: Meta<typeof EmailVerificationPage> = {
  title: '業務模組元件/會員驗證(Auth)/EmailVerificationPage',
  component: EmailVerificationPage,
  tags: ['autodocs'],
  parameters: {
    layout: 'fullscreen',
  },
};

export default meta;
type Story = StoryObj<typeof EmailVerificationPage>;

/** GA（X-Tracker #1035）：「點此重新寄送」送 `email_verify_resend`（`email_verify`）。「回首頁」是 P2，本期不追蹤。 */
export const PendingVerification: Story = {
  args: {
    isResending: false,
    onResendEmail: () => {},
    onNavigateHome: () => {},
  },
};

/** 重新寄送中：按鈕 disabled，不送 GA 事件。 */
export const Resending: Story = {
  args: {
    isResending: true,
    onResendEmail: () => {},
    onNavigateHome: () => {},
  },
};
