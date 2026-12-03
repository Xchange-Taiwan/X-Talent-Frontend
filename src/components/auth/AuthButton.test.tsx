import { render, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';

import AuthButton from './AuthButton';

describe('AuthButton (#1010)', () => {
  it('is the large shared primary submit button: 48px, 15px text, 16px radius', () => {
    render(<AuthButton isSubmitting={false}>登入</AuthButton>);
    const button = screen.getByRole('button', { name: '登入' });

    expect(button).toHaveAttribute('type', 'submit');
    expect(button).toBeEnabled();
    expect(button).not.toHaveAttribute('aria-busy');
    expect(button).toHaveClass(
      'h-12',
      'text-15',
      'rounded-2xl',
      'w-full',
      'bg-action-primary',
      'text-text-white'
    );
  });

  it('while submitting: disabled, aria-busy and still the normal primary fill', () => {
    render(<AuthButton isSubmitting>登入</AuthButton>);
    const button = screen.getByRole('button', { name: '登入' });

    expect(button).toBeDisabled();
    expect(button).toHaveAttribute('aria-busy', 'true');
    expect(button).toHaveClass(
      'bg-action-primary',
      'aria-busy:disabled:bg-action-primary',
      'aria-busy:disabled:text-text-white'
    );
    // Spinner is shown next to the label.
    expect(button.querySelector('svg.animate-spin')).not.toBeNull();
  });
});
