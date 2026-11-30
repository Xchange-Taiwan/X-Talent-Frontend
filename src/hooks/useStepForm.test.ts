import { zodResolver } from '@hookform/resolvers/zod';
import { act, renderHook } from '@testing-library/react';
import { useForm } from 'react-hook-form';
import { afterEach, describe, expect, it, vi } from 'vitest';
import * as z from 'zod';

import {
  STEP_SETTLE_MS,
  type StepDefinition,
  useStepForm,
} from './useStepForm';

const schema = z.object({
  name: z.string().min(1, '請輸入姓名'),
  city: z.string().min(1, '請選擇城市'),
  bio: z.string().optional(),
});
type Values = z.infer<typeof schema>;

const steps: readonly StepDefinition<Values>[] = [
  { id: 'identity', title: '身分資料', fields: ['name'] },
  { id: 'basic', title: '基本資料', fields: ['city'] },
  { id: 'extra', title: '補充', fields: [] },
];

function setup(defaults: Partial<Values> = {}) {
  return renderHook(() => {
    const form = useForm<Values>({
      resolver: zodResolver(schema),
      defaultValues: { name: '', city: '', bio: '', ...defaults },
    });
    const stepper = useStepForm({ form, steps });
    return { form, stepper };
  });
}

describe('useStepForm', () => {
  it('starts on the first step and exposes step metadata', () => {
    const { result } = setup();
    expect(result.current.stepper.currentIndex).toBe(0);
    expect(result.current.stepper.currentStep.id).toBe('identity');
    expect(result.current.stepper.isFirstStep).toBe(true);
    expect(result.current.stepper.isLastStep).toBe(false);
    expect(result.current.stepper.totalSteps).toBe(3);
  });

  it('does not advance when the current step has invalid fields', async () => {
    const { result } = setup();
    let advanced = true;
    await act(async () => {
      advanced = await result.current.stepper.goNext();
    });
    expect(advanced).toBe(false);
    expect(result.current.stepper.currentIndex).toBe(0);
    expect(result.current.form.getFieldState('name').error?.message).toBe(
      '請輸入姓名'
    );
  });

  it('only validates the fields that belong to the current step', async () => {
    const { result } = setup({ name: 'Jack' });
    await act(async () => {
      await result.current.stepper.goNext();
    });
    expect(result.current.stepper.currentIndex).toBe(1);
    // city belongs to step 2 and must not be flagged while leaving step 1
    expect(result.current.form.getFieldState('city').invalid).toBe(false);
  });

  it('keeps entered values when going back to a previous step', async () => {
    const { result } = setup({ name: 'Jack' });
    await act(async () => {
      await result.current.stepper.goNext();
    });
    act(() => {
      result.current.form.setValue('city', 'Toronto');
      result.current.stepper.goPrev();
    });
    expect(result.current.stepper.currentIndex).toBe(0);
    expect(result.current.form.getValues()).toMatchObject({
      name: 'Jack',
      city: 'Toronto',
    });
  });

  it('treats a step without fields as always valid instead of validating the whole form', async () => {
    const { result } = setup({ name: 'Jack', city: 'Toronto' });
    act(() => {
      result.current.stepper.goTo(2);
    });
    let advanced = false;
    await act(async () => {
      advanced = await result.current.stepper.validateCurrentStep();
    });
    expect(advanced).toBe(true);
    expect(result.current.stepper.isLastStep).toBe(true);
  });

  it('finds the first step that owns an error so the final submit can jump back to it', async () => {
    const { result } = setup({ name: 'Jack' });
    await act(async () => {
      await result.current.form.trigger();
    });
    expect(result.current.stepper.findFirstInvalidStepIndex()).toBe(1);
  });

  it('re-validates a failed step live so fixed errors clear without pressing 下一步 again', async () => {
    const { result } = setup();
    await act(async () => {
      await result.current.stepper.goNext();
    });
    expect(result.current.form.getFieldState('name').invalid).toBe(true);

    await act(async () => {
      result.current.form.setValue('name', 'Jack');
    });
    await act(async () => {
      await Promise.resolve();
    });
    expect(result.current.form.getFieldState('name').invalid).toBe(false);
  });

  it('does not re-validate on change before the step was attempted', async () => {
    const { result } = setup({ name: 'Jack' });
    await act(async () => {
      result.current.form.setValue('name', '');
    });
    await act(async () => {
      await Promise.resolve();
    });
    expect(result.current.form.getFieldState('name').invalid).toBe(false);
  });

  it('ignores a second goNext while the first one is still validating', async () => {
    const { result } = setup({ name: 'Jack', city: 'Toronto' });
    await act(async () => {
      await Promise.all([
        result.current.stepper.goNext(),
        result.current.stepper.goNext(),
      ]);
    });
    expect(result.current.stepper.currentIndex).toBe(1);
  });

  describe('settle window after a step change', () => {
    afterEach(() => {
      vi.restoreAllMocks();
    });

    it('ignores 下一步 right after the step changed (second click of a double click)', async () => {
      let now = 10_000;
      vi.spyOn(Date, 'now').mockImplementation(() => now);
      const { result } = setup({ name: 'Jack', city: 'Toronto' });

      await act(async () => {
        await result.current.stepper.goNext();
      });
      expect(result.current.stepper.currentIndex).toBe(1);

      now += 120; // typical double-click gap
      expect(result.current.stepper.canAdvance()).toBe(false);
      await act(async () => {
        await result.current.stepper.goNext();
      });
      expect(result.current.stepper.currentIndex).toBe(1);

      now += STEP_SETTLE_MS;
      expect(result.current.stepper.canAdvance()).toBe(true);
      await act(async () => {
        await result.current.stepper.goNext();
      });
      expect(result.current.stepper.currentIndex).toBe(2);
    });
  });

  it('clamps goTo / goPrev / goNext within the step range', async () => {
    const { result } = setup({ name: 'Jack', city: 'Toronto' });
    act(() => {
      result.current.stepper.goPrev();
    });
    expect(result.current.stepper.currentIndex).toBe(0);
    act(() => {
      result.current.stepper.goTo(99);
    });
    expect(result.current.stepper.currentIndex).toBe(2);
    await act(async () => {
      await result.current.stepper.goNext();
    });
    expect(result.current.stepper.currentIndex).toBe(2);
  });
});

