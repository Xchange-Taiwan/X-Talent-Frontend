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

function Harness({
  defaults,
  inScrollArea = false,
}: {
  defaults: Values;
  /** Wrap the fields in the step card's scrolling area (#1020). */
  inScrollArea?: boolean;
}) {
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
  const fields = (
    <>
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
    </>
  );
  return (
    <Form {...form}>
      <form>
        <p data-testid="step">{controller.stepper.currentStep.title}</p>
        {inScrollArea ? (
          <div data-testid="scroll-area" data-step-form-scroll="">
            {fields}
          </div>
        ) : (
          fields
        )}
        <button type="button" onClick={() => void controller.handleNext()}>
          下一步
        </button>
      </form>
    </Form>
  );
}

/**
 * Shared window stubs for every describe: a `window.scrollTo` spy (returned,
 * cleared before each test), scrollY 1200, innerHeight 800 and an optional
 * announcement banner height. Spies and the banner are reset after each test.
 */
function setupViewport({ bannerHeight }: { bannerHeight?: number } = {}) {
  const scrollTo = vi.fn();
  beforeEach(() => {
    scrollTo.mockClear();
    window.scrollTo = scrollTo as unknown as typeof window.scrollTo;
    Object.defineProperty(window, 'scrollY', {
      configurable: true,
      value: 1200,
    });
    Object.defineProperty(window, 'innerHeight', {
      configurable: true,
      value: 800,
    });
    if (bannerHeight === undefined) {
      document.documentElement.style.removeProperty('--banner-height');
    } else {
      document.documentElement.style.setProperty(
        '--banner-height',
        `${bannerHeight}px`
      );
    }
  });
  afterEach(() => {
    vi.restoreAllMocks();
    document.documentElement.style.removeProperty('--banner-height');
  });
  return scrollTo;
}

type MockRect = number | { top: number; height: number };

/** The mockRects key of one element: its id, data-testid, or `item:<input name>` for a FormItem. */
function rectKeys(element: Element): string[] {
  const keys: string[] = [];
  if (element.id) keys.push(element.id);
  const testId = (element as HTMLElement).dataset?.testid;
  if (testId) keys.push(testId);
  if (element.hasAttribute('data-form-item')) {
    const name = element.querySelector('input[name]')?.getAttribute('name');
    if (name) keys.push(`item:${name}`);
  }
  return keys;
}

/**
 * Mocks getBoundingClientRect by element id, data-testid or `item:<name>`
 * (the FormItem holding that input). A value is a top (60px tall) or
 * { top, height }. An unmapped element takes the rect of its closest mapped
 * ancestor (a FormItem inside a wrapper sits where the wrapper is), else 0.
 */
function mockRects(rects: Record<string, MockRect>) {
  vi.spyOn(Element.prototype, 'getBoundingClientRect').mockImplementation(
    function (this: Element) {
      const mappedAncestor = (node: Element | null): MockRect | undefined => {
        if (!node) return undefined;
        const key = rectKeys(node).find((k) => k in rects);
        return key ? rects[key] : mappedAncestor(node.parentElement);
      };
      const value = mappedAncestor(this);
      const { top, height } =
        typeof value === 'object' ? value : { top: value ?? 0, height: 60 };
      return {
        top,
        bottom: top + height,
        left: 0,
        right: 0,
        width: 0,
        height,
        x: 0,
        y: top,
        toJSON: () => ({}),
      } as DOMRect;
    }
  );
}

describe('useStepFormController: failed 下一步 (#1005)', () => {
  const scrollTo = setupViewport();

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

  it('keeps a single-field wrapper whole: scrolls to the wrapper top (its title), not to the field inside it', async () => {
    // e.g. a Section with the 「姓名」 title above one input.
    mockRects({ name: -300, 'item:name': -260 });
    render(<Harness defaults={{ name: '', years: 'ONE' }} />);

    fireEvent.click(screen.getByRole('button', { name: '下一步' }));

    await waitFor(() => expect(screen.getByRole('textbox')).toHaveFocus());
    expect(scrollTo).toHaveBeenLastCalledWith(
      expect.objectContaining({ top: 1200 - 300 - 86 })
    );
  });
});

