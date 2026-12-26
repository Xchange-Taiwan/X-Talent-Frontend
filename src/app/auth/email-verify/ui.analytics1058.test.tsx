import { render, screen } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';

vi.mock('next/image', () => ({
  default: ({ src, alt }: { src: string | { src: string }; alt: string }) => (
    // eslint-disable-next-line @next/next/no-img-element
    <img src={typeof src === 'string' ? src : src.src} alt={alt} />
  ),
}));

import { getAnalyticsClickPayloadFromElement } from '@/lib/analytics';

import EmailVerificationPage from './ui';

// X-Tracker #1058: the exit from the email verification step (M2-9, F2-E).

describe('email verification page analytics (#1058)', () => {
  it('tags 回首頁', () => {
    render(
      <EmailVerificationPage onResendEmail={vi.fn()} onNavigateHome={vi.fn()} />
    );
    expect(
      getAnalyticsClickPayloadFromElement(
        screen.getByRole('button', { name: '回首頁' })
      )
    ).toMatchObject({
      buttonId: 'email_verify_go_home',
      location: 'email_verify',
      feature: 'auth',
    });
  });
});
