import { zodResolver } from '@hookform/resolvers/zod';
import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import React from 'react';
import { useForm } from 'react-hook-form';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { z } from 'zod';

import { StepForm } from '@/components/form-stepper/StepForm';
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

// The final 完成建立 validates every step and jumps back to the first one with
// an error. StepFormShell (heading focus + card reveal on step change) and
// the controller (field focus + reveal) must not race: the field wins.
const JUMP_STEPS: readonly StepDefinition<Values>[] = [
  { id: 'career', title: '職涯背景', fields: ['years'] },
  { id: 'profile', title: '個人資料', fields: ['name'] },
];

function JumpBackHarness({ onSubmit }: { onSubmit: () => void }) {
  const form = useForm<Values>({
    resolver: zodResolver(schema),
    defaultValues: { name: 'Jack', years: '' },
  });
  const controller = useStepFormController({
    form,
    steps: JUMP_STEPS,
    initialIndex: 1,
    isSaving: false,
    onSubmit,
  });
  const { currentStep } = controller.stepper;
  return (
    <StepForm
      form={form}
      controller={controller}
      steps={JUMP_STEPS}
      isSubmitting={false}
    >
      {currentStep.id === 'career' ? (
        <div id="years">
          <SelectField
            form={form}
            name="years"
            placeholder="請選擇年資"
            options={[{ value: 'ONE', label: '1 年以下' }]}
          />
        </div>
      ) : (
        <div id="name">
          <TextField control={form.control} name="name" />
        </div>
      )}
    </StepForm>
  );
}

describe('useStepFormController: 完成建立 jumps back to an invalid step (#1003, #1005)', () => {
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
    document.documentElement.style.setProperty('--banner-height', '40px');
  });

  afterEach(() => {
    vi.restoreAllMocks();
    document.documentElement.style.removeProperty('--banner-height');
  });

  it('focuses the invalid field (not the step title) and the last scroll targets that field, even when it was visible in the old viewport', async () => {
    // The card top sits under the header (would trigger the card reveal) and
    // the field is "visible" in the pre-jump viewport (would be skipped by a
    // plain visibility check).
    vi.spyOn(Element.prototype, 'getBoundingClientRect').mockImplementation(
      function (this: Element) {
        const top =
          this.id === 'years'
            ? 300
            : (this as HTMLElement).dataset?.testid === 'step-form-card'
              ? -400
              : 0;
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
    const onSubmit = vi.fn();
    render(<JumpBackHarness onSubmit={onSubmit} />);

    fireEvent.click(screen.getByRole('button', { name: '完成建立' }));

    expect(
      await screen.findByRole('heading', { level: 2, name: '職涯背景' })
    ).toBeInTheDocument();
    const trigger = screen.getByRole('combobox');
    await waitFor(() => expect(trigger).toHaveFocus());
    expect(trigger).toHaveAttribute('aria-invalid', 'true');
    expect(
      screen.getByRole('heading', { level: 2, name: '職涯背景' })
    ).not.toHaveFocus();
    expect(scrollTo).toHaveBeenLastCalledWith(
      expect.objectContaining({ top: 1200 + 300 - (70 + 40 + 16) })
    );
    // The step change's card reveal is skipped: the controller owns the scroll.
    expect(scrollTo).not.toHaveBeenCalledWith(
      expect.objectContaining({ top: 1200 - 400 - (70 + 40 + 16) })
    );
    expect(onSubmit).not.toHaveBeenCalled();
  });

  it('lands the field exactly header + banner + 16px down even while the step content still has its slide-in transform', async () => {
    // Mid-animation the content is translated +8px, so the field renders at
    // 308 but settles at 300; the reveal must use the settled position.
    mockRectsById({ years: 308 });
    mockStepContentTransform('matrix(1, 0, 0, 1, 0, 8)');
    render(<JumpBackHarness onSubmit={vi.fn()} />);

    fireEvent.click(screen.getByRole('button', { name: '完成建立' }));

    await waitFor(() => expect(screen.getByRole('combobox')).toHaveFocus());
    expect(scrollTo).toHaveBeenLastCalledWith(
      expect.objectContaining({ top: 1200 + 300 - (70 + 40 + 16) })
    );
  });
});