describe('useStepFormController: invalid field inside the step card scroll area (#1020)', () => {
  const scrollTo = setupViewport();

  it('scrolls the card content area so the field is fully in view (16px clear of its bottom edge)', async () => {
    // The area spans 100..400; the invalid field sits at 500..560, below it.
    mockRects({
      'scroll-area': { top: 100, height: 300 },
      years: { top: 500, height: 60 },
    });
    render(<Harness defaults={{ name: 'Jack', years: '' }} inScrollArea />);

    fireEvent.click(screen.getByRole('button', { name: '下一步' }));

    await waitFor(() => expect(screen.getByRole('combobox')).toHaveFocus());
    // 560 - (400 - 16) = 176px.
    expect(screen.getByTestId('scroll-area').scrollTop).toBe(176);
  });

  it('leaves the card content area where it is when the field is already in view', async () => {
    mockRects({
      'scroll-area': { top: 100, height: 300 },
      years: { top: 200, height: 60 },
    });
    render(<Harness defaults={{ name: 'Jack', years: '' }} inScrollArea />);

    fireEvent.click(screen.getByRole('button', { name: '下一步' }));

    await waitFor(() => expect(screen.getByRole('combobox')).toHaveFocus());
    expect(screen.getByTestId('scroll-area').scrollTop).toBe(0);
    // Nothing moves, in the card or in the window.
    expect(scrollTo).not.toHaveBeenCalled();
  });

  it('scrolls the card content area back up when the invalid field is above its visible part, keeping 16px of air above it', async () => {
    // The area spans 100..400 and is scrolled down; the invalid field sits
    // at 40..100, above its top edge.
    mockRects({
      'scroll-area': { top: 100, height: 300 },
      years: { top: 40, height: 60 },
    });
    render(<Harness defaults={{ name: 'Jack', years: '' }} inScrollArea />);
    const area = screen.getByTestId('scroll-area');
    area.scrollTop = 300;

    fireEvent.click(screen.getByRole('button', { name: '下一步' }));

    await waitFor(() => expect(screen.getByRole('combobox')).toHaveFocus());
    // 40 - (100 + 16) = -76px: 300 -> 224.
    expect(area.scrollTop).toBe(224);
  });
});

// A step-level wrapper holding several fields (work experiences, links) can
// be taller than the viewport. The reveal targets the invalid field's own
// FormItem (label + control + message), not the wrapper top (#1005 QA).
const workSchema = z.object({
  work_experiences: z.array(z.object({ job: z.string().min(1, '請輸入職稱') })),
});
type WorkValues = z.infer<typeof workSchema>;

const WORK_STEPS: readonly StepDefinition<WorkValues>[] = [
  { id: 'work', title: '工作經驗', fields: ['work_experiences'] },
  { id: 'done', title: '完成', fields: [] },
];

function WorkHarness() {
  const form = useForm<WorkValues>({
    resolver: zodResolver(workSchema),
    defaultValues: { work_experiences: [{ job: '工程師' }, { job: '' }] },
  });
  const controller = useStepFormController({
    form,
    steps: WORK_STEPS,
    isSaving: false,
    onSubmit: vi.fn(),
  });
  return (
    <Form {...form}>
      <form>
        <div id="work_experiences">
          <p>工作經驗</p>
          <TextField control={form.control} name="work_experiences.0.job" />
          <TextField control={form.control} name="work_experiences.1.job" />
        </div>
        <button type="button" onClick={() => void controller.handleNext()}>
          下一步
        </button>
      </form>
    </Form>
  );
}

