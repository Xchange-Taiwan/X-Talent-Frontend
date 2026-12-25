import { render, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';

import {
  Dialog,
  DialogContent,
  DialogContentFrame,
  DialogDescription,
  DialogTitle,
} from './dialog';

describe('Dialog radius (#1061)', () => {
  it('DialogContent uses a 16px radius at every width and keeps scrolling inside the frame', () => {
    render(
      <Dialog open>
        <DialogContent>
          <DialogTitle>標題</DialogTitle>
          <DialogDescription>說明</DialogDescription>
        </DialogContent>
      </Dialog>
    );

    const dialog = screen.getByRole('dialog');
    expect(dialog).toHaveClass('rounded-2xl');
    // Phones keep a 16px gutter so the rounded corners never touch the edge.
    expect(dialog).toHaveClass('w-[calc(100%-2rem)]');
    expect(dialog).not.toHaveClass('sm:rounded-lg');
    // Content stays scrollable inside the rounded frame, never clipped.
    expect(dialog).toHaveClass('max-h-[90dvh]', 'overflow-y-auto');
  });

  it('callers that set their own radius still win over the default', () => {
    render(
      <Dialog open>
        <DialogContentFrame className="rounded-[24px] sm:rounded-[24px]">
          <DialogTitle>標題</DialogTitle>
          <DialogDescription>說明</DialogDescription>
        </DialogContentFrame>
      </Dialog>
    );

    const dialog = screen.getByRole('dialog');
    expect(dialog).toHaveClass('rounded-[24px]', 'sm:rounded-[24px]');
    expect(dialog).not.toHaveClass('rounded-2xl');
  });
});
