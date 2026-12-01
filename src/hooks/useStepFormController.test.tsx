import { zodResolver } from '@hookform/resolvers/zod';
import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import React from 'react';
import { useForm } from 'react-hook-form';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { z } from 'zod';

import { SelectField, TextField } from '@/components/profile/edit/Fields';
import { Form } from '@/components/ui/form';

import type { StepDefinition } from './useStepForm';
import { useStepFormController } from './useStepFormController';

const schema = z.object({
  name: z.string().min(1, '請輸入姓名'),
  years: z.string().min(1, '請選擇年資'),
});
type Values = z.infer<typeof schema>;

const STEPS: readonly StepDefinition<Values>[] = [
  { id: 'career', title: '職涯背景', fields: ['name', 'years'] },
  { id: 'done', title: '完成', fields: [] },
];

function Harness({ defaults }: { defaults: Values }) {
  const form = useForm<Values>({
    resolver: zodResolver(schema),
    defaultValues: defaults,
  });
  const controller = useStepFormController({
    form,
    steps: STEPS,
    isSaving: false,
    onSubmit: vi.fn(),
  });
  return (
    <Form {...form}>
      <form>
        <p data-testid="step">{controller.stepper.currentStep.title}</p>
        <div id="name">
          <TextField control={form.control} name="name" />
        </div>
        <div id="years">
          <SelectField
            form={form}
            name="years"
            placeholder="請選擇年資"
            options={[{ value: 'ONE', label: '1 年以下' }]}
          />
        </div>
        <button type="button" onClick={() => void controller.handleNext()}>
          下一步
        </button>
      </form>
    </Form>
  );
}

function mockRects(tops: Record<string, number>) {
  vi.spyOn(Element.prototype, 'getBoundingClientRect').mockImplementation(
    function (this: Element) {
      const top = tops[this.id] ?? 0;
      return {
        top,
        bottom: top + 60,
        left: 0,
        right: 0,
        width: 0,
        height: 60,
        x: 0,
        y: top,
        toJSON: () => ({}),
      } as DOMRect;
    }
  );
}

describe('useStepFormController: failed 下一步 (#1005)', () => {
  let scrollTo: ReturnType<typeof vi.fn>;

  beforeEach(() => {
    scrollTo = vi.fn();
    window.scrollTo = scrollTo as unknown as typeof window.scrollTo;
    Object.defineProperty(window, 'scrollY', {
      configurable: true,
      value: 1200,
    });
    Object.defineProperty(window, 'innerHeight', {
      configurable: true,
      value: 800,
    });
    document.documentElement.style.removeProperty('--banner-height');
  });

  afterEach(() => {
    vi.restoreAllMocks();
    document.documentElement.style.removeProperty('--banner-height');
  });

  it('moves focus to the first invalid select trigger and scrolls it below header + banner + 16px', async () => {
    document.documentElement.style.setProperty('--banner-height', '40px');
    mockRects({ years: -300 });
    render(<Harness defaults={{ name: 'Jack', years: '' }} />);

    fireEvent.click(screen.getByRole('button', { name: '下一步' }));

    const trigger = screen.getByRole('combobox');
    await waitFor(() => expect(trigger).toHaveFocus());
    expect(trigger).toHaveAttribute('aria-invalid', 'true');
    expect(scrollTo).toHaveBeenCalledWith(
      expect.objectContaining({ top: 1200 - 300 - (70 + 40 + 16) })
    );
    expect(screen.getByTestId('step')).toHaveTextContent('職涯背景');
  });

  it('focuses the first invalid field in step order (text input before select)', async () => {
    mockRects({ name: -500, years: -300 });
    render(<Harness defaults={{ name: '', years: '' }} />);

    fireEvent.click(screen.getByRole('button', { name: '下一步' }));

    const input = screen.getByRole('textbox');
    await waitFor(() => expect(input).toHaveFocus());
    expect(scrollTo).toHaveBeenLastCalledWith(
      expect.objectContaining({ top: 1200 - 500 - 86 })
    );
  });

  it('focuses without scrolling when the invalid field is already fully visible below the header', async () => {
    mockRects({ years: 300 });
    render(<Harness defaults={{ name: 'Jack', years: '' }} />);

    fireEvent.click(screen.getByRole('button', { name: '下一步' }));

    await waitFor(() => expect(screen.getByRole('combobox')).toHaveFocus());
    expect(scrollTo).not.toHaveBeenCalled();
  });
});
