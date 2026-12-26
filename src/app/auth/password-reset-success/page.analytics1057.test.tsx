import { render, screen } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';

vi.mock('next/navigation', async () => {
  const { navigationMockFactory } = await import('@/test/mocks/navigation');
  return navigationMockFactory();
});

vi.mock('next/image', () => ({
  default: ({ src, alt }: { src: string | { src: string }; alt: string }) => (
    // eslint-disable-next-line @next/next/no-img-element
    <img src={typeof src === 'string' ? src : src.src} alt={alt} />
  ),
}));

import { getAnalyticsClickPayloadFromElement } from '@/lib/analytics';
import { HOME_HREF } from '@/lib/routes';

import Page from './page';

// X-Tracker #1057: the last step of the password reset flow is tracked.

describe('password reset success page analytics (#1057)', () => {
  it('tags 前往登入', () => {
    render(<Page />);
    expect(
      getAnalyticsClickPayloadFromElement(
        screen.getByRole('button', { name: '前往登入' })
      )
    ).toMatchObject({
      buttonId: 'password_reset_success_signin',
      location: 'password_reset_success',
      feature: 'auth',
    });
  });

  it('tags 回首頁 and carries its destination', () => {
    render(<Page />);
    expect(
      getAnalyticsClickPayloadFromElement(
        screen.getByRole('link', { name: '回首頁' })
      )
    ).toMatchObject({
      buttonId: 'password_reset_success_home',
      location: 'password_reset_success',
      feature: 'auth',
      destination: HOME_HREF,
    });
  });
});
