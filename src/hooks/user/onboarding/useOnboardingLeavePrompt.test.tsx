import {
  act,
  fireEvent,
  render,
  renderHook,
  screen,
} from '@testing-library/react';
import React from 'react';
import { beforeEach, describe, expect, it, vi } from 'vitest';

/** Records the links that were really followed (the replayed click). */
const mockPush = vi.fn();
const follow = (event: React.MouseEvent<HTMLAnchorElement>) => {
  event.preventDefault();
  mockPush(event.currentTarget.getAttribute('href'));
};

import { useOnboardingLeavePrompt } from './useOnboardingLeavePrompt';

function Page({ enabled }: { enabled: boolean }) {
  const prompt = useOnboardingLeavePrompt(enabled);
  return (
    <div>
      <a href="/mentors?tab=1#top" onClick={follow}>
        mentors
      </a>
      <a href="#section" onClick={follow}>
        hash
      </a>
      <a href="/auth/onboarding" onClick={follow}>
        same page
      </a>
      <a href="/files/a.pdf" download onClick={follow}>
        download
      </a>
      <a href="https://example.com/x" onClick={follow}>
        external
      </a>
      <a href="//example.com/x" onClick={follow}>
        protocol relative
      </a>
      <a href="/about" target="_blank" onClick={follow}>
        blank
      </a>
      <a href="/about" target="_self" onClick={follow}>
        self
      </a>
      <span data-testid="state">{prompt.isOpen ? 'open' : 'closed'}</span>
      <button type="button" onClick={prompt.stay}>
        stay
      </button>
      <button type="button" onClick={prompt.leave}>
        leave
      </button>
      <button
        type="button"
        onClick={() => prompt.guardNavigate(() => mockPush('/guarded'))}
      >
        guarded
      </button>
    </div>
  );
}

const state = () => screen.getByTestId('state').textContent;

describe('useOnboardingLeavePrompt (#1022)', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    window.history.pushState({}, '', '/auth/onboarding');
  });

  it('holds back a same-origin link click and replays it on leave, keeping the search and hash', () => {
    render(<Page enabled />);
    const link = screen.getByText('mentors');
    const notPrevented = fireEvent.click(link);
    expect(notPrevented).toBe(false);
    expect(state()).toBe('open');
    expect(mockPush).not.toHaveBeenCalled();

    fireEvent.click(screen.getByText('leave'));
    // The same link is followed once, without asking again.
    expect(mockPush).toHaveBeenCalledTimes(1);
    expect(mockPush).toHaveBeenCalledWith('/mentors?tab=1#top');
    expect(state()).toBe('closed');
  });

  it('stay closes the prompt and drops the held link', () => {
    render(<Page enabled />);
    fireEvent.click(screen.getByText('mentors'));
    fireEvent.click(screen.getByText('stay'));
    expect(state()).toBe('closed');
    fireEvent.click(screen.getByText('leave'));
    expect(mockPush).not.toHaveBeenCalled();
  });

  it.each([
    ['a #hash link', 'hash'],
    ['a link to the page the user is on', 'same page'],
    ['a download link', 'download'],
    ['an external link', 'external'],
    ['a protocol-relative external link', 'protocol relative'],
    ['a new-tab link', 'blank'],
  ])('does not intercept %s', (_label, text) => {
    render(<Page enabled />);
    fireEvent.click(screen.getByText(text));
    expect(state()).toBe('closed');
  });

  it('intercepts target="_self"', () => {
    render(<Page enabled />);
    fireEvent.click(screen.getByText('self'));
    expect(state()).toBe('open');
  });

  it.each([
    ['ctrl', { ctrlKey: true }],
    ['meta', { metaKey: true }],
    ['shift', { shiftKey: true }],
    ['alt', { altKey: true }],
    ['a middle click', { button: 1 }],
  ])('does not intercept %s clicks', (_label, init) => {
    render(<Page enabled />);
    fireEvent.click(screen.getByText('mentors'), init);
    expect(state()).toBe('closed');
  });

  it('does nothing while disabled, and guardNavigate runs at once', () => {
    render(<Page enabled={false} />);
    fireEvent.click(screen.getByText('mentors'));
    expect(state()).toBe('closed');
    // The click went straight through to the link.
    expect(mockPush).toHaveBeenCalledWith('/mentors?tab=1#top');
    mockPush.mockClear();

    fireEvent.click(screen.getByText('guarded'));
    expect(mockPush).toHaveBeenCalledWith('/guarded');
  });

  it('guardNavigate asks first while enabled', () => {
    render(<Page enabled />);
    fireEvent.click(screen.getByText('guarded'));
    expect(state()).toBe('open');
    expect(mockPush).not.toHaveBeenCalled();
    fireEvent.click(screen.getByText('leave'));
    expect(mockPush).toHaveBeenCalledWith('/guarded');
  });

  it('does not register a beforeunload or popstate listener', () => {
    const add = vi.spyOn(window, 'addEventListener');
    render(<Page enabled />);
    const types = add.mock.calls.map(([type]) => type);
    expect(types).not.toContain('beforeunload');
    expect(types).not.toContain('popstate');
    add.mockRestore();
  });

  it('closes an open prompt when the guard turns off', () => {
    const { result, rerender } = renderHook(
      ({ enabled }) => useOnboardingLeavePrompt(enabled),
      { initialProps: { enabled: true } }
    );
    act(() => result.current.guardNavigate(() => undefined));
    expect(result.current.isOpen).toBe(true);
    rerender({ enabled: false });
    expect(result.current.isOpen).toBe(false);
  });
});
