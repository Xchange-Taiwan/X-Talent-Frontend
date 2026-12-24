import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import React from 'react';
import { useForm } from 'react-hook-form';
import { afterEach, describe, expect, it, vi } from 'vitest';

import { Form } from '@/components/ui/form';

import { ComboboxField, SelectField, TextField } from './Fields';

interface FormValues {
  location: string;
}

const manyOptions = Array.from({ length: 249 }, (_, i) => ({
  value: `country-${i}`,
  label: `Country ${i}`,
}));

function Harness({
  defaultValue = '',
  disabled = false,
}: {
  defaultValue?: string;
  disabled?: boolean;
}) {
  const form = useForm<FormValues>({
    defaultValues: { location: defaultValue },
    disabled,
  });
  return (
    <Form {...form}>
      <form>
        <ComboboxField
          form={form}
          name="location"
          placeholder="請選擇地區"
          searchPlaceholder="搜尋地區"
          options={manyOptions}
        />
        <span data-testid="touched">
          {String(Boolean(form.formState.touchedFields.location))}
        </span>
      </form>
    </Form>
  );
}

describe('ComboboxField', () => {
  it('does not mount any option on initial render, even with hundreds of options', () => {
    render(<Harness />);

    expect(screen.queryByText('Country 0')).not.toBeInTheDocument();
    expect(screen.queryByText('Country 248')).not.toBeInTheDocument();
    expect(document.querySelectorAll('[cmdk-item]')).toHaveLength(0);
  });

  it('shows the placeholder when nothing is selected', () => {
    render(<Harness />);

    expect(screen.getByText('請選擇地區')).toBeInTheDocument();
  });

  it('shows the selected option label without opening the popover', () => {
    render(<Harness defaultValue="country-7" />);

    expect(screen.getByText('Country 7')).toBeInTheDocument();
  });

  it('mounts the option list once opened, and lets the user pick a value', async () => {
    render(<Harness />);

    fireEvent.click(screen.getByRole('combobox'));

    await waitFor(() => {
      expect(screen.getByText('Country 0')).toBeInTheDocument();
    });

    fireEvent.click(screen.getByText('Country 3'));

    await waitFor(() => {
      expect(screen.getByRole('combobox')).toHaveTextContent('Country 3');
    });
  });

  it('marks the field as touched once the popover closes, for onTouched-mode validation', async () => {
    render(<Harness />);

    expect(screen.getByTestId('touched')).toHaveTextContent('false');

    fireEvent.click(screen.getByRole('combobox'));
    await waitFor(() => {
      expect(screen.getByText('Country 0')).toBeInTheDocument();
    });

    fireEvent.keyDown(screen.getByPlaceholderText('搜尋地區'), {
      key: 'Escape',
      code: 'Escape',
    });

    await waitFor(() => {
      expect(screen.getByTestId('touched')).toHaveTextContent('true');
    });
  });

  it('marks the field as touched after picking an option, not just on Escape', async () => {
    render(<Harness />);

    expect(screen.getByTestId('touched')).toHaveTextContent('false');

    fireEvent.click(screen.getByRole('combobox'));
    await waitFor(() => {
      expect(screen.getByText('Country 0')).toBeInTheDocument();
    });

    fireEvent.click(screen.getByText('Country 3'));

    await waitFor(() => {
      expect(screen.getByTestId('touched')).toHaveTextContent('true');
    });
  });

  it('disables the trigger when the field is disabled', () => {
    render(<Harness disabled />);

    expect(screen.getByRole('combobox')).toBeDisabled();
  });
});

