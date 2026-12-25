import { render, screen } from '@testing-library/react';
import * as React from 'react';
import { afterEach, describe, expect, it, vi } from 'vitest';

import { firePointer } from '@/test/pointerEvents';

import {
  Toast,
  ToastClose,
  ToastProvider,
  ToastTitle,
  ToastViewport,
} from './toast';
import { Toaster } from './toaster';
import { clearToasts, useToast } from './use-toast';

describe('Toast', () => {
  afterEach(() => {
    clearToasts();
  });
  it('still dismisses on a left swipe when rendered through the full component', () => {
    const onOpenChange = vi.fn();
    render(
      <ToastProvider>
        <Toast open onOpenChange={onOpenChange} data-testid="toast-root">
          <ToastTitle>Test</ToastTitle>
        </Toast>
        <ToastViewport />
      </ToastProvider>
    );

    const toast = screen.getByTestId('toast-root');
    firePointer(toast, 'pointerdown', { clientX: 200 });
    firePointer(toast, 'pointermove', { clientX: 100 });
    firePointer(toast, 'pointerup', { clientX: 100 });

    expect(onOpenChange).toHaveBeenCalledWith(false);
  });

  it('still calls a caller-supplied onPointerDownCapture instead of the left-swipe handler silently replacing it', () => {
    const onOpenChange = vi.fn();
    const customPointerDown = vi.fn();
    render(
      <ToastProvider>
        <Toast
          open
          onOpenChange={onOpenChange}
          onPointerDownCapture={customPointerDown}
          data-testid="toast-root"
        >
          <ToastTitle>Test</ToastTitle>
        </Toast>
        <ToastViewport />
      </ToastProvider>
    );

    const toast = screen.getByTestId('toast-root');
    firePointer(toast, 'pointerdown', { clientX: 200 });

    expect(customPointerDown).toHaveBeenCalledTimes(1);

    // The left-swipe gesture must still work alongside the caller's handler.
    firePointer(toast, 'pointermove', { clientX: 100 });
    firePointer(toast, 'pointerup', { clientX: 100 });
    expect(onOpenChange).toHaveBeenCalledWith(false);
  });

  it('lets a caller opt out of the left-swipe gesture via event.preventDefault()', () => {
    const onOpenChange = vi.fn();
    render(
      <ToastProvider>
        <Toast
          open
          onOpenChange={onOpenChange}
          onPointerDownCapture={(event) => event.preventDefault()}
          data-testid="toast-root"
        >
          <ToastTitle>Test</ToastTitle>
        </Toast>
        <ToastViewport />
      </ToastProvider>
    );

    const toast = screen.getByTestId('toast-root');
    firePointer(toast, 'pointerdown', { clientX: 200 });
    firePointer(toast, 'pointermove', { clientX: 100 });
    firePointer(toast, 'pointerup', { clientX: 100 });

    expect(onOpenChange).not.toHaveBeenCalled();
  });

  it('positions ToastViewport as a fixed floating layer below the top bar instead of bottom-right', () => {
    render(
      <ToastProvider>
        <ToastViewport data-testid="toast-viewport" />
      </ToastProvider>
    );

    const viewport = screen.getByTestId('toast-viewport');
    expect(viewport.className).toContain('fixed');
    expect(viewport.className).toContain(
      'top-[calc(var(--header-height)_+_var(--banner-height,0px))]'
    );
    expect(viewport.className).not.toContain('sm:bottom-0');
  });

  it('renders a toast dispatched synchronously inside an earlier sibling mount useEffect before Toaster mounts (#756)', async () => {
    function SiblingTrigger() {
      const { toast } = useToast();
      React.useEffect(() => {
        toast({ variant: 'destructive', title: '無法收藏自己' });
      }, [toast]);
      return <div data-testid="sibling-trigger" />;
    }

    render(
      <>
        <SiblingTrigger />
        <Toaster />
      </>
    );

    expect(await screen.findByText('無法收藏自己')).toBeVisible();
  });

  it('success variant: white fill, #E6E8EA border, 16px radius, #1A7A7A 14px/600 title and × (#1061)', () => {
    render(
      <ToastProvider>
        <Toast open variant="success" data-testid="toast-root">
          <ToastTitle>已收藏導師</ToastTitle>
          <ToastClose data-testid="toast-close" />
        </Toast>
        <ToastViewport />
      </ToastProvider>
    );

    const toast = screen.getByTestId('toast-root');
    expect(toast).toHaveClass(
      'bg-background-white',
      'border-background-border',
      'text-brand-700',
      'rounded-2xl',
      'min-h-[65px]'
    );
    expect(toast).not.toHaveClass('rounded-md');
    expect(toast).not.toHaveClass('bg-status-error-default');
    expect(screen.getByText('已收藏導師')).toHaveClass(
      'text-sm',
      'font-semibold'
    );
    // The × follows the toast colour instead of the default 70% primary.
    expect(screen.getByTestId('toast-close').className).toContain(
      'group-[.success]:text-brand-700'
    );
  });

  it('leaves the default and destructive variants unchanged (#1061)', () => {
    render(
      <ToastProvider>
        <Toast open data-testid="toast-default">
          <ToastTitle>一般</ToastTitle>
        </Toast>
        <Toast open variant="destructive" data-testid="toast-error">
          <ToastTitle>失敗</ToastTitle>
        </Toast>
        <ToastViewport />
      </ToastProvider>
    );

    expect(screen.getByTestId('toast-default')).toHaveClass('rounded-md');
    expect(screen.getByTestId('toast-error')).toHaveClass(
      'rounded-md',
      'bg-status-error-default',
      'text-text-white'
    );
    expect(screen.getByTestId('toast-error')).not.toHaveClass('rounded-2xl');
  });
});
