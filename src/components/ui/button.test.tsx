import { render, screen } from '@testing-library/react';
import { describe, expect, test } from 'vitest';

import {
  Button,
  PRIMARY_ACTIVE_BG_CLASS,
  PRIMARY_DISABLED_BG_CLASS,
} from './button';

describe('default (primary) variant - Design Hub v25, Bonny 12/03 (#1010)', () => {
  test('light teal #2DC4BF (action-primary) fill, white 14px Regular text, 16px radius', () => {
    render(<Button>主要按鈕</Button>);
    const button = screen.getByRole('button', { name: '主要按鈕' });

    expect(button).toHaveClass(
      'bg-action-primary',
      'text-text-white',
      'text-sm',
      'font-normal',
      'rounded-2xl'
    );
    expect(button).not.toHaveClass('bg-brand-700');
    expect(button).not.toHaveClass('bg-brand-500');
    expect(button).not.toHaveClass('text-text-primary');
    expect(button).not.toHaveClass('font-medium');
    expect(button).not.toHaveClass('rounded-md');
  });

  test('hover brand-600 (--ds-action-primary-hover), press 92% hover + 8% text (--ds-action-primary-active)', () => {
    render(<Button>主要按鈕</Button>);
    const button = screen.getByRole('button', { name: '主要按鈕' });

    expect(PRIMARY_ACTIVE_BG_CLASS).toBe(
      'active:bg-[color-mix(in_srgb,hsl(var(--color-brand-600))_92%,hsl(var(--color-text-primary)))]'
    );
    expect(button).toHaveClass('hover:bg-brand-600', PRIMARY_ACTIVE_BG_CLASS);
    expect(button).not.toHaveClass('hover:bg-brand-800');
    expect(button).not.toHaveClass('active:bg-brand-900');
  });

  test('keyboard focus is one 2px brand-700 (--ds-focus) ring with no white offset band', () => {
    render(<Button>主要按鈕</Button>);
    const button = screen.getByRole('button', { name: '主要按鈕' });

    // brand-500 would sit at 1.06:1 next to the light fill; brand-700 is
    // 2.38:1 against the fill and 5.11:1 against white.
    expect(button).toHaveClass(
      'focus-visible:ring-2',
      'focus-visible:ring-brand-700',
      'focus-visible:ring-offset-0'
    );
    expect(button).not.toHaveClass('focus-visible:ring-ring');
    expect(button).not.toHaveClass('focus-visible:ring-offset-2');
  });

  test('disabled uses the pale teal fill with white text at full opacity', () => {
    render(<Button disabled>主要按鈕</Button>);
    const button = screen.getByRole('button', { name: '主要按鈕' });

    expect(button).toHaveClass(
      'disabled:opacity-100',
      PRIMARY_DISABLED_BG_CLASS
    );
    expect(button).not.toHaveClass('disabled:opacity-50');
  });

  test('a busy (aria-busy) disabled primary keeps the normal light teal fill so 儲存中 stays readable', () => {
    render(
      <Button disabled aria-busy>
        儲存中...
      </Button>
    );
    const busy = screen.getByRole('button', { name: '儲存中...' });
    expect(busy).toHaveClass(
      'aria-busy:disabled:bg-action-primary',
      'aria-busy:disabled:text-text-white'
    );
    expect(busy).not.toHaveClass('aria-busy:disabled:bg-brand-700');
  });
  test('pill shape still wins over the 16px radius', () => {
    render(<Button shape="pill">藥丸</Button>);
    const button = screen.getByRole('button', { name: '藥丸' });

    expect(button).toHaveClass('rounded-full');
    expect(button).not.toHaveClass('rounded-2xl');
  });
});