function mockRectsById(tops: Record<string, number>) {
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

function mockStepContentTransform(transform: string) {
  const realGetComputedStyle = window.getComputedStyle.bind(window);
  vi.spyOn(window, 'getComputedStyle').mockImplementation((element, pseudo) => {
    const style = realGetComputedStyle(element, pseudo);
    if (!(element as Element).hasAttribute?.('data-step-content')) return style;
    return new Proxy(style, {
      get(target, key) {
        if (key === 'transform') return transform;
        const value = Reflect.get(target, key) as unknown;
        return typeof value === 'function' ? value.bind(target) : value;
      },
    });
  });
}

// Steps whose `fields` list a parent path: a nested object (links.linkedin)
// and an array of objects (work_experiences[0].job). The jump-back must show
// the child error, mark the child input invalid and focus it.
const nestedSchema = z.object({
  links: z.object({
    linkedin: z.string().url('請輸入有效的 LinkedIn 網址'),
  }),
  work_experiences: z.array(z.object({ job: z.string().min(1, '請輸入職稱') })),
});
type NestedValues = z.infer<typeof nestedSchema>;

const NESTED_STEPS: readonly StepDefinition<NestedValues>[] = [
  { id: 'links', title: '個人連結', fields: ['links'] },
  { id: 'work', title: '工作經驗', fields: ['work_experiences'] },
  { id: 'done', title: '確認', fields: [] },
];

function NestedHarness({ defaults }: { defaults: NestedValues }) {
  const form = useForm<NestedValues>({
    resolver: zodResolver(nestedSchema),
    defaultValues: defaults,
  });
  const controller = useStepFormController({
    form,
    steps: NESTED_STEPS,
    initialIndex: 2,
    isSaving: false,
    onSubmit: vi.fn(),
  });
  const { currentStep } = controller.stepper;
  return (
    <StepForm
      form={form}
      controller={controller}
      steps={NESTED_STEPS}
      isSubmitting={false}
    >
      {currentStep.id === 'links' && (
        <div id="links">
          <TextField control={form.control} name="links.linkedin" />
        </div>
      )}
      {currentStep.id === 'work' && (
        <div id="work_experiences">
          <TextField control={form.control} name="work_experiences.0.job" />
        </div>
      )}
      {currentStep.id === 'done' && <p>ready</p>}
    </StepForm>
  );
}

describe('useStepFormController: jump back to nested / array fields (#1005)', () => {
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
    document.documentElement.style.setProperty('--banner-height', '40px');
  });

  afterEach(() => {
    vi.restoreAllMocks();
    document.documentElement.style.removeProperty('--banner-height');
  });

  it('nested object (links.linkedin): shows the child error, marks and focuses the child input, scrolls to the wrapper', async () => {
    mockRectsById({ links: 250 });
    render(
      <NestedHarness
        defaults={{
          links: { linkedin: 'not-a-url' },
          work_experiences: [{ job: '工程師' }],
        }}
      />
    );

    fireEvent.click(screen.getByRole('button', { name: '完成建立' }));

    expect(
      await screen.findByText('請輸入有效的 LinkedIn 網址')
    ).toBeInTheDocument();
    const input = screen.getByRole('textbox');
    await waitFor(() => expect(input).toHaveFocus());
    expect(input).toHaveAttribute('aria-invalid', 'true');
    expect(scrollTo).toHaveBeenLastCalledWith(
      expect.objectContaining({ top: 1200 + 250 - (70 + 40 + 16) })
    );
  });

  it('array of objects (work_experiences[0].job): shows the child error, marks and focuses the child input, scrolls to the wrapper', async () => {
    mockRectsById({ work_experiences: 420 });
    render(
      <NestedHarness
        defaults={{
          links: { linkedin: 'https://www.linkedin.com/in/jack' },
          work_experiences: [{ job: '' }],
        }}
      />
    );

    fireEvent.click(screen.getByRole('button', { name: '完成建立' }));

    expect(
      await screen.findByRole('heading', { level: 2, name: '工作經驗' })
    ).toBeInTheDocument();
    expect(await screen.findByText('請輸入職稱')).toBeInTheDocument();
    const input = screen.getByRole('textbox');
    await waitFor(() => expect(input).toHaveFocus());
    expect(input).toHaveAttribute('aria-invalid', 'true');
    expect(scrollTo).toHaveBeenLastCalledWith(
      expect.objectContaining({ top: 1200 + 420 - (70 + 40 + 16) })
    );
  });
});
