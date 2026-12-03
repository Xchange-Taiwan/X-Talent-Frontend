import { render, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';

import { INVALID_BORDER_CLASSES } from '@/lib/ui/invalidStyles';

import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from './select';

describe('SelectTrigger invalid state (#1005)', () => {
  it('turns the border error-red whenever aria-invalid="true", even as a bare trigger', () => {
    render(
      <Select>
        <SelectTrigger
          aria-invalid="true"
          className="focus-visible:ring-offset-0"
        >
          <SelectValue placeholder="請選擇年份" />
        </SelectTrigger>
      </Select>
    );
    const trigger = screen.getByRole('combobox');
    expect(trigger).toHaveAttribute('aria-invalid', 'true');
    expect(INVALID_BORDER_CLASSES).toBe(
      'aria-[invalid=true]:border-status-error-default aria-[invalid=true]:hover:border-status-error-default'
    );
    for (const cls of INVALID_BORDER_CLASSES.split(' ')) {
      expect(trigger).toHaveClass(cls);
    }
    // A caller className is merged, not a replacement for the invalid style.
    expect(trigger).toHaveClass('focus-visible:ring-offset-0');
  });

  it('keeps the normal border for valid triggers (the class only applies under aria-invalid)', () => {
    render(
      <Select>
        <SelectTrigger>
          <SelectValue placeholder="請選擇" />
        </SelectTrigger>
      </Select>
    );
    const trigger = screen.getByRole('combobox');
    expect(trigger).not.toHaveAttribute('aria-invalid', 'true');
    expect(trigger).toHaveClass('border-text-tertiary');
  });
});

describe('SelectTrigger shared form-control look (Bonny 12/02 Q10, #1010)', () => {
  it('16px radius, #76808F border, #474D57 text, 48px mobile / 44px desktop, 5% tracking', () => {
    render(
      <Select>
        <SelectTrigger>
          <SelectValue placeholder="請選擇年資" />
        </SelectTrigger>
      </Select>
    );
    const trigger = screen.getByRole('combobox');
    expect(trigger).toHaveClass(
      'rounded-2xl',
      'border-text-tertiary',
      'text-text-secondary',
      'bg-background-white',
      'h-12',
      'md:h-11',
      'text-base',
      'md:text-sm',
      'tracking-[0.05em]'
    );
    expect(trigger).not.toHaveClass('rounded-md');
    expect(trigger).not.toHaveClass('h-10');
    expect(trigger).not.toHaveClass('border-background-border');
  });

  it('focus is one 2px brand-700 ring with no offset band', () => {
    render(
      <Select>
        <SelectTrigger>
          <SelectValue placeholder="請選擇" />
        </SelectTrigger>
      </Select>
    );
    const trigger = screen.getByRole('combobox');
    expect(trigger).toHaveClass(
      'focus-visible:ring-2',
      'focus-visible:ring-brand-700',
      'focus-visible:ring-offset-0'
    );
    expect(trigger).not.toHaveClass('focus-visible:ring-offset-2');
  });

  it('shows the placeholder in text-tertiary grey, the chosen value in text-secondary', () => {
    const { rerender } = render(
      <Select value="">
        <SelectTrigger>
          <SelectValue placeholder="選擇工作年資" />
        </SelectTrigger>
        <SelectContent>
          <SelectItem value="A">一年以下</SelectItem>
        </SelectContent>
      </Select>
    );
    const trigger = screen.getByRole('combobox');
    // Radix marks the trigger with data-placeholder while nothing is chosen;
    // without the grey, 「選擇…」 looked like a picked value (#1010).
    expect(trigger).toHaveAttribute('data-placeholder');
    expect(trigger).toHaveClass('data-[placeholder]:text-text-tertiary');

    rerender(
      <Select value="A">
        <SelectTrigger>
          <SelectValue placeholder="選擇工作年資" />
        </SelectTrigger>
        <SelectContent>
          <SelectItem value="A">一年以下</SelectItem>
        </SelectContent>
      </Select>
    );
    expect(screen.getByRole('combobox')).not.toHaveAttribute(
      'data-placeholder'
    );
  });

  // A caller overriding height / font size must also override the md:
  // variants, otherwise the shared md:h-11 / md:text-sm win on desktop.
  it('keeps a caller height override on every width when the md: variants are passed too (e.g. the schedule time pickers)', () => {
    render(
      <Select>
        <SelectTrigger className="h-12 w-24 text-base md:h-12 md:text-base">
          <SelectValue placeholder="09:00" />
        </SelectTrigger>
      </Select>
    );
    const trigger = screen.getByRole('combobox');
    expect(trigger).toHaveClass(
      'h-12',
      'w-24',
      'text-base',
      'md:h-12',
      'md:text-base'
    );
    expect(trigger).not.toHaveClass('md:h-11');
    expect(trigger).not.toHaveClass('md:text-sm');
  });
});

describe('SelectTrigger base classes (#1010)', () => {
  it('has no unused ring-offset colour (the focus ring has no offset)', () => {
    render(
      <Select>
        <SelectTrigger>
          <SelectValue placeholder="請選擇" />
        </SelectTrigger>
      </Select>
    );
    expect(screen.getByRole('combobox')).not.toHaveClass(
      'ring-offset-background-white'
    );
  });
});
