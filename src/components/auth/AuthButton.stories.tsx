import type { Meta, StoryObj } from '@storybook/nextjs';

import AuthButton from './AuthButton';

const meta: Meta<typeof AuthButton> = {
  title: '業務模組元件/會員驗證(Auth)/AuthButton',
  component: AuthButton,
  tags: ['autodocs'],
  argTypes: {
    isSubmitting: {
      control: 'boolean',
      description: '表單是否正在提交中',
    },
  },
};

export default meta;
type Story = StoryObj<typeof AuthButton>;

/**
 * GA（X-Tracker #1035）：`button_id`／`button_location` 由使用端傳入，
 * 登入表單送 `signin_submit_click`（`signin_form`），註冊表單送 `signup_submit_click`（`signup_form`）。
 */
export const Default: Story = {
  args: {
    isSubmitting: false,
    children: '登入',
    analyticsId: 'signin_submit_click',
    analyticsLocation: 'signin_form',
  },
};

/** 送出中：disabled，不送 GA 事件。 */
export const Submitting: Story = {
  args: {
    isSubmitting: true,
    children: '登入',
  },
};
