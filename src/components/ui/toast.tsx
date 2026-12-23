import * as ToastPrimitives from '@radix-ui/react-toast';
import { cva, type VariantProps } from 'class-variance-authority';
import { X } from 'lucide-react';
import * as React from 'react';

import { useLeftSwipeDismiss } from '@/hooks/useLeftSwipeDismiss';
import { cn } from '@/lib/utils';

/**
 * ToastProvider 吐司通知元件的全局提供者 (Provider)。
 *
 * 用於管理與調度多個 Toast 吐司通知的渲染。
 */
const ToastProvider = ToastPrimitives.Provider;

/**
 * ToastViewport 吐司通知元件的顯示區域（視窗）。
 *
 * 預設以浮層定位於頁首導覽列（Top Bar）下方右側，不推移頁面版面，所有 Toast 都會被渲染在此 Viewport 之中。
 */
const ToastViewport = React.forwardRef<
  React.ElementRef<typeof ToastPrimitives.Viewport>,
  React.ComponentPropsWithoutRef<typeof ToastPrimitives.Viewport>
>(({ className, ...props }, ref) => (
  <ToastPrimitives.Viewport
    ref={ref}
    className={cn(
      'pointer-events-none fixed top-[calc(var(--header-height)_+_var(--banner-height,0px))] right-0 z-[100] flex max-h-[calc(100vh_-_var(--header-height)_-_var(--banner-height,0px))] w-full flex-col gap-2 p-4 sm:right-2 md:max-w-[420px]',
      className
    )}
    {...props}
  />
));
ToastViewport.displayName = ToastPrimitives.Viewport.displayName;

// eslint-disable-next-line tailwindcss/no-custom-classname
const toastVariants = cva(
  'group pointer-events-auto relative flex w-full items-center justify-between space-x-4 overflow-hidden rounded-md border p-6 pr-8 shadow-lg transition-all data-[state=closed]:animate-out data-[state=closed]:fade-out-80 data-[state=closed]:slide-out-to-right-full data-[state=open]:animate-in data-[state=open]:slide-in-from-top-full data-[swipe=cancel]:translate-x-0 data-[swipe=end]:translate-x-[var(--radix-toast-swipe-end-x)] data-[swipe=end]:animate-out data-[swipe=move]:translate-x-[var(--radix-toast-swipe-move-x)] data-[swipe=move]:transition-none',
  {
    variants: {
      variant: {
        default: 'border bg-background-white text-text-primary',
        // eslint-disable-next-line tailwindcss/no-custom-classname
        destructive:
          'destructive group border-status-error-default bg-status-error-default text-text-white',
        // Success toast (#1061, Design Hub `.xt-toast`): white fill, #E6E8EA
        // border, 16px radius, 16px / 20px padding, #1A7A7A text. 14px / 600
        // comes from ToastTitle; the × follows via `group-[.success]`.
        success:
          'success group border-background-border bg-background-white text-brand-700 min-h-[65px] rounded-2xl px-5 py-4 pr-16 md:ml-auto md:max-w-[360px]',
      },
    },
    defaultVariants: {
      variant: 'default',
    },
  }
);

// Composes our left-swipe pointer handler with whatever handler of the same
// name a caller passed to <Toast>, so passing e.g. onPointerDownCapture
// augments the gesture instead of silently replacing it. Ordering matches
// Radix's own composeEventHandlers convention (used throughout the Radix
// primitives this component is already built on): the caller's handler runs
// first, and ours only runs if they didn't opt out via preventDefault().
function composeHandlers<E extends React.SyntheticEvent>(
  ours: (event: E) => void,
  theirs?: (event: E) => void
) {
  return (event: E) => {
    theirs?.(event);
    if (!event.defaultPrevented) {
      ours(event);
    }
  };
}

/**
 * Toast 單個吐司通知元件的主體。
 *
 * 支援預設 (default) 與破壞性/錯誤 (destructive) 等多種視覺變體 (variant)。
 *
 * Radix 的 swipeDirection 只能設定單一方向（此專案採用 "right"），因此左滑關閉
 * 是透過 `useLeftSwipeDismiss` 以原生 Pointer Event 補上，並沿用 Radix 相同的
 * data-swipe / --radix-toast-swipe-* CSS 變數，讓退場動畫共用同一套樣式。
 *
 * @param variant - 吐司通知樣式變體：'default' | 'destructive' | 'success'。
 */
const Toast = React.forwardRef<
  React.ElementRef<typeof ToastPrimitives.Root>,
  React.ComponentPropsWithoutRef<typeof ToastPrimitives.Root> &
    VariantProps<typeof toastVariants>
