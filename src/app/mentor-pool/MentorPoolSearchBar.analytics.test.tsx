import { act, fireEvent, render, screen } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';

const { mockSetSearchQuery } = vi.hoisted(() => ({
  mockSetSearchQuery: vi.fn(),
}));

vi.mock('@/hooks/useMentorPoolFilters', () => ({
  useMentorPoolSearchQuery: () => ({
    searchQuery: '',
    setSearchQuery: mockSetSearchQuery,
  }),
}));

vi.mock('@/lib/analytics', async (importOriginal) => ({
  ...(await importOriginal<typeof import('@/lib/analytics')>()),
  trackEvent: vi.fn(),
  trackButtonClick: vi.fn(),
}));

import {
  getAnalyticsClickPayloadFromElement,
  trackButtonClick,
} from '@/lib/analytics';

import MentorPoolSearchBar from './MentorPoolSearchBar';

const SEARCH_CLICK = {
  buttonId: 'mentor_pool_search_submit',
  feature: 'mentor_pool',
  location: 'search_bar',
};

/**
 * X-Tracker #1039: one mentor_pool_search_submit per search intent, from the
 * button or Enter. The keyword never goes to GA; results stay on view_search_results.
 */
describe('MentorPoolSearchBar GA search click (X-Tracker #1039)', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  const typeQuery = (value: string) => {
    for (const input of screen.getAllByRole('textbox', { name: '搜尋' })) {
      fireEvent.change(input, { target: { value } });
    }
  };

  it('clicking 搜尋 sends exactly one click with no keyword', async () => {
    render(<MentorPoolSearchBar />);
    typeQuery('前端工程師 王小明');
    await act(async () => {
      fireEvent.click(screen.getByRole('button', { name: '搜尋' }));
    });
    expect(mockSetSearchQuery).toHaveBeenCalledWith('前端工程師 王小明');
    expect(trackButtonClick).toHaveBeenCalledTimes(1);
    expect(trackButtonClick).toHaveBeenCalledWith(SEARCH_CLICK);
  });

  it('Enter in the search box sends the same single click', async () => {
    render(<MentorPoolSearchBar />);
    typeQuery('PM');
    const [input] = screen.getAllByRole('textbox', { name: '搜尋' });
    await act(async () => {
      fireEvent.keyDown(input, { key: 'Enter' });
    });
    expect(mockSetSearchQuery).toHaveBeenCalledTimes(1);
    expect(mockSetSearchQuery).toHaveBeenCalledWith('PM');
    expect(trackButtonClick).toHaveBeenCalledTimes(1);
    expect(trackButtonClick).toHaveBeenCalledWith(SEARCH_CLICK);
  });

  it('other keys send nothing', async () => {
    render(<MentorPoolSearchBar />);
    const [input] = screen.getAllByRole('textbox', { name: '搜尋' });
    await act(async () => {
      fireEvent.keyDown(input, { key: 'a' });
    });
    expect(trackButtonClick).not.toHaveBeenCalled();
  });

  it('the button carries no declarative id, so a click is not counted twice', () => {
    render(<MentorPoolSearchBar />);
    expect(
      getAnalyticsClickPayloadFromElement(
        screen.getByRole('button', { name: '搜尋' })
      )
    ).toBeNull();
  });

  it('a tracking failure does not block the search', async () => {
    vi.mocked(trackButtonClick).mockImplementationOnce(() => {
      throw new Error('gtag down');
    });
    render(<MentorPoolSearchBar />);
    typeQuery('UX');
    await act(async () => {
      fireEvent.click(screen.getByRole('button', { name: '搜尋' }));
    });
    expect(trackButtonClick).toHaveBeenCalledTimes(1);
    expect(mockSetSearchQuery).toHaveBeenCalledWith('UX');
  });

  it('an empty search still counts one click', async () => {
    render(<MentorPoolSearchBar />);
    await act(async () => {
      fireEvent.click(screen.getByRole('button', { name: '搜尋' }));
    });
    expect(mockSetSearchQuery).toHaveBeenCalledWith('');
    expect(trackButtonClick).toHaveBeenCalledTimes(1);
    expect(trackButtonClick).toHaveBeenCalledWith(SEARCH_CLICK);
  });

  it('a held-down Enter (key auto-repeat) counts once but still searches as before', async () => {
    render(<MentorPoolSearchBar />);
    typeQuery('PM');
    const [input] = screen.getAllByRole('textbox', { name: '搜尋' });
    await act(async () => {
      fireEvent.keyDown(input, { key: 'Enter' });
    });
    await act(async () => {
      fireEvent.keyDown(input, { key: 'Enter', repeat: true });
    });
    expect(trackButtonClick).toHaveBeenCalledTimes(1);
    expect(mockSetSearchQuery).toHaveBeenCalledTimes(2);
  });

  // Since #1046 an IME-confirm Enter runs no search either.
  it('Enter that confirms an IME candidate is not counted (and runs no search, #1046)', async () => {
    render(<MentorPoolSearchBar />);
    typeQuery('ㄑㄧㄢ');
    const [input] = screen.getAllByRole('textbox', { name: '搜尋' });
    await act(async () => {
      fireEvent.keyDown(input, { key: 'Enter', isComposing: true });
    });
    await act(async () => {
      // Safari: isComposing is false but keyCode is 229 on that keydown.
      fireEvent.keyDown(input, { key: 'Enter', keyCode: 229 });
    });
    expect(trackButtonClick).not.toHaveBeenCalled();
    expect(mockSetSearchQuery).not.toHaveBeenCalled();
  });

  it('two separate clicks count twice (a click count, not a search count)', async () => {
    render(<MentorPoolSearchBar />);
    typeQuery('PM');
    const button = screen.getByRole('button', { name: '搜尋' });
    await act(async () => {
      fireEvent.click(button);
    });
    await act(async () => {
      fireEvent.click(button);
    });
    expect(trackButtonClick).toHaveBeenCalledTimes(2);
  });
});