// 上面那些案例走的都是桌機 popover —— src/test/setup.ts 的 matchMedia 一律回報
// 不成立。手機版改由底部面板轉譯，是這張票要修的主要路徑，表單綁定得分開驗證。
describe('ComboboxField on mobile', () => {
  afterEach(() => {
    vi.unstubAllGlobals();
  });

  function useMobileViewport(): void {
    vi.stubGlobal(
      'matchMedia',
      (query: string) =>
        ({
          matches: true,
          media: query,
          onchange: null,
          addEventListener() {},
          removeEventListener() {},
          addListener() {},
          removeListener() {},
          dispatchEvent: () => false,
        }) as unknown as MediaQueryList
    );
  }

  it('writes the picked value back to the form from inside the sheet', async () => {
    useMobileViewport();
    render(<Harness />);

    fireEvent.click(screen.getByRole('combobox'));

    // 面板是 dialog，不是 popover
    await waitFor(() => {
      expect(screen.getByRole('dialog')).toBeInTheDocument();
    });
    expect(
      screen.getByRole('heading', { name: '請選擇地區' })
    ).toBeInTheDocument();

    fireEvent.click(screen.getByText('Country 3'));

    await waitFor(() => {
      expect(screen.getByRole('combobox')).toHaveTextContent('Country 3');
    });
  });

  it('marks the field as touched when the sheet closes', async () => {
    useMobileViewport();
    render(<Harness />);

    expect(screen.getByTestId('touched')).toHaveTextContent('false');

    fireEvent.click(screen.getByRole('combobox'));
    await waitFor(() => {
      expect(screen.getByText('Country 0')).toBeInTheDocument();
    });

    fireEvent.click(screen.getByRole('button', { name: '關閉' }));

    await waitFor(() => {
      expect(screen.getByTestId('touched')).toHaveTextContent('true');
    });
  });
});

describe('invalid select / combobox triggers (#1005)', () => {
  interface InvalidValues {
    location: string;
    years: string;
  }

  function InvalidHarness({ invalid }: { invalid: boolean }) {
    const form = useForm<InvalidValues>({
      defaultValues: { location: '', years: '' },
    });
    React.useEffect(() => {
      if (invalid) {
        form.setError('location', { type: 'manual', message: '地區為必填' });
        form.setError('years', { type: 'manual', message: '年資為必填' });
      }
    }, [form, invalid]);
    return (
      <Form {...form}>
        <form>
          <ComboboxField
            form={form}
            name="location"
            placeholder="請選擇地區"
            options={manyOptions}
          />
          <SelectField
            form={form}
            name="years"
            placeholder="請選擇年資"
            options={[{ value: 'ONE', label: '1 年以下' }]}
          />
        </form>
      </Form>
    );
  }

  const INVALID_BORDER = 'aria-[invalid=true]:border-status-error-default';

  it('gives both triggers the error border style, applied only while aria-invalid is true', async () => {
    const { rerender } = render(<InvalidHarness invalid={false} />);
    const [combobox, select] = screen.getAllByRole('combobox');
    expect(combobox).toHaveClass(INVALID_BORDER);
    expect(select).toHaveClass(INVALID_BORDER);
    expect(combobox).toHaveAttribute('aria-invalid', 'false');
    expect(select).toHaveAttribute('aria-invalid', 'false');

    rerender(<InvalidHarness invalid />);
    await waitFor(() => {
      expect(screen.getAllByRole('combobox')[0]).toHaveAttribute(
        'aria-invalid',
        'true'
      );
    });
    expect(screen.getAllByRole('combobox')[1]).toHaveAttribute(
      'aria-invalid',
      'true'
    );
    expect(screen.getByText('地區為必填')).toBeInTheDocument();
    expect(screen.getByText('年資為必填')).toBeInTheDocument();
  });

  it('gives the combobox and select triggers the shared Q10 field look (#1010)', () => {
    render(<InvalidHarness invalid={false} />);
    for (const trigger of screen.getAllByRole('combobox')) {
      expect(trigger).toHaveClass(
        'rounded-2xl',
        'border-text-tertiary',
        'text-text-secondary',
        'h-12',
        'md:h-11',
        'text-base',
        'md:text-sm',
        'tracking-[0.05em]',
        'focus-visible:ring-2',
        'focus-visible:ring-brand-700',
        'focus-visible:ring-offset-0'
      );
      expect(trigger).not.toHaveClass('rounded-lg');
      expect(trigger).not.toHaveClass('border-background-border');
      expect(trigger).not.toHaveClass('focus-visible:ring-offset-2');
    }
  });
});

