import { render, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';

import NotFoundPage from './not-found';

describe('NotFoundPage actions (#1010)', () => {
  it('返回首頁 is the shared primary Button link', () => {
    render(<NotFoundPage />);
    const home = screen.getByRole('link', { name: '返回首頁' });

    expect(home).toHaveAttribute('href', '/');
    expect(home).toHaveClass(
      'bg-action-primary',
      'text-text-white',
      'rounded-2xl',
      'h-11',
      'focus-visible:ring-2',
      'focus-visible:ring-offset-0'
    );
    expect(home).not.toHaveClass('bg-brand-500');
    expect(home).not.toHaveClass('rounded-lg');
    expect(home).not.toHaveClass('focus-visible:ring-offset-2');
  });

  it('探索導師 is the shared outline Button link', () => {
    render(<NotFoundPage />);
    const explore = screen.getByRole('link', { name: '探索導師' });

    expect(explore).toHaveAttribute('href', '/mentor-pool');
    expect(explore).toHaveClass(
      'border',
      'bg-background-white',
      'rounded-2xl',
      'focus-visible:ring-offset-0'
    );
    expect(explore).not.toHaveClass('rounded-lg');
    expect(explore).not.toHaveClass('hover:bg-light');
    expect(explore).not.toHaveClass('focus-visible:ring-offset-2');
  });
});
