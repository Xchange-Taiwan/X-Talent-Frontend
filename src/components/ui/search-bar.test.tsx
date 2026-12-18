import { act, fireEvent, render, screen } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';

vi.mock('@/lib/analytics', async (importOriginal) => ({
  ...(await importOriginal<typeof import('@/lib/analytics')>()),
  trackEvent: vi.fn(),
  trackButtonClick: vi.fn(),
}));

import { trackButtonClick } from '@/lib/analytics';

import SearchBar from './search-bar';

describe('SearchBar search button (#1010)', () => {
  it('is the shared primary while idle and busy (disabled + aria-busy) while searching', async () => {
    let finish: () => void = () => {};
    const onSearch = vi.fn(
      () => new Promise<void>((resolve) => (finish = resolve))
    );
    render(<SearchBar onSearch={onSearch} defaultValue="前端" />);

    const button = screen.getByRole('button', { name: '搜尋' });
    expect(button).toBeEnabled();
    expect(button).not.toHaveAttribute('aria-busy');
    expect(button).toHaveClass('bg-action-primary', 'text-text-white');

    await act(async () => {
      fireEvent.click(button);
    });
    expect(onSearch).toHaveBeenCalledWith('前端');
    expect(button).toBeDisabled();
    expect(button).toHaveAttribute('aria-busy', 'true');
    expect(button).toHaveClass('aria-busy:disabled:bg-action-primary');

    await act(async () => {
      finish();
    });
    expect(button).toBeEnabled();
    expect(button).not.toHaveAttribute('aria-busy');
  });
});

describe('SearchBar container focus ring (#1010)', () => {
  it('draws one brand-700 ring around the bar while its input has keyboard focus, with no white offset band', () => {
    render(<SearchBar onSearch={vi.fn()} />);
    const container = screen.getAllByRole('textbox', { name: '搜尋' })[0]
      .parentElement as HTMLElement;

    // One class per assertion: a negated multi-class toHaveClass only fails
    // when every class is present.
    expect(container).toHaveClass('has-[input:focus-visible]:ring-2');
    expect(container).toHaveClass('has-[input:focus-visible]:ring-offset-0');
    expect(container).toHaveClass('has-[input:focus-visible]:ring-brand-700');
    expect(container).not.toHaveClass(
      'has-[input:focus-visible]:ring-offset-2'
    );
    expect(container).not.toHaveClass('has-[input:focus-visible]:ring-ring');
  });
});

describe('SearchBar analyticsClick (X-Tracker #1039)', () => {
  const CLICK = {
    buttonId: 'mentor_pool_search_submit',
    feature: 'mentor_pool',
    location: 'search_bar',
  } as const;

  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('sends nothing when no analyticsClick is passed', async () => {
    const onSearch = vi.fn(async () => {});
    render(<SearchBar onSearch={onSearch} defaultValue="前端" />);
    const [input] = screen.getAllByRole('textbox', { name: '搜尋' });
    await act(async () => {
      fireEvent.click(screen.getByRole('button', { name: '搜尋' }));
    });
    await act(async () => {
      fireEvent.keyDown(input, { key: 'Enter' });
    });
    expect(onSearch).toHaveBeenCalledTimes(2);
    expect(trackButtonClick).not.toHaveBeenCalled();
  });

  it('a click on the disabled (busy) search button sends nothing more', async () => {
    let finish: () => void = () => {};
    const onSearch = vi.fn(
      () => new Promise<void>((resolve) => (finish = resolve))
    );
    render(
      <SearchBar
        onSearch={onSearch}
        defaultValue="前端"
        analyticsClick={CLICK}
      />
    );
    const button = screen.getByRole('button', { name: '搜尋' });
    await act(async () => {
      fireEvent.click(button);
    });
    expect(button).toBeDisabled();
    expect(trackButtonClick).toHaveBeenCalledTimes(1);

    await act(async () => {
      fireEvent.click(button);
    });
    expect(trackButtonClick).toHaveBeenCalledTimes(1);
    expect(onSearch).toHaveBeenCalledTimes(1);

    await act(async () => {
      finish();
    });
  });

  it('sends only buttonId, feature and location, even if the caller passes more', async () => {
    const widened = {
      ...CLICK,
      metadata: { keyword: '王小明' },
    } as unknown as typeof CLICK;
    render(
      <SearchBar
        onSearch={vi.fn(async () => {})}
        defaultValue="王小明"
        analyticsClick={widened}
      />
    );
    await act(async () => {
      fireEvent.click(screen.getByRole('button', { name: '搜尋' }));
    });
    expect(trackButtonClick).toHaveBeenCalledTimes(1);
    expect(vi.mocked(trackButtonClick).mock.calls[0][0]).toStrictEqual(CLICK);
  });
});
