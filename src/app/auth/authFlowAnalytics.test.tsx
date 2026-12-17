import { render, screen } from '@testing-library/react';
import { useForm } from 'react-hook-form';
import { beforeEach, describe, expect, it, vi } from 'vitest';

import { getAnalyticsClickPayloadFromElement } from '@/lib/analytics';

/**
 * X-Tracker #1035: verify-email and password flow clicks. Only clicks are
 * recorded; reset / resend outcomes are not GA events (#950).
 */

const state = { isSubmitting: false, isResending: false };

vi.mock('next/navigation', () => ({
  useRouter: () => ({ push: vi.fn() }),
  useSearchParams: () => new URLSearchParams('token=secret-token'),
}));

vi.mock('@/hooks/auth/usePasswordForgotForm', () => ({
  default: function usePasswordForgotFormMock() {
    return {
      form: useForm({ defaultValues: { email: '' } }),
      isSubmitting: state.isSubmitting,
      onSubmit: vi.fn(),
    };
  },
}));

vi.mock('@/hooks/auth/usePasswordResetForm', () => ({
  default: function usePasswordResetFormMock() {
    return {
      form: useForm({ defaultValues: { password: '', confirm_password: '' } }),
      isSubmitting: state.isSubmitting,
      onSubmit: vi.fn(),
    };
  },
}));

vi.mock('@/hooks/auth/usePasswordResend', () => ({
  default: () => ({
    email: 'someone@example.com',
    isResending: state.isResending,
    handleResend: vi.fn(),
    handleChangeEmail: vi.fn(),
  }),
}));

import EmailVerifiedPresentation from './email-verified/ui';
import EmailVerificationPage from './email-verify/ui';
import PasswordForgotPage from './password-forgot/page';
import PasswordForgotSuccessPage from './password-forgot-success/page';
import PasswordResetPage from './password-reset/page';

const payloadOfButton = (name: string) =>
  getAnalyticsClickPayloadFromElement(screen.getByRole('button', { name }));

describe('auth flow analytics (X-Tracker #1035)', () => {
  beforeEach(() => {
    state.isSubmitting = false;
    state.isResending = false;
  });

  it('email verify page: 點此重新寄送 sends email_verify_resend', () => {
    render(
      <EmailVerificationPage onResendEmail={vi.fn()} onNavigateHome={vi.fn()} />
    );
    expect(payloadOfButton('點此重新寄送')).toEqual({
      buttonId: 'email_verify_resend',
      feature: 'auth',
      location: 'email_verify',
    });
  });

  it('email verify page: nothing while resending', () => {
    render(
      <EmailVerificationPage
        isResending
        onResendEmail={vi.fn()}
        onNavigateHome={vi.fn()}
      />
    );
    expect(payloadOfButton('重新寄送中...')).toBeNull();
  });

  it.each([
    ['success', 'email_verified_setup_profile'],
    ['failure', 'email_verified_retry'],
  ] as const)(
    'email verified page (%s): main button sends %s',
    (outcome, buttonId) => {
      render(
        <EmailVerifiedPresentation
          icon="/icon.svg"
          title="t"
          content="c"
          btnContent="主按鈕"
          outcome={outcome}
          onSetProfile={vi.fn()}
        />
      );
      expect(payloadOfButton('主按鈕')).toEqual({
        buttonId,
        feature: 'auth',
        location: 'email_verified',
      });
    }
  );

  it('password forgot: 送出 sends password_forgot_submit_click', () => {
    render(<PasswordForgotPage />);
    expect(payloadOfButton('送出')).toEqual({
      buttonId: 'password_forgot_submit_click',
      feature: 'auth',
      location: 'password_forgot',
    });
  });

  it('password forgot: nothing while submitting', () => {
    state.isSubmitting = true;
    render(<PasswordForgotPage />);
    expect(payloadOfButton('處理中...')).toBeNull();
  });

  it('password forgot success: 重新寄送 and 更換信箱 carry only fixed ids, no form values', () => {
    render(<PasswordForgotSuccessPage />);
    expect(payloadOfButton('重新寄送')).toEqual({
      buttonId: 'password_forgot_resend',
      feature: 'auth',
      location: 'password_forgot_success',
    });
    expect(payloadOfButton('更換信箱')).toEqual({
      buttonId: 'password_forgot_change_email',
      feature: 'auth',
      location: 'password_forgot_success',
    });
  });

  it('password forgot success: 重新寄送 sends nothing while resending', () => {
    state.isResending = true;
    render(<PasswordForgotSuccessPage />);
    expect(payloadOfButton('寄送中...')).toBeNull();
  });

  it('password reset: 更改密碼 sends password_reset_submit_click with no token param (URL cleaning is covered in analytics.test.ts)', () => {
    render(<PasswordResetPage />);
    expect(payloadOfButton('更改密碼')).toEqual({
      buttonId: 'password_reset_submit_click',
      feature: 'auth',
      location: 'password_reset',
    });
  });

  it('password reset: nothing while submitting', () => {
    state.isSubmitting = true;
    render(<PasswordResetPage />);
    expect(payloadOfButton('處理中...')).toBeNull();
  });
});
