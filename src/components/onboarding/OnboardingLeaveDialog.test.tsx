import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import React from 'react';
import { describe, expect, it, vi } from 'vitest';

import { getAnalyticsClickPayloadFromElement } from '@/lib/analytics';

import { OnboardingLeaveDialog } from './OnboardingLeaveDialog';

function setup(open = true) {
  const onStay = vi.fn();
  const onLeave = vi.fn();
  const user = userEvent.setup();
  render(
    <OnboardingLeaveDialog open={open} onStay={onStay} onLeave={onLeave} />
  );
  return { onStay, onLeave, user };
}

describe('OnboardingLeaveDialog (#1022)', () => {
  it('renders nothing while closed', () => {
    setup(false);
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
  });

  it('uses the prototype copy: title, body, two buttons and a close ×', () => {
    setup();
    const dialog = screen.getByRole('dialog', { name: '離開資料建立' });
    expect(dialog).toHaveAccessibleDescription('已填寫的資料會保留');
    expect(screen.getByRole('button', { name: '繼續填寫' })).toBeVisible();
    expect(screen.getByRole('button', { name: '離開' })).toBeVisible();
    expect(screen.getByRole('button', { name: '關閉' })).toBeVisible();
  });

  it('follows the prototype sizes: 440px, 16px radius, 22px title, 44px buttons', () => {
    setup();
    const dialog = screen.getByRole('dialog');
    expect(dialog.className).toContain('max-w-[440px]');
    expect(dialog.className).toContain('rounded-2xl');
    expect(dialog.className).toContain('shadow-onboarding-dialog');
    expect(screen.getByText('離開資料建立').className).toContain('text-22');
    expect(screen.getByRole('button', { name: '離開' }).className).toContain(
      'h-11'
    );
    expect(
      screen.getByRole('button', { name: '繼續填寫' }).className
    ).toContain('h-11');
  });

  it('離開 calls onLeave only', async () => {
    const { onStay, onLeave, user } = setup();
    await user.click(screen.getByRole('button', { name: '離開' }));
    expect(onLeave).toHaveBeenCalledTimes(1);
    expect(onStay).not.toHaveBeenCalled();
  });

  it.each([
    [
      '繼續填寫',
      (u: ReturnType<typeof userEvent.setup>) =>
        u.click(screen.getByRole('button', { name: '繼續填寫' })),
    ],
    [
      '×',
      (u: ReturnType<typeof userEvent.setup>) =>
        u.click(screen.getByRole('button', { name: '關閉' })),
    ],
    ['Esc', (u: ReturnType<typeof userEvent.setup>) => u.keyboard('{Escape}')],
  ])('%s calls onStay only', async (_label, act_) => {
    const { onStay, onLeave, user } = setup();
    await act_(user);
    expect(onStay).toHaveBeenCalledTimes(1);
    expect(onLeave).not.toHaveBeenCalled();
  });

  it('focuses 繼續填寫 first and cycles Tab 繼續填寫 → 離開 → × inside the dialog', async () => {
    const { user } = setup();
    expect(screen.getByRole('button', { name: '繼續填寫' })).toHaveFocus();
    await user.tab();
    expect(screen.getByRole('button', { name: '離開' })).toHaveFocus();
    await user.tab();
    expect(screen.getByRole('button', { name: '關閉' })).toHaveFocus();
    await user.tab();
    expect(screen.getByRole('button', { name: '繼續填寫' })).toHaveFocus();
  });
});

describe('OnboardingLeaveDialog analytics (#1057)', () => {
  it('tags 繼續填寫 and 離開 for the click delegation', () => {
    setup();
    expect(
      getAnalyticsClickPayloadFromElement(
        screen.getByRole('button', { name: '繼續填寫' })
      )
    ).toMatchObject({
      buttonId: 'onboarding_leave_stay',
      location: 'onboarding_leave_dialog',
      feature: 'onboarding',
    });
    expect(
      getAnalyticsClickPayloadFromElement(
        screen.getByRole('button', { name: '離開' })
      )
    ).toMatchObject({
      buttonId: 'onboarding_leave_confirm',
      location: 'onboarding_leave_dialog',
      feature: 'onboarding',
    });
  });

  it('leaves the close × untracked', () => {
    setup();
    expect(screen.getByRole('button', { name: '關閉' })).not.toHaveAttribute(
      'data-analytics-click'
    );
  });
});