describe('TextField letter-spacing (#1010)', () => {
  function TextHarness({ autoComplete }: { autoComplete?: string }) {
    const form = useForm<{ name: string }>({ defaultValues: { name: '' } });
    return (
      <Form {...form}>
        <form>
          <TextField
            control={form.control}
            name="name"
            autoComplete={autoComplete}
            placeholder="請輸入"
          />
        </form>
      </Form>
    );
  }

  it('keeps normal tracking on the name field (autoComplete="name")', () => {
    render(<TextHarness autoComplete="name" />);
    const input = screen.getByPlaceholderText('請輸入');
    expect(input).toHaveClass('tracking-normal', 'rounded-2xl');
    expect(input).not.toHaveClass('rounded-lg');
  });

  it('uses 5% tracking on Chinese text fields', () => {
    render(<TextHarness />);
    expect(screen.getByPlaceholderText('請輸入')).toHaveClass(
      'tracking-[0.05em]'
    );
  });
});

describe('SelectField spacing (#1007)', () => {
  function SpacingHarness({ error }: { error?: string }) {
    const form = useForm<{ years: string }>({
      defaultValues: { years: '' },
    });
    React.useEffect(() => {
      if (error) form.setError('years', { type: 'manual', message: error });
    }, [error, form]);
    return (
      <Form {...form}>
        <form>
          <SelectField
            form={form}
            name="years"
            placeholder="請選擇年資"
            options={[{ value: 'ONE', label: '1 年以下' }]}
          />
        </form>
      </Form>
    );
  }

  it('lays its item out with a flex gap, not space-y: Radix Select appends a hidden native <select>, so space-y left an 8px margin under the trigger', () => {
    render(<SpacingHarness />);
    const trigger = screen.getByRole('combobox');
    const item = trigger.closest('[data-form-item]') as HTMLElement;
    expect(item).toHaveClass('flex', 'flex-col', 'gap-2', 'space-y-0');
    expect(item.className).not.toMatch(/(^|\s)space-y-2(\s|$)/);
    // The hidden native <select> still follows the trigger in the item.
    const nativeSelect = item.querySelector('select');
    expect(nativeSelect).not.toBeNull();
    expect(nativeSelect).toHaveAttribute('aria-hidden', 'true');
    expect(nativeSelect!.style.position).toBe('absolute');
    expect(nativeSelect!.className).toBe('');
  });

  it('keeps the error message in the same flex column, under the trigger', async () => {
    render(<SpacingHarness error="年資為必填" />);
    const message = await screen.findByText('年資為必填');
    const item = screen.getByRole('combobox').closest('[data-form-item]');
    expect(message.parentElement).toBe(item);
    expect(message).not.toHaveClass('mt-2');
  });
});

describe('TextField readOnly (#1067)', () => {
  function ReadOnlyHarness({ readOnly }: { readOnly?: boolean }) {
    const form = useForm<{ name: string }>({ defaultValues: { name: '' } });
    return (
      <Form {...form}>
        <form>
          <TextField
            control={form.control}
            name="name"
            placeholder="請輸入姓名"
            readOnly={readOnly}
          />
        </form>
      </Form>
    );
  }

  it('does not take typing while readOnly', async () => {
    const user = userEvent.setup();
    render(<ReadOnlyHarness readOnly />);
    const input = screen.getByPlaceholderText('請輸入姓名');
    expect(input).toHaveAttribute('readonly');
    await user.type(input, '小明');
    expect(input).toHaveValue('');
  });

  it('takes typing by default', async () => {
    const user = userEvent.setup();
    render(<ReadOnlyHarness />);
    const input = screen.getByPlaceholderText('請輸入姓名');
    expect(input).not.toHaveAttribute('readonly');
    await user.type(input, '小明');
    expect(input).toHaveValue('小明');
  });
});
