import { render, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';

import { MenteeWatchedPositionsCard } from './MenteeWatchedPositionsCard';

describe('MenteeWatchedPositionsCard (#1006)', () => {
  it('renders a shadowless full-width card whose list starts 20px under the title with 14px/700 items', () => {
    render(
      <MenteeWatchedPositionsCard
        positions={[
          { subject_group: 'pd', subject: '產品設計／UIUX' },
          { subject_group: 'fe', subject: '前端工程' },
        ]}
      />
    );

    const card = screen.getByTestId('mentee-watched-positions-card');
    // Design Hub: 20px padding below 1024px, 24px on desktop.
    expect(card).toHaveClass(
      'w-full',
      'rounded-2xl',
      'border',
      'p-5',
      'lg:p-6'
    );
    expect(card).not.toHaveClass('p-6');
    expect(card.className).not.toMatch(/shadow/);
    expect(card.className).not.toMatch(/max-w-/);

    const title = screen.getByRole('heading', { level: 2, name: '關注的職位' });
    expect(title.parentElement).toHaveClass('mb-5');

    const item = screen.getByText('產品設計／UIUX');
    expect(item).toHaveClass('px-1', 'py-3', 'text-sm', 'font-bold');
    expect(item.className).not.toMatch(/first:|last:/);
  });

  it('shows the 12px empty message when no position is selected', () => {
    render(<MenteeWatchedPositionsCard positions={[]} />);
    expect(screen.getByText('尚未選擇職位')).toHaveClass(
      'text-xs',
      'leading-5'
    );
  });
});
