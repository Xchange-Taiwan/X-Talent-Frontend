import { render, screen } from '@testing-library/react';
import { useForm } from 'react-hook-form';
import { describe, expect, it } from 'vitest';

import AuthButton from '@/components/auth/AuthButton';
import AuthLink from '@/components/auth/AuthLink';
import ForgotPasswordLink from '@/components/auth/signin/ForgotPasswordLink';
import SignInForm from '@/components/auth/signin/SignInForm';
import SignUpForm from '@/components/auth/signup/SignUpForm';
import { getAnalyticsClickPayloadFromElement } from '@/lib/analytics';

/**
 * X-Tracker #1035: sign-in / sign-up form clicks. Results (login, sign_up)
 * stay as the existing success events; these are click counts only (#950).
 */

function SignInHarness() {
  const form = useForm({ defaultValues: { email: '', password: '' } });
  return (
    <SignInForm form={form} isSubmitting={false} onSubmit={async () => {}} />
  );
}

function SignUpHarness() {
  const form = useForm({
    defaultValues: {
      email: '',
      password: '',
      confirm_password: '',
      hasReadTermsOfService: false,
    },
  });
  return (
    <SignUpForm
      // The test only needs the rendered buttons, not schema typing.
      form={form as never}
      isSubmitting={false}
      onSubmit={async () => {}}
    />
  );
}

describe('auth form analytics (X-Tracker #1035)', () => {
  it('AuthButton sends the id and location the caller passes in', () => {
    render(
      <AuthButton
        isSubmitting={false}
        analyticsId="signin_submit_click"
        analyticsLocation="signin_form"
      >
        登入
      </AuthButton>
    );
    expect(
      getAnalyticsClickPayloadFromElement(
        screen.getByRole('button', { name: '登入' })
      )
    ).toEqual({
      buttonId: 'signin_submit_click',
      feature: 'auth',
      location: 'signin_form',
    });
  });

  it('AuthButton sends nothing while submitting (disabled)', () => {
    render(
      <AuthButton
        isSubmitting
        analyticsId="signin_submit_click"
        analyticsLocation="signin_form"
      >
        登入
      </AuthButton>
    );
    expect(
      getAnalyticsClickPayloadFromElement(screen.getByRole('button'))
    ).toBeNull();
  });

  it('AuthButton without an id stays untracked', () => {
    render(<AuthButton isSubmitting={false}>登入</AuthButton>);
    expect(
      getAnalyticsClickPayloadFromElement(screen.getByRole('button'))
    ).toBeNull();
  });

  it('AuthLink sends the id, location and the link destination', () => {
    render(
      <AuthLink
        text="註冊 X-Talent"
        href="/auth/signup"
        analyticsId="signin_to_signup_link"
        analyticsLocation="signin_form"
      />
    );
    expect(
      getAnalyticsClickPayloadFromElement(
        screen.getByRole('link', { name: '註冊 X-Talent' })
      )
    ).toEqual({
      buttonId: 'signin_to_signup_link',
      feature: 'auth',
      location: 'signin_form',
      destination: '/auth/signup',
    });
  });

  it('AuthLink without an id stays untracked', () => {
    render(<AuthLink text="登入" href="/auth/signin" />);
    expect(
      getAnalyticsClickPayloadFromElement(
        screen.getByRole('link', { name: '登入' })
      )
    ).toBeNull();
  });

  it('ForgotPasswordLink sends signin_forgot_password_link', () => {
    render(<ForgotPasswordLink />);
    expect(
      getAnalyticsClickPayloadFromElement(
        screen.getByRole('link', { name: '忘記密碼' })
      )
    ).toEqual({
      buttonId: 'signin_forgot_password_link',
      feature: 'auth',
      location: 'signin_form',
      destination: '/auth/password-forgot',
    });
  });

  it('SignInForm wires signin_submit_click and signin_to_signup_link', () => {
    render(<SignInHarness />);
    expect(
      getAnalyticsClickPayloadFromElement(
        screen.getByRole('button', { name: '登入' })
      )
    ).toEqual({
      buttonId: 'signin_submit_click',
      feature: 'auth',
      location: 'signin_form',
    });
    expect(
      getAnalyticsClickPayloadFromElement(
        screen.getByRole('link', { name: '註冊 X-Talent' })
      )
    ).toEqual({
      buttonId: 'signin_to_signup_link',
      feature: 'auth',
      location: 'signin_form',
      destination: '/auth/signup',
    });
  });

  it('SignUpForm wires signup_submit_click and signup_to_signin_link', () => {
    render(<SignUpHarness />);
    expect(
      getAnalyticsClickPayloadFromElement(
        screen.getByRole('button', { name: '註冊' })
      )
    ).toEqual({
      buttonId: 'signup_submit_click',
      feature: 'auth',
      location: 'signup_form',
    });
    expect(
      getAnalyticsClickPayloadFromElement(
        screen.getByRole('link', { name: '登入 X-Talent' })
      )
    ).toEqual({
      buttonId: 'signup_to_signin_link',
      feature: 'auth',
      location: 'signup_form',
      destination: '/auth/signin',
    });
  });
});
