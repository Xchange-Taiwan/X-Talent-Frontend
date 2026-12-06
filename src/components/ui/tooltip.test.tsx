import { fireEvent, render, screen } from '@testing-library/react';
import * as React from 'react';
import { describe, expect, it, vi } from 'vitest';

import { Tooltip } from './tooltip';

describe('Tooltip', () => {
  it('opens on hover and focus without inline styles, and closes on mouseLeave and blur', () => {
    render(
      <Tooltip
        content="提示說明內容"
        side="bottom"
        align="center"
        testId="demo-tooltip"
      >
        <button type="button">觸發按鈕</button>
      </Tooltip>
    );

    const trigger = screen.getByRole('button', { name: '觸發按鈕' });
    expect(screen.getByTestId('demo-tooltip')).not.toBeVisible();

    fireEvent.mouseEnter(trigger);
    const bubble = screen.getByTestId('demo-tooltip');
    expect(bubble).toHaveTextContent('提示說明內容');
    expect(bubble).toHaveClass('top-full', 'mt-2', 'left-1/2');
    expect(bubble).not.toHaveAttribute('style');

    fireEvent.mouseLeave(trigger);
    expect(screen.getByTestId('demo-tooltip')).not.toBeVisible();

    fireEvent.focus(trigger);
    expect(screen.getByTestId('demo-tooltip')).toBeVisible();

    fireEvent.blur(trigger);
    expect(screen.getByTestId('demo-tooltip')).not.toBeVisible();
  });

  it('supports pinOnClick without inverting open state on first click after hover', () => {
    render(
      <div>
        <Tooltip content="可釘選提示" pinOnClick testId="pin-tooltip">
          <button type="button">資訊按鈕</button>
        </Tooltip>
        <button type="button">外部區域</button>
      </div>
    );

    const trigger = screen.getByRole('button', { name: '資訊按鈕' });

    // Desktop sequence: mouseEnter -> click -> mouseLeave keeps tooltip open
    fireEvent.mouseEnter(trigger);
    expect(screen.getByTestId('pin-tooltip')).toBeVisible();

    fireEvent.click(trigger);
    expect(screen.getByTestId('pin-tooltip')).toBeVisible();

    fireEvent.mouseLeave(trigger);
    expect(screen.getByTestId('pin-tooltip')).toBeVisible();

    // Outside pointerDown unpins and closes
    fireEvent.pointerDown(screen.getByRole('button', { name: '外部區域' }));
    expect(screen.getByTestId('pin-tooltip')).not.toBeVisible();

    // Clicking trigger directly pins open; second click closes immediately
    fireEvent.click(trigger);
    expect(screen.getByTestId('pin-tooltip')).toBeVisible();

    fireEvent.click(trigger);
    expect(screen.getByTestId('pin-tooltip')).not.toBeVisible();
  });

  it('closes cleanly on Escape (stopping propagation while open) or dismissSignal', () => {
    const onDocumentKeyDown = vi.fn();

    function Harness() {
      const [signal, setSignal] = React.useState(0);

      return (
        <div>
          <Tooltip
            content="向下展開提示"
            side="bottom"
            align="end"
            pinOnClick
            dismissSignal={signal}
            testId="dismissable-tooltip"
          >
            <button type="button">略過按鈕</button>
          </Tooltip>
          <button type="button" onClick={() => setSignal((v) => v + 1)}>
            強制關閉提示
          </button>
        </div>
      );
    }

    render(<Harness />);

    const trigger = screen.getByRole('button', { name: '略過按鈕' });
    fireEvent.click(trigger);

    const tooltip = screen.getByTestId('dismissable-tooltip');
    expect(tooltip).toHaveClass('top-full', 'right-0');
    expect(tooltip).not.toHaveAttribute('style');

    // Escape on trigger closes tooltip and stops propagation to parent/document
    document.addEventListener('keydown', onDocumentKeyDown);
    try {
      const allowed = fireEvent.keyDown(trigger, { key: 'Escape' });
      expect(allowed).toBe(false);
      expect(screen.getByTestId('dismissable-tooltip')).not.toBeVisible();
      expect(onDocumentKeyDown).not.toHaveBeenCalled();

      // Once closed, subsequent Escape is not swallowed by Tooltip
      fireEvent.keyDown(trigger, { key: 'Escape' });
      expect(onDocumentKeyDown).toHaveBeenCalledTimes(1);
    } finally {
      document.removeEventListener('keydown', onDocumentKeyDown);
    }

    // Re-open and dismiss via dismissSignal
    fireEvent.click(trigger);
    expect(screen.getByTestId('dismissable-tooltip')).toBeVisible();
    fireEvent.click(screen.getByRole('button', { name: '強制關閉提示' }));
    expect(screen.getByTestId('dismissable-tooltip')).not.toBeVisible();
  });

  // #1011: a Radix Dialog focus trap pulls focus back to the dialog when a
  // node is removed while focus is between two elements (the trigger's blur
  // and the next element's focus). Closing must therefore only hide the
  // bubble, never unmount it, so Tab can leave the trigger.
  it('closes by hiding the bubble instead of removing it, so blur during Tab removes no DOM nodes (#1011)', async () => {
    render(
      <div>
        <Tooltip content="姓名遮罩說明" testId="kept-tooltip">
          <button type="button">資訊</button>
        </Tooltip>
        <button type="button">下一個</button>
      </div>
    );

    const trigger = screen.getByRole('button', { name: '資訊' });
    const bubble = screen.getByTestId('kept-tooltip');
    expect(bubble).toHaveAttribute('hidden');
    expect(screen.queryByRole('tooltip')).not.toBeInTheDocument();
    expect(trigger).not.toHaveAttribute('aria-describedby');

    fireEvent.focus(trigger);
    expect(screen.getByRole('tooltip')).toBe(bubble);
    expect(trigger).toHaveAttribute('aria-describedby', bubble.id);

    const removed: Node[] = [];
    const observer = new MutationObserver((records) => {
      records.forEach((r) => removed.push(...Array.from(r.removedNodes)));
    });
    observer.observe(document.body, { childList: true, subtree: true });

    fireEvent.blur(trigger);
    await Promise.resolve();
    observer.disconnect();

    expect(removed).toEqual([]);
    expect(screen.getByTestId('kept-tooltip')).toBe(bubble);
    expect(bubble).not.toBeVisible();
    expect(trigger).not.toHaveAttribute('aria-describedby');
  });

  it('keeps a closed bubble hidden even when contentClassName sets a display class', () => {
    render(
      <Tooltip content="提示" contentClassName="flex" testId="flex-tooltip">
        <button type="button">觸發</button>
      </Tooltip>
    );

    const bubble = screen.getByTestId('flex-tooltip');
    expect(bubble).toHaveClass('hidden');
    expect(bubble).not.toHaveClass('flex');

    fireEvent.focus(screen.getByRole('button', { name: '觸發' }));
    expect(bubble).toHaveClass('flex');
    expect(bubble).not.toHaveClass('hidden');
  });

  it('positions horizontal right/left tooltips with vertical alignment classes and no inline styles', () => {
    render(
      <div>
        <Tooltip
          content="右側置中提示"
          side="right"
          align="center"
          testId="right-tooltip"
        >
          <button type="button">右側觸發</button>
        </Tooltip>
        <Tooltip
          content="左側靠上提示"
          side="left"
          align="start"
          testId="left-tooltip"
        >
          <button type="button">左側觸發</button>
        </Tooltip>
      </div>
    );

    fireEvent.mouseEnter(screen.getByRole('button', { name: '右側觸發' }));
    const rightBubble = screen.getByTestId('right-tooltip');
    expect(rightBubble).toHaveClass(
      'left-full',
      'ml-2',
      'top-1/2',
      '-translate-y-1/2'
    );
    expect(rightBubble).not.toHaveAttribute('style');

    fireEvent.mouseEnter(screen.getByRole('button', { name: '左側觸發' }));
    const leftBubble = screen.getByTestId('left-tooltip');
    expect(leftBubble).toHaveClass('right-full', 'mr-2', 'top-0');
    expect(leftBubble).not.toHaveAttribute('style');
  });
});
