import { render, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';

import { INVALID_BORDER_CLASSES } from '@/lib/ui/invalidStyles';

import { Input } from './input';

describe('Input (Bonny 12/02 Q10, #1010)', () => {
  it('uses the shared form-control look: 16px radius, #76808F border, #474D57 text', () => {
    render(<Input aria-label="職稱" />);
    const input = screen.getByRole('textbox', { name: '職稱' });

    expect(input).toHaveClass(
      'rounded-2xl',
      'border',
      'border-text-tertiary',
      'text-text-secondary',
      'bg-background-white'
    );
    expect(input).not.toHaveClass('rounded-md');
    expect(input).not.toHaveClass('border-background-border');
  });

  it('is 48px with 16px text on mobile and 44px with 14px text from md', () => {
    render(<Input aria-label="職稱" />);
    const input = screen.getByRole('textbox', { name: '職稱' });

    expect(input).toHaveClass('h-12', 'md:h-11', 'text-base', 'md:text-sm');
    expect(input).not.toHaveClass('h-10');
  });

  it('focus is one 2px brand-700 ring with no offset band', () => {
    render(<Input aria-label="職稱" />);
    const input = screen.getByRole('textbox', { name: '職稱' });

    expect(input).toHaveClass(
      'focus-visible:ring-2',
      'focus-visible:ring-brand-700',
      'focus-visible:ring-offset-0'
    );
    expect(input).not.toHaveClass('focus-visible:ring-ring');
    expect(input).not.toHaveClass('focus-visible:ring-offset-2');
  });

  it('turns the border red while aria-invalid="true" (hover too)', () => {
    render(<Input aria-label="職稱" aria-invalid="true" />);
    const input = screen.getByRole('textbox', { name: '職稱' });
    for (const cls of INVALID_BORDER_CLASSES.split(' ')) {
      expect(input).toHaveClass(cls);
    }
  });

  describe('letter-spacing', () => {
    it('Chinese text fields get 5% tracking', () => {
      render(<Input aria-label="職稱" placeholder="例如：前端工程師" />);
      expect(screen.getByRole('textbox', { name: '職稱' })).toHaveClass(
        'tracking-[0.05em]'
      );
    });

    it.each([
      ['email', { type: 'email' }],
      ['URL (type)', { type: 'url' }],
      ['URL (inputMode)', { type: 'text', inputMode: 'url' as const }],
      ['name (autoComplete)', { autoComplete: 'name' }],
      ['e-mail (autoComplete)', { type: 'text', autoComplete: 'email' }],
      ['explicit prop', { tracking: 'normal' as const }],
    ])('%s keeps normal tracking', (_label, props) => {
      render(<Input aria-label="欄位" {...props} />);
      const input = screen.getByLabelText('欄位');
      expect(input).toHaveClass('tracking-normal');
      expect(input).not.toHaveClass('tracking-[0.05em]');
    });

    it('a caller className still wins (e.g. tracking-normal)', () => {
      render(<Input aria-label="欄位" className="tracking-normal" />);
      const input = screen.getByLabelText('欄位');
      expect(input).toHaveClass('tracking-normal');
      expect(input).not.toHaveClass('tracking-[0.05em]');
    });

    it('does not leak the tracking prop to the DOM', () => {
      render(<Input aria-label="欄位" tracking="normal" />);
      expect(screen.getByLabelText('欄位')).not.toHaveAttribute('tracking');
    });
  });
});

describe('Input base classes (#1010)', () => {
  it('has no unused ring-offset colour (the focus ring has no offset)', () => {
    render(<Input aria-label="欄位" />);
    expect(screen.getByLabelText('欄位')).not.toHaveClass(
      'ring-offset-background-white'
    );
  });
});
