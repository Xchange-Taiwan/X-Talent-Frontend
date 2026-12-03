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
