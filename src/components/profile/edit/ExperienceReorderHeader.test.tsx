import { render, screen } from '@testing-library/react';
import React from 'react';
import { describe, expect, it, vi } from 'vitest';

import { ExperienceReorderHeader } from './ExperienceReorderHeader';

describe('ExperienceReorderHeader (#1007)', () => {
  it('shows the position as 12px / 400 secondary text', () => {
    render(
      <ExperienceReorderHeader
        index={0}
        total={1}
        itemLabel="工作經驗"
        onMove={vi.fn()}
      />
    );
    const position = screen.getByText('第 1 筆／共 1 筆');
    expect(position).toHaveClass(
      'text-xs',
      'font-normal',
      'text-text-secondary'
    );
    expect(position).not.toHaveClass('font-medium', 'text-text-tertiary');
    // Divider 16px under the position, 20px above the first field.
    expect(position.parentElement).toHaveClass('pb-4', 'mb-5');
    expect(
      screen.queryByRole('button', { name: /調整第 1 筆/ })
    ).not.toBeInTheDocument();
  });
});
