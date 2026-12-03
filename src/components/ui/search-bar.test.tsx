import { act, fireEvent, render, screen } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';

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
