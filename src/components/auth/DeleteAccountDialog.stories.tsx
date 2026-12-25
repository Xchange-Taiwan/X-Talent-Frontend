import { zodResolver } from '@hookform/resolvers/zod';
import type { Meta, StoryObj } from '@storybook/nextjs';
import React from 'react';
import { useForm } from 'react-hook-form';
import { z } from 'zod';

import { DeleteAccountMode } from '@/hooks/auth/useDeleteAccountForm';
import { DeleteAccountXCSchema } from '@/schemas/auth';

import { DeleteAccountDialogView } from './DeleteAccountDialog';

const meta: Meta<typeof DeleteAccountDialogView> = {
  title: '業務模組元件/會員驗證(Auth)/DeleteAccountDialog',
  component: DeleteAccountDialogView,
  tags: ['autodocs'],
};

export default meta;
type Story = StoryObj<typeof DeleteAccountDialogView>;

interface DialogWrapperProps {
  mode: DeleteAccountMode;
  isSubmitting?: boolean;
  blockedByReservations?: boolean;
}

const DialogWrapper = ({
  mode,
  isSubmitting = false,
  blockedByReservations = false,
}: DialogWrapperProps) => {
  const xcForm = useForm<z.infer<typeof DeleteAccountXCSchema>>({
    resolver: zodResolver(DeleteAccountXCSchema),
    defaultValues: { email: 'talent@xchange.tw', password: '' },
  });

  return (
    <DeleteAccountDialogView
      open={true}
      onOpenChange={() => {}}
      mode={mode}
      xcForm={xcForm}
      isSubmitting={isSubmitting}
      blockedByReservations={blockedByReservations}
      onSubmitXC={async (values) => {
        alert(`Submit: ${JSON.stringify(values)}`);
      }}
      initiateGoogleReauth={async () => {
        alert('Initiate Google reauth');
      }}
    />
  );
};

/**
 * Email 帳號。GA（X-Tracker #1034）：「確認刪除帳號」送 `delete_account_confirm`、
 * 「取消」送 `delete_account_cancel`（`button_location=delete_account_dialog`）。
 * 不帶 Email 或密碼；刪除數以資料庫為準（#950）。
 */
export const PasswordDelete: Story = {
  render: () => <DialogWrapper mode="xc" />,
};

/** 處理中：兩顆按鈕 disabled，不送 GA 事件。 */
export const PasswordDeleteSubmitting: Story = {
  render: () => <DialogWrapper mode="xc" isSubmitting={true} />,
};

/**
 * Google 帳號。GA（X-Tracker #1034）：「前往 Google 驗證並刪除帳號」送
 * `delete_account_google_reauth`、「取消」送 `delete_account_cancel`。
 */
export const GoogleDelete: Story = {
  render: () => <DialogWrapper mode="google" />,
};

/** 處理中：兩顆按鈕 disabled，不送 GA 事件。 */
export const GoogleDeleteSubmitting: Story = {
  render: () => <DialogWrapper mode="google" isSubmitting={true} />,
};

/** 「前往預約管理」是對照表 P2，本期不追蹤。 */
export const BlockedByReservations: Story = {
  render: () => <DialogWrapper mode="xc" blockedByReservations={true} />,
};
