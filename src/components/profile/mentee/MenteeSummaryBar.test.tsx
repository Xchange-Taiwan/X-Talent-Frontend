import { render, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';

import { MenteeSummaryBar } from './MenteeSummaryBar';
import * as stories from './MenteeSummaryBar.stories';

describe('MenteeSummaryBar (#1006)', () => {
  it('arranges 經驗 and 地點 on one mobile row and 探索方向 on its own row under a divider, then three columns from md', () => {
    render(
      <MenteeSummaryBar
        yearsOfExperience="1~3 年"
        location="臺灣"
        directionCount={2}
      />
    );

    const grid = screen.getByTestId('mentee-summary-grid');
    expect(grid).toHaveClass('grid-cols-2', 'md:grid-cols-3');
    expect(grid.children).toHaveLength(3);

    const [experience, location, direction] = Array.from(grid.children);
    expect(experience).toHaveTextContent('經驗');
    expect(experience).not.toHaveClass('border-t');
    expect(location).toHaveTextContent('地點');
    expect(location).toHaveClass('border-l');
    expect(location).not.toHaveClass('border-t');
    expect(direction).toHaveTextContent('探索方向');
    expect(direction).toHaveClass('border-t', 'pt-4', 'md:border-t-0');
    expect(direction).not.toHaveClass('border-l');
  });

  it('renders 22px values on mobile (24px from md) at weight 600, keeps 年 the same size as the number, and uses weight 400 for 地點', () => {
    render(
      <MenteeSummaryBar
        yearsOfExperience="1~3 年"
        location="臺灣"
        directionCount={2}
      />
    );

    const experienceValue = screen.getByText('1–3 年');
    expect(experienceValue).toHaveClass(
      'text-22',
      'md:text-2xl',
      'font-semibold'
    );

    const locationValue = screen.getByText('臺灣');
    expect(locationValue).toHaveClass(
      'font-normal',
      'text-22',
      'text-text-primary'
    );
    expect(
      screen.getByText('經驗').parentElement?.querySelector('svg')
    ).toHaveClass('lucide-briefcase-business');
    expect(locationValue).not.toHaveClass('font-semibold');

    const unit = screen.getByText('個職位方向');
    expect(unit).toHaveClass('text-sm', 'text-text-secondary');

    const label = screen.getByText('經驗');
    expect(label.parentElement).toHaveClass('md:text-13', 'font-normal');
  });

  it('falls back to em dashes when experience and location are missing', () => {
    render(<MenteeSummaryBar directionCount={0} />);
    expect(screen.getAllByText('—')).toHaveLength(2);
    expect(screen.getByText('0')).toBeInTheDocument();
  });

  it('exports Storybook stories for the default and fallback states', () => {
    expect(stories.default.component).toBe(MenteeSummaryBar);
    expect(stories.Default.args?.directionCount).toBe(2);
    expect(stories.MissingFieldsFallback.args?.directionCount).toBe(0);
  });
});