describe('useStepFormController: failed 下一步 in a wrapper taller than the viewport (#1005)', () => {
  const scrollTo = setupViewport();

  it('scrolls the invalid field item below the header, not the wrapper top (which would leave the field off-screen)', async () => {
    // Wrapper top visible, bottom cut off; the 2nd entry's field is below
    // the fold. Revealing the wrapper top would scroll only 14px.
    mockRects({
      work_experiences: { top: 100, height: 1500 },
      'item:work_experiences.1.job': { top: 1000, height: 90 },
    });
    render(<WorkHarness />);

    fireEvent.click(screen.getByRole('button', { name: '下一步' }));

    const inputs = screen.getAllByRole('textbox');
    await waitFor(() => expect(inputs[1]).toHaveFocus());
    expect(scrollTo).toHaveBeenCalledTimes(1);
    expect(scrollTo).toHaveBeenLastCalledWith(
      expect.objectContaining({ top: 1200 + 1000 - 86 })
    );
  });

  it('does not scroll when the invalid field item is fully visible, even if the wrapper top is under the header', async () => {
    mockRects({
      work_experiences: { top: -500, height: 1500 },
      'item:work_experiences.1.job': { top: 400, height: 90 },
    });
    render(<WorkHarness />);

    fireEvent.click(screen.getByRole('button', { name: '下一步' }));

    const inputs = screen.getAllByRole('textbox');
    await waitFor(() => expect(inputs[1]).toHaveFocus());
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
  const scrollTo = setupViewport({ bannerHeight: 40 });

  it('focuses the invalid field (not the step title) and the last scroll targets that field, even when it was visible in the old viewport', async () => {
    // The card top sits under the header (would trigger the card reveal) and
    // the field is "visible" in the pre-jump viewport (would be skipped by a
    // plain visibility check).
    mockRects({ years: 300, 'step-form-card': -400 });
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

  it('scrolls the stepper card top below the header instead when the field still fits fully in the viewport (step title and progress stay visible)', async () => {
    // Card at -100: putting it at 126 shifts the page by 226, so the field
    // (300..360) lands at 526..586, inside the 800px viewport.
    mockRects({ years: 300, 'step-form-card': -100 });
    render(<JumpBackHarness onSubmit={vi.fn()} />);

    fireEvent.click(screen.getByRole('button', { name: '完成建立' }));

    const trigger = await screen.findByRole('combobox');
    await waitFor(() => expect(trigger).toHaveFocus());
    expect(scrollTo).toHaveBeenLastCalledWith(
      expect.objectContaining({ top: 1200 - 100 - (70 + 40 + 16) })
    );
  });

  it('reveals the field itself when the card top position would push the field out of the viewport', async () => {
    // Card at -400: shifting by 526 would put the field at 826..886 (> 800).
    mockRects({ years: 300, 'step-form-card': -400 });
    render(<JumpBackHarness onSubmit={vi.fn()} />);

    fireEvent.click(screen.getByRole('button', { name: '完成建立' }));

    const trigger = await screen.findByRole('combobox');
    await waitFor(() => expect(trigger).toHaveFocus());
    expect(scrollTo).toHaveBeenLastCalledWith(
      expect.objectContaining({ top: 1200 + 300 - (70 + 40 + 16) })
    );
  });
});

/** Renders its children only after a delay, like a lazily loaded section. */
function Deferred({ children }: { children: React.ReactNode }) {
  const [ready, setReady] = React.useState(false);
  React.useEffect(() => {
    const timer = setTimeout(() => setReady(true), 120);
    return () => clearTimeout(timer);
  }, []);
  return ready ? <>{children}</> : <div>loading</div>;
}

function LazyJumpBackHarness() {
  const form = useForm<Values>({
    resolver: zodResolver(schema),
    defaultValues: { name: 'Jack', years: '' },
  });
  const controller = useStepFormController({
    form,
    steps: JUMP_STEPS,
    initialIndex: 1,
    isSaving: false,
    onSubmit: vi.fn(),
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
          <Deferred>
            <SelectField
              form={form}
              name="years"
              placeholder="請選擇年資"
              options={[{ value: 'ONE', label: '1 年以下' }]}
            />
          </Deferred>
        </div>
      ) : (
        <div id="name">
          <TextField control={form.control} name="name" />
        </div>
      )}
    </StepForm>
  );
}

describe('useStepFormController: jump back to a lazily mounted step (#1005)', () => {
  const scrollTo = setupViewport();

  it('waits for the field to mount before focusing it (a lazy section is still loading on the first frame)', async () => {
    render(<LazyJumpBackHarness />);

    fireEvent.click(screen.getByRole('button', { name: '完成建立' }));

    const trigger = await screen.findByRole('combobox');
    await waitFor(() => expect(trigger).toHaveFocus());
    expect(trigger).toHaveAttribute('aria-invalid', 'true');
  });

  it('stops polling after REVEAL_MOUNT_TIMEOUT_MS when the field never mounts, and clears the pending reveal', async () => {
    const realNow = Date.now.bind(Date);
    let skew = 0;
    vi.spyOn(Date, 'now').mockImplementation(() => realNow() + skew);
    const raf = vi.spyOn(window, 'requestAnimationFrame');
    render(<PollingHarness yearsReady={false} />);

    fireEvent.click(screen.getByRole('button', { name: '完成建立' }));

    await screen.findByRole('heading', { level: 2, name: '職涯背景' });
    expect(screen.getByTestId('skip-step-reveal')).toHaveTextContent('true');
    await waitForMoreFrames(raf);

    // Past the 3000ms budget: the next frame gives up waiting.
    skew = 3001;
    await waitFor(() =>
      expect(screen.getByTestId('skip-step-reveal')).toHaveTextContent('false')
    );
    const settled = raf.mock.calls.length;
    await sleepMs(100);
    expect(raf.mock.calls.length).toBe(settled);

    // The next step change is a normal one: the shell focuses the step title.
    fireEvent.click(screen.getByRole('button', { name: '上一步' }));
    await waitFor(() =>
      expect(
        screen.getByRole('heading', { level: 2, name: '開始' })
      ).toHaveFocus()
    );
  });

  it('cancels the latest polling frame when the user presses 上一步 while waiting, and never focuses or scrolls to the old field once it mounts', async () => {
    const raf = vi.spyOn(window, 'requestAnimationFrame');
    const cancel = vi.spyOn(window, 'cancelAnimationFrame');
    const { rerender } = render(
      <PollingHarness yearsReady={false} keepYearsMounted />
    );

    fireEvent.click(screen.getByRole('button', { name: '完成建立' }));

    await screen.findByRole('heading', { level: 2, name: '職涯背景' });
    await waitForMoreFrames(raf);
    cancel.mockClear();
    const latestFrame = raf.mock.results.at(-1)?.value as number;

    fireEvent.click(screen.getByRole('button', { name: '上一步' }));

    expect(cancel).toHaveBeenCalledWith(latestFrame);
    const intro = await screen.findByRole('heading', {
      level: 2,
      name: '開始',
    });
    await waitFor(() => expect(intro).toHaveFocus());
    expect(screen.getByTestId('skip-step-reveal')).toHaveTextContent('false');
    const framesAfterLeave = raf.mock.calls.length;
    scrollTo.mockClear();

    // The old step's lazy control finishes loading after the user left.
    rerender(<PollingHarness yearsReady keepYearsMounted />);
    const trigger = await screen.findByRole('combobox');
    await sleepMs(100);

    expect(raf.mock.calls.length).toBe(framesAfterLeave);
    expect(trigger).not.toHaveFocus();
    expect(intro).toHaveFocus();
    expect(scrollTo).not.toHaveBeenCalled();
  });

  it('stops polling without act warnings when unmounted while waiting', async () => {
    const raf = vi.spyOn(window, 'requestAnimationFrame');
    const consoleError = vi.spyOn(console, 'error');
    const { unmount } = render(<PollingHarness yearsReady={false} />);

    fireEvent.click(screen.getByRole('button', { name: '完成建立' }));

    await screen.findByRole('heading', { level: 2, name: '職涯背景' });
    await waitForMoreFrames(raf);
    unmount();
    const framesAtUnmount = raf.mock.calls.length;
    await sleepMs(100);

    expect(raf.mock.calls.length).toBe(framesAtUnmount);
    expect(consoleError.mock.calls.flat().map(String).join('\n')).not.toMatch(
      /act\(|not wrapped|unmounted component/
    );
  });
});

const sleepMs = (ms: number) =>
  new Promise<void>((resolve) => setTimeout(resolve, ms));

/** Waits until the rAF spy has seen a few more frames (polling is running). */
async function waitForMoreFrames(raf: { mock: { calls: unknown[] } }) {
  const before = raf.mock.calls.length;
  await waitFor(() =>
    expect(raf.mock.calls.length).toBeGreaterThan(before + 2)
  );
}

const POLLING_STEPS: readonly StepDefinition<Values>[] = [
  { id: 'intro', title: '開始', fields: [] },
  { id: 'career', title: '職涯背景', fields: ['years'] },
  { id: 'profile', title: '個人資料', fields: ['name'] },
];

/**
 * 完成建立 on the last step jumps back to 職涯背景, whose lazy control only
 * mounts once `yearsReady` is true. `keepYearsMounted` keeps that field's
 * wrapper rendered on every step (so it can finish loading after the user
 * left). Exposes `skipStepReveal` (true while a reveal is pending).
 */
function PollingHarness({
  yearsReady,
  keepYearsMounted = false,
}: {
  yearsReady: boolean;
  keepYearsMounted?: boolean;
}) {
  const form = useForm<Values>({
    resolver: zodResolver(schema),
    defaultValues: { name: 'Jack', years: '' },
  });
  const controller = useStepFormController({
    form,
    steps: POLLING_STEPS,
    initialIndex: 2,
    isSaving: false,
    onSubmit: vi.fn(),
  });
  const { currentStep } = controller.stepper;
  return (
    <StepForm
      form={form}
      controller={controller}
      steps={POLLING_STEPS}
      isSubmitting={false}
    >
      <p data-testid="skip-step-reveal">{String(controller.skipStepReveal)}</p>
      {(keepYearsMounted || currentStep.id === 'career') && (
        <div id="years">
          {yearsReady ? (
            <SelectField
              form={form}
              name="years"
              placeholder="請選擇年資"
              options={[{ value: 'ONE', label: '1 年以下' }]}
            />
          ) : (
            <div>loading</div>
          )}
        </div>
      )}
      {currentStep.id === 'profile' && (
        <div id="name">
          <TextField control={form.control} name="name" />
        </div>
      )}
    </StepForm>
  );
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
  const scrollTo = setupViewport({ bannerHeight: 40 });

  it('nested object (links.linkedin): shows the child error, marks and focuses the child input, scrolls to the wrapper', async () => {
    mockRects({ links: 250, 'step-form-card': -400 });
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
    mockRects({ work_experiences: 420, 'step-form-card': -400 });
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
