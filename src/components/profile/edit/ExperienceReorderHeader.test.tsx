import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import React, { useState } from 'react';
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

  // Keyed like the sections' useFieldArray cards, so a moved card keeps its
  // component instance.
  function ReorderList({ initial }: { initial: string[] }) {
    const [items, setItems] = useState(initial);
    const move = (from: number, to: number) =>
      setItems((prev) => {
        const next = [...prev];
        const [item] = next.splice(from, 1);
        next.splice(to, 0, item);
        return next;
      });
    return (
      <div>
        {items.map((item, index) => (
          <section key={item} aria-label={item}>
            <ExperienceReorderHeader
              index={index}
              total={items.length}
              itemLabel="工作經驗"
              onMove={move}
            />
          </section>
        ))}
      </div>
    );
  }

  it.each([
    ['移到最前', 2, '調整第 1 筆工作經驗順序'],
    ['移到上一筆', 2, '調整第 2 筆工作經驗順序'],
    ['移到下一筆', 0, '調整第 2 筆工作經驗順序'],
    ['移到最後', 0, '調整第 3 筆工作經驗順序'],
  ])(
    'after 「%s」 focuses the moved card’s 調整順序 button at its new position',
    async (action, from, focusedName) => {
      render(<ReorderList initial={['A', 'B', 'C']} />);
      const moved = ['A', 'B', 'C'][from];
      fireEvent.click(
        screen.getByRole('button', {
          name: `調整第 ${from + 1} 筆工作經驗順序`,
        })
      );
      fireEvent.click(screen.getByRole('button', { name: action }));

      await waitFor(() => {
        expect(document.activeElement).toBe(
          screen.getByRole('button', { name: focusedName })
        );
      });
      expect(screen.getByRole('region', { name: moved })).toContainElement(
        document.activeElement as HTMLElement
      );
    }
  );
});