describe('loading prop (#1010 AI review)', () => {
  test('loading disables the button and marks it aria-busy', () => {
    render(<Button loading>儲存中...</Button>);
    const button = screen.getByRole('button', { name: '儲存中...' });

    expect(button).toBeDisabled();
    expect(button).toHaveAttribute('aria-busy', 'true');
    // Busy keeps the normal primary fill and white text, even when a caller
    // overrides the plain disabled look.
    expect(button).toHaveClass(
      'bg-action-primary',
      'aria-busy:disabled:bg-action-primary',
      'aria-busy:disabled:text-text-white'
    );
  });

  test('not loading: no aria-busy, disabled follows the disabled prop', () => {
    const { rerender } = render(<Button loading={false}>儲存</Button>);
    const button = screen.getByRole('button', { name: '儲存' });
    expect(button).toBeEnabled();
    expect(button).not.toHaveAttribute('aria-busy');

    rerender(
      <Button loading={false} disabled>
        儲存
      </Button>
    );
    expect(button).toBeDisabled();
    expect(button).not.toHaveAttribute('aria-busy');
  });

  test('loading wins over disabled={false}', () => {
    render(
      <Button loading disabled={false}>
        送出中
      </Button>
    );
    expect(screen.getByRole('button', { name: '送出中' })).toBeDisabled();
  });

  test('does not forward `loading` to the DOM', () => {
    render(<Button loading>送出中</Button>);
    expect(screen.getByRole('button', { name: '送出中' })).not.toHaveAttribute(
      'loading'
    );
  });
});

describe('sizes (#1010)', () => {
  test('default size is 44px tall with 20px side padding', () => {
    render(<Button>一般</Button>);
    const button = screen.getByRole('button', { name: '一般' });

    expect(button).toHaveClass('h-11', 'px-5');
    expect(button).not.toHaveClass('h-10');
  });

  test('lg size is 48px tall with 15px / 22px text', () => {
    render(<Button size="lg">大型</Button>);
    const button = screen.getByRole('button', { name: '大型' });

    expect(button).toHaveClass('h-12', 'text-15');
    // text-15 is a font size, not a colour: the primary keeps its white text.
    expect(button).toHaveClass('text-text-white');
    expect(button).not.toHaveClass('h-11');
    expect(button).not.toHaveClass('text-sm');
  });

  test('sm and icon sizes are unchanged', () => {
    render(
      <>
        <Button size="sm">小</Button>
        <Button size="icon" aria-label="圖示" />
      </>
    );
    expect(screen.getByRole('button', { name: '小' })).toHaveClass(
      'h-9',
      'px-3'
    );
    expect(screen.getByRole('button', { name: '圖示' })).toHaveClass('size-10');
  });
});

describe('other variants keep their own colours (#1010)', () => {
  test('non-primary variants keep the regular weight', () => {
    render(<Button variant="outline">外框</Button>);
    const button = screen.getByRole('button', { name: '外框' });

    expect(button).toHaveClass('font-medium');
    expect(button).not.toHaveClass('bg-action-primary');
    expect(button).not.toHaveClass('text-text-white');
  });

  // Visual gate (#1010): no white-offset double ring on any variant. The
  // ring sits right outside the button; none of these fills is ring-coloured.
  // The primary uses the same ring in brand-700 (tested above).
  test.each(['destructive', 'outline', 'secondary', 'ghost', 'link'] as const)(
    '%s variant: one 2px ring-ring ring with no offset',
    (variant) => {
      render(<Button variant={variant}>焦點</Button>);
      const button = screen.getByRole('button', { name: '焦點' });

      expect(button).toHaveClass(
        'focus-visible:ring-2',
        'focus-visible:ring-ring',
        'focus-visible:ring-offset-0',
        'focus-visible:outline-none'
      );
      expect(button).not.toHaveClass('focus-visible:ring-offset-2');
      expect(button).not.toHaveClass('ring-offset-background-white');
    }
  );

  test('all variants share the 16px default radius', () => {
    render(
      <>
        <Button variant="outline">外框</Button>
        <Button variant="destructive">刪除</Button>
      </>
    );
    expect(screen.getByRole('button', { name: '外框' })).toHaveClass(
      'rounded-2xl'
    );
    expect(screen.getByRole('button', { name: '刪除' })).toHaveClass(
      'rounded-2xl'
    );
  });
});

