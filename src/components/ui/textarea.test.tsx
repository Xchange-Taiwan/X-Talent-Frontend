import { render, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';

import { INVALID_BORDER_CLASSES } from '@/lib/ui/invalidStyles';

import { Textarea } from './textarea';

describe('Textarea (Bonny 12/02 Q10, #1010)', () => {
  it('shares the form-control look but keeps its own multi-line height', () => {
    render(<Textarea aria-label="自我介紹" rows={4} />);
    const textarea = screen.getByRole('textbox', { name: '自我介紹' });

    expect(textarea).toHaveClass(
      'rounded-2xl',
      'border-text-tertiary',
      'text-text-secondary',
      'text-base',
      'md:text-sm',
      'focus-visible:ring-2',
      'focus-visible:ring-brand-700',
      'focus-visible:ring-offset-0',
      'tracking-[0.05em]'
    );
    // No fixed single-line height: rows / caller height still decide it.
    expect(textarea).not.toHaveClass('h-12');
    expect(textarea).not.toHaveClass('md:h-11');
    expect(textarea).not.toHaveClass('h-10');
    expect(textarea).toHaveAttribute('rows', '4');
  });

  it('keeps a caller height (e.g. h-24) and border-0 composites working', () => {
    render(
      <>
        <Textarea aria-label="經歷" className="h-24" />
        <Textarea aria-label="回覆" className="border-0 focus-visible:ring-0" />
      </>
    );
    expect(screen.getByRole('textbox', { name: '經歷' })).toHaveClass('h-24');
    const reply = screen.getByRole('textbox', { name: '回覆' });
    expect(reply).toHaveClass('border-0', 'focus-visible:ring-0');
    expect(reply).not.toHaveClass('focus-visible:ring-2');
  });

  it('turns the border red while aria-invalid="true"', () => {
    render(<Textarea aria-label="自我介紹" aria-invalid="true" />);
    const textarea = screen.getByRole('textbox', { name: '自我介紹' });
    for (const cls of INVALID_BORDER_CLASSES.split(' ')) {
      expect(textarea).toHaveClass(cls);
    }
  });

  it('supports the explicit normal tracking opt-out', () => {
    render(<Textarea aria-label="English bio" tracking="normal" />);
    const textarea = screen.getByRole('textbox', { name: 'English bio' });
    expect(textarea).toHaveClass('tracking-normal');
    expect(textarea).not.toHaveAttribute('tracking');
  });
});

describe('Textarea base classes (#1010)', () => {
  it('has no unused ring-offset colour (the focus ring has no offset)', () => {
    render(<Textarea aria-label="內容" />);
    expect(screen.getByLabelText('內容')).not.toHaveClass(
      'ring-offset-background-white'
    );
  });
});
