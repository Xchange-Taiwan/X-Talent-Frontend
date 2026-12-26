import { fireEvent, render, screen } from '@testing-library/react';
import { fromPartial } from '@total-typescript/shoehorn';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { type SessionContextValue, useSession } from 'next-auth/react';
import React from 'react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import PageViewTracker from '@/components/PageViewTracker';
import { resetAnalyticsUserState } from '@/lib/analytics';
import {
  isClickTrackingSuppressed,
  replayClickWithoutTracking,
} from '@/lib/analyticsClickReplay';

import { useOnboardingLeavePrompt } from './useOnboardingLeavePrompt';

vi.mock('next/navigation', () => ({
  usePathname: vi.fn(),
}));

vi.mock('next-auth/react', () => ({
  useSession: vi.fn(),
}));

vi.mock('@sentry/nextjs', () => ({
  setUser: vi.fn(),
  setTag: vi.fn(),
}));

// X-Tracker #1045: 離開 replays the held-back link click so the link behaves
// as it would have; that replay must not be counted as a second GA click.

const followed = vi.fn();

function Wizard({ enabled = true }: { enabled?: boolean }) {
  const prompt = useOnboardingLeavePrompt(enabled);
  return (
    <div>
      <PageViewTracker />
      <a
        href="/mentor-pool"
        data-analytics-click="header_nav_mentor_pool"
        data-analytics-location="header"
        onClick={(event) => {
          event.preventDefault();
          followed(event.currentTarget.getAttribute('href'));
        }}
      >
        <span>找導師</span>
      </a>
      <span data-testid="state">{prompt.isOpen ? 'open' : 'closed'}</span>
      <button type="button" onClick={prompt.stay}>
        繼續填寫
      </button>
      <button type="button" onClick={prompt.leave}>
        離開
      </button>
    </div>
  );
}

describe('onboarding leave prompt replay is not double-counted in GA (X-Tracker #1045)', () => {
  let mockGtag: ReturnType<typeof vi.fn<(...args: unknown[]) => void>>;

  function navClicks() {
    return mockGtag.mock.calls.filter(
      ([command, eventName, params]) =>
        command === 'event' &&
        eventName === 'button_click' &&
        (params as { button_id?: string }).button_id ===
          'header_nav_mentor_pool'
    );
  }

  beforeEach(() => {
    resetAnalyticsUserState();
    followed.mockClear();
    mockGtag = vi.fn<(...args: unknown[]) => void>();
    window.gtag = mockGtag;
    window.dataLayer = [];
    window.history.replaceState({}, '', '/auth/onboarding');
    vi.mocked(usePathname).mockReturnValue('/auth/onboarding');
    vi.mocked(useSession).mockReturnValue(
      fromPartial<SessionContextValue>({
        data: null,
        status: 'unauthenticated',
      })
    );
  });

  afterEach(() => {
    resetAnalyticsUserState();
    delete window.gtag;
    delete window.dataLayer;
  });

  it('records the original click once when the prompt opens', () => {
    render(<Wizard />);
    fireEvent.click(screen.getByText('找導師'));
    expect(screen.getByTestId('state').textContent).toBe('open');
    expect(followed).not.toHaveBeenCalled();
    expect(navClicks()).toHaveLength(1);
  });

  it('離開 follows the link without a second button_click', () => {
    render(<Wizard />);
    fireEvent.click(screen.getByText('找導師'));
    fireEvent.click(screen.getByText('離開'));
    expect(followed).toHaveBeenCalledTimes(1);
    expect(followed).toHaveBeenCalledWith('/mentor-pool');
    expect(navClicks()).toHaveLength(1);
  });

  it('繼續填寫 adds no click', () => {
    render(<Wizard />);
    fireEvent.click(screen.getByText('找導師'));
    fireEvent.click(screen.getByText('繼續填寫'));
    expect(followed).not.toHaveBeenCalled();
    expect(navClicks()).toHaveLength(1);
  });

  it('a later real click is counted again', () => {
    render(<Wizard />);
    fireEvent.click(screen.getByText('找導師'));
    fireEvent.click(screen.getByText('離開'));
    fireEvent.click(screen.getByText('找導師'));
    expect(navClicks()).toHaveLength(2);
  });

  it('a click with the guard off is counted once', () => {
    render(<Wizard enabled={false} />);
    fireEvent.click(screen.getByText('找導師'));
    expect(followed).toHaveBeenCalledTimes(1);
    expect(navClicks()).toHaveLength(1);
  });
});

function LinkWizard() {
  const prompt = useOnboardingLeavePrompt(true);
  return (
    <div>
      <PageViewTracker />
      <Link
        href="/mentor-pool"
        prefetch={false}
        data-analytics-click="header_nav_mentor_pool"
        data-analytics-location="header"
        onClick={(event) => {
          event.preventDefault();
          followed(event.currentTarget.getAttribute('href'));
        }}
      >
        <span>找導師</span>
      </Link>
      <button type="button" onClick={prompt.leave}>
        離開
      </button>
    </div>
  );
}

describe('with a real next/link Link (X-Tracker #1045)', () => {
  beforeEach(() => {
    resetAnalyticsUserState();
    followed.mockClear();
    window.gtag = vi.fn<(...args: unknown[]) => void>();
    window.dataLayer = [];
    window.history.replaceState({}, '', '/auth/onboarding');
    vi.mocked(usePathname).mockReturnValue('/auth/onboarding');
    vi.mocked(useSession).mockReturnValue(
      fromPartial<SessionContextValue>({
        data: null,
        status: 'unauthenticated',
      })
    );
  });

  afterEach(() => {
    delete window.gtag;
    delete window.dataLayer;
  });

  it('離開 follows the Link once and records a single button_click', () => {
    render(<LinkWizard />);
    fireEvent.click(screen.getByText('找導師'));
    fireEvent.click(screen.getByText('離開'));
    const gtag = vi.mocked(window.gtag!);
    const clicks = gtag.mock.calls.filter(
      ([command, eventName]) =>
        command === 'event' && eventName === 'button_click'
    );
    expect(followed).toHaveBeenCalledTimes(1);
    expect(clicks).toHaveLength(1);
  });
});

describe('replayClickWithoutTracking (X-Tracker #1045)', () => {
  it('suppresses tracking only during the synchronous replay', () => {
    const seen: boolean[] = [];
    const button = document.createElement('button');
    button.addEventListener('click', () =>
      seen.push(isClickTrackingSuppressed())
    );
    document.body.appendChild(button);

    expect(isClickTrackingSuppressed()).toBe(false);
    replayClickWithoutTracking(button);
    expect(seen).toEqual([true]);
    expect(isClickTrackingSuppressed()).toBe(false);

    button.click();
    expect(seen).toEqual([true, false]);
    button.remove();
  });

  it('clears the flag even if a click handler throws', () => {
    const button = document.createElement('button');
    button.click = () => {
      throw new Error('boom');
    };
    expect(() => replayClickWithoutTracking(button)).toThrow('boom');
    expect(isClickTrackingSuppressed()).toBe(false);
  });
});