test('destructive variant keeps its error fill and darkens on hover', () => {
  render(<Button variant="destructive">Destructive</Button>);
  const button = screen.getByRole('button', { name: 'Destructive' });

  expect(button).toHaveClass('bg-status-error-default');
  expect(button).toHaveClass('text-text-white');
  expect(button).toHaveClass('hover:bg-status-error-active');
});

test('outline variant keeps its border/background and gains a neutral hover fill', () => {
  render(<Button variant="outline">Outline</Button>);
  const button = screen.getByRole('button', { name: 'Outline' });

  expect(button).toHaveClass('border');
  expect(button).toHaveClass('bg-background-white');
  expect(button).toHaveClass('hover:bg-background-bottom');
  expect(button).toHaveClass('hover:text-text-primary');
});

test('secondary variant keeps its muted fill and hover opacity', () => {
  render(<Button variant="secondary">Secondary</Button>);
  const button = screen.getByRole('button', { name: 'Secondary' });

  expect(button).toHaveClass('bg-background-bottom');
  expect(button).toHaveClass('hover:bg-background-bottom/80');
});

test('ghost variant has no resting fill but gains the same neutral hover fill as outline', () => {
  render(<Button variant="ghost">Ghost</Button>);
  const button = screen.getByRole('button', { name: 'Ghost' });

  expect(button).toHaveClass('hover:bg-background-bottom');
  expect(button).toHaveClass('hover:text-text-primary');
  expect(button).not.toHaveClass('bg-background-white');
});

test('link variant stays text-only and underlines on hover', () => {
  render(<Button variant="link">Link</Button>);
  const button = screen.getByRole('button', { name: 'Link' });

  expect(button).toHaveClass('text-brand-500');
  expect(button).toHaveClass('hover:underline');
});

describe('cancel and dangerSoft variants (#1061)', () => {
  test('cancel: #F5F5F5 fill on desktop, no fill on mobile, #474D57 text, 44px / 16px / 14px Regular', () => {
    render(<Button variant="cancel">取消預約</Button>);
    const button = screen.getByRole('button', { name: '取消預約' });

    // Mobile: transparent; from sm up: background-bottom (#F5F5F5).
    expect(button).toHaveClass(
      'bg-transparent',
      'sm:bg-background-bottom',
      'text-text-secondary',
      'text-sm',
      'font-normal',
      'h-11',
      'rounded-2xl'
    );
    expect(button).not.toHaveClass('font-medium');
    expect(button).not.toHaveClass('bg-status-error-default');
    expect(button).not.toHaveClass('text-text-white');
  });

  test('dangerSoft: pale red #FEEFEC fill, dark red #A33018 text, 44px / 16px / 14px Regular', () => {
    render(<Button variant="dangerSoft">婉拒預約</Button>);
    const button = screen.getByRole('button', { name: '婉拒預約' });

    expect(button).toHaveClass(
      'bg-status-error-surface',
      'text-status-error-text',
      'text-sm',
      'font-normal',
      'h-11',
      'rounded-2xl'
    );
    expect(button).not.toHaveClass('font-medium');
    expect(button).not.toHaveClass('bg-status-error-default');
    expect(button).not.toHaveClass('text-text-white');
  });

  test.each(['cancel', 'dangerSoft'] as const)(
    '%s keeps the shared one-ring keyboard focus and a visible hover fill',
    (variant) => {
      render(<Button variant={variant}>焦點</Button>);
      const button = screen.getByRole('button', { name: '焦點' });

      expect(button).toHaveClass(
        'focus-visible:ring-2',
        'focus-visible:ring-ring',
        'focus-visible:ring-offset-0'
      );
      expect(button.className).toMatch(/hover:/);
    }
  );

  test('destructive is unchanged: solid error fill, white text, medium weight (delete account relies on it)', () => {
    render(<Button variant="destructive">刪除帳號</Button>);
    const button = screen.getByRole('button', { name: '刪除帳號' });

    expect(button).toHaveClass(
      'bg-status-error-default',
      'text-text-white',
      'font-medium',
      'hover:bg-status-error-active'
    );
    expect(button).not.toHaveClass('bg-status-error-surface');
    expect(button).not.toHaveClass('text-status-error-text');
    expect(button).not.toHaveClass('font-normal');
  });
});
