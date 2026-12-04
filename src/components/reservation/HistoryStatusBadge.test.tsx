import { render, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';

import { HistoryStatusBadge } from './HistoryStatusBadge';

describe('HistoryStatusBadge (#1012)', () => {
  it('done tone matches Design Hub .status-badge: 12px, min 24px high, 2px 8px padding, 5px radius, #F2F5F8 / #474D57', () => {
    render(<HistoryStatusBadge>已評價</HistoryStatusBadge>);
    const badge = screen.getByRole('status');
    expect(badge).toHaveTextContent('已評價');
    expect(badge).toHaveClass(
      'inline-flex',
      'min-h-6',
      'items-center',
      'px-2',
      'py-0.5',
      'text-xs',
      'font-normal',
      'rounded-[5px]',
      'bg-background-status-done',
      'text-text-secondary'
    );
    expect(badge).not.toHaveClass('bg-background-status-cancelled');
  });

  it('cancelled tone uses the #F3F1F5 fill with a 6px radius', () => {
    render(<HistoryStatusBadge tone="cancelled">已取消</HistoryStatusBadge>);
    const badge = screen.getByRole('status');
    expect(badge).toHaveClass(
      'bg-background-status-cancelled',
      'rounded-md',
      'min-h-6',
      'px-2',
      'py-0.5',
      'text-xs',
      'text-text-secondary'
    );
    expect(badge).not.toHaveClass('bg-background-status-done');
    expect(badge).not.toHaveClass('rounded-[5px]');
  });
});