>(({ className, variant, ...props }, ref) => {
  const leftSwipeHandlers = useLeftSwipeDismiss({
    onDismiss: () => props.onOpenChange?.(false),
  });

  return (
    <ToastPrimitives.Root
      ref={ref}
      className={cn(toastVariants({ variant }), className)}
      {...props}
      onPointerDownCapture={composeHandlers(
        leftSwipeHandlers.onPointerDownCapture,
        props.onPointerDownCapture
      )}
      onPointerMoveCapture={composeHandlers(
        leftSwipeHandlers.onPointerMoveCapture,
        props.onPointerMoveCapture
      )}
      onPointerUpCapture={composeHandlers(
        leftSwipeHandlers.onPointerUpCapture,
        props.onPointerUpCapture
      )}
      onPointerCancelCapture={composeHandlers(
        leftSwipeHandlers.onPointerCancelCapture,
        props.onPointerCancelCapture
      )}
    />
  );
});
Toast.displayName = ToastPrimitives.Root.displayName;

/**
 * ToastAction 吐司通知內的自訂動作按鈕（例如：重試、撤銷等）。
 *
 * 會自動繼承 Toast 的變體風格。
 */
const ToastAction = React.forwardRef<
  React.ElementRef<typeof ToastPrimitives.Action>,
  React.ComponentPropsWithoutRef<typeof ToastPrimitives.Action>
>(({ className, ...props }, ref) => (
  <ToastPrimitives.Action
    ref={ref}
    className={cn(
      'ring-offset-background-white group-[.destructive]:border-background-bottom/40 hover:bg-background-bottom group-[.destructive]:hover:border-status-error-default/30 group-[.destructive]:hover:bg-status-error-default group-[.destructive]:hover:text-text-white focus:ring-ring group-[.destructive]:focus:ring-status-error-default inline-flex h-8 shrink-0 items-center justify-center rounded-md border bg-transparent px-3 text-sm font-medium transition-colors focus:ring-2 focus:ring-offset-2 focus:outline-none disabled:pointer-events-none disabled:opacity-50',
      className
    )}
    {...props}
  />
));
ToastAction.displayName = ToastPrimitives.Action.displayName;

/**
 * ToastClose 用於關閉個別吐司通知的按鈕（預設顯示為右上角 X 圖標）。
 */
const ToastClose = React.forwardRef<
  React.ElementRef<typeof ToastPrimitives.Close>,
  React.ComponentPropsWithoutRef<typeof ToastPrimitives.Close>
>(({ className, ...props }, ref) => (
  <ToastPrimitives.Close
    ref={ref}
    className={cn(
      'text-text-primary/70 group-[.destructive]:text-text-white/80 group-[.success]:text-brand-700 group-[.success]:hover:text-brand-700 hover:text-text-primary group-[.destructive]:hover:text-text-white group-[.destructive]:focus-visible:ring-status-error-active group-[.destructive]:focus-visible:ring-offset-status-error-default absolute top-2 right-2 rounded-md p-1 opacity-80 transition-opacity group-hover:opacity-100 group-[.success]:top-1/2 group-[.success]:right-4 group-[.success]:-translate-y-1/2 group-[.success]:p-1.5 hover:opacity-100 focus:opacity-100 focus-visible:ring-2 focus-visible:outline-none',
      className
    )}
    toast-close=""
    {...props}
  >
    <X className="size-4 group-[.success]:size-5" />
  </ToastPrimitives.Close>
));
ToastClose.displayName = ToastPrimitives.Close.displayName;

/**
 * ToastTitle 吐司通知的標題。
 */
const ToastTitle = React.forwardRef<
  React.ElementRef<typeof ToastPrimitives.Title>,
  React.ComponentPropsWithoutRef<typeof ToastPrimitives.Title>
>(({ className, ...props }, ref) => (
  <ToastPrimitives.Title
    ref={ref}
    className={cn('text-sm font-semibold', className)}
    {...props}
  />
));
ToastTitle.displayName = ToastPrimitives.Title.displayName;

/**
 * ToastDescription 吐司通知的詳細描述文字。
 */
const ToastDescription = React.forwardRef<
  React.ElementRef<typeof ToastPrimitives.Description>,
  React.ComponentPropsWithoutRef<typeof ToastPrimitives.Description>
>(({ className, ...props }, ref) => (
  <ToastPrimitives.Description
    ref={ref}
    className={cn('text-sm opacity-90', className)}
    {...props}
  />
));
ToastDescription.displayName = ToastPrimitives.Description.displayName;

type ToastProps = React.ComponentPropsWithoutRef<typeof Toast>;

type ToastActionElement = React.ReactElement<typeof ToastAction>;

export {
  Toast,
  ToastAction,
  type ToastActionElement,
  ToastClose,
  ToastDescription,
  type ToastProps,
  ToastProvider,
  ToastTitle,
  ToastViewport,
};