describe('useStepForm live re-validation for nested and array fields', () => {
  const nestedSchema = z.object({
    links: z.object({
      linkedin: z.string().min(1, '請填寫 LinkedIn'),
      facebook: z.string(),
    }),
    items: z
      .array(z.object({ title: z.string().min(1, '請輸入標題') }))
      .min(1, '至少一筆'),
    other: z.string().min(1, '必填'),
  });
  type NestedValues = z.infer<typeof nestedSchema>;
  const nestedSteps: readonly StepDefinition<NestedValues>[] = [
    { id: 'links', title: '連結', fields: ['links'] },
    { id: 'items', title: '項目', fields: ['items'] },
    { id: 'other', title: '其他', fields: ['other'] },
  ];

  function setupNested(defaults: Partial<NestedValues> = {}) {
    return renderHook(() => {
      const form = useForm<NestedValues>({
        resolver: zodResolver(nestedSchema),
        defaultValues: {
          links: { linkedin: '', facebook: '' },
          items: [],
          other: '',
          ...defaults,
        },
      });
      const stepper = useStepForm({ form, steps: nestedSteps });
      return { form, stepper };
    });
  }

  const flush = async () => {
    await act(async () => {
      await Promise.resolve();
    });
  };

  it('clears a nested object error (links.linkedin) when a sub-field of the step changes', async () => {
    const { result } = setupNested();
    await act(async () => {
      await result.current.stepper.goNext();
    });
    expect(result.current.form.getFieldState('links.linkedin').invalid).toBe(
      true
    );

    await act(async () => {
      result.current.form.setValue(
        'links.linkedin',
        'https://www.linkedin.com/in/jack'
      );
    });
    await flush();
    expect(result.current.form.getFieldState('links.linkedin').invalid).toBe(
      false
    );
  });

  it('clears an array item error (items.0.title) when the item is edited', async () => {
    let now = 50_000;
    vi.spyOn(Date, 'now').mockImplementation(() => now);
    const { result } = setupNested({
      links: { linkedin: 'x', facebook: '' },
      items: [{ title: '' }],
    });
    await act(async () => {
      await result.current.stepper.goNext();
    });
    expect(result.current.stepper.currentIndex).toBe(1);
    now += STEP_SETTLE_MS;
    await act(async () => {
      await result.current.stepper.goNext();
    });
    expect(result.current.form.getFieldState('items.0.title').invalid).toBe(
      true
    );

    await act(async () => {
      result.current.form.setValue('items.0.title', 'Frontend');
    });
    await flush();
    expect(result.current.form.getFieldState('items.0.title').invalid).toBe(
      false
    );
    vi.restoreAllMocks();
  });

  it('does not validate another step when a field outside the current step changes', async () => {
    const { result } = setupNested();
    await act(async () => {
      await result.current.stepper.goNext();
    });
    await act(async () => {
      result.current.form.setValue('other', '');
    });
    await flush();
    expect(result.current.form.getFieldState('other').invalid).toBe(false);
  });
});
