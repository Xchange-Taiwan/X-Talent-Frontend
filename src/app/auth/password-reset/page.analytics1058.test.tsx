import { render, screen } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';

vi.mock('next/navigation', async () => {
  const { navigationMockFactory } = await import('@/test/mocks/navigation');
  return navigationMockFactory();
});

import { getAnalyticsClickPayloadFromElement } from '@/lib/analytics';
import { SIGNIN_HREF } from '@/lib/routes';

import Page from './page';

// X-Tracker #1058: the exit from the password reset request page (M2-9).

describe('password reset page analytics (#1058)', () => {
  it('tags 返回登入頁 and carries its destination', () => {
    render(<Page />);
    expect(
      getAnalyticsClickPayloadFromElement(
        screen.getByRole('link', { name: '返回登入頁' })
      )
    ).toMatchObject({
      buttonId: 'password_reset_back_to_signin',
      location: 'password_reset',
      feature: 'auth',
      destination: SIGNIN_HREF,
    });
  });
});
