import { render, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';

import {
  MENTOR_CARD_WIDTH_CLASSES,
  MENTOR_GRID_CLASSES,
} from '@/components/mentor-pool/mentorGridStyles';

import MentorGridSkeleton from './MentorGridSkeleton';

describe('MentorGridSkeleton (#1065)', () => {
  it('uses the same grid and card widths as the loaded mentor list', () => {
    render(<MentorGridSkeleton />);

    const section = screen.getByRole('region', { name: '導師清單載入中' });
    const grid = section.querySelector('.grid');
    const cards = grid?.children ?? [];

    expect(grid).toHaveClass(...MENTOR_GRID_CLASSES.split(' '));
    expect(grid).not.toHaveClass('min-w-max');
    expect(cards).toHaveLength(9);
    expect(cards[0]).toHaveClass(...MENTOR_CARD_WIDTH_CLASSES.split(' '));
    expect(cards[0]).not.toHaveClass('w-[334px]', 'xl:w-[413px]');
  });
});
