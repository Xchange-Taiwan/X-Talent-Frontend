import { render, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';

import { Card } from './card';

describe('Card (#1061)', () => {
  it('uses the 16px radius', () => {
    render(<Card data-testid="card">內容</Card>);

    const card = screen.getByTestId('card');
    expect(card).toHaveClass('rounded-2xl');
    expect(card).not.toHaveClass('rounded-lg');
  });

  it('still lets a caller override the radius', () => {
    render(
      <Card data-testid="card" className="rounded-none">
        內容
      </Card>
    );

    const card = screen.getByTestId('card');
    expect(card).toHaveClass('rounded-none');
    expect(card).not.toHaveClass('rounded-2xl');
  });
});
