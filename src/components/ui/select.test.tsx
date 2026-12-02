import { render, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';

import { INVALID_BORDER_CLASSES } from '@/lib/ui/invalidStyles';

import { Select, SelectTrigger, SelectValue } from './select';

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
    expect(trigger).toHaveClass('border-background-border');
  });
});
