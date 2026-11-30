'use client';

import { useCallback, useMemo, useState } from 'react';
import {
  type FieldPath,
  type FieldValues,
  type UseFormReturn,
} from 'react-hook-form';

/**
 * One page of a multi-step form. `fields` lists the form paths validated
 * when the user leaves this step; an empty list means the step is always
 * valid (e.g. a page with optional fields only).
 */
export interface StepDefinition<TValues extends FieldValues> {
  id: string;
  title: string;
  fields: readonly FieldPath<TValues>[];
}

export interface UseStepFormOptions<TValues extends FieldValues> {
  form: UseFormReturn<TValues>;
  steps: readonly StepDefinition<TValues>[];
  initialIndex?: number;
}

/**
 * Drives a multi-step form on top of a single react-hook-form instance.
 * All steps share the same form state, so values survive navigation and the
 * last step can submit through the form's existing submit handler unchanged.
 */
export function useStepForm<TValues extends FieldValues>({
  form,
  steps,
  initialIndex = 0,
}: UseStepFormOptions<TValues>) {
  const lastIndex = Math.max(steps.length - 1, 0);
  const clamp = useCallback(
    (index: number) => Math.min(Math.max(index, 0), lastIndex),
    [lastIndex]
  );
  const [currentIndex, setCurrentIndex] = useState(() => clamp(initialIndex));

  const currentStep = steps[currentIndex];

  const validateCurrentStep = useCallback(async (): Promise<boolean> => {
    const fields = steps[currentIndex]?.fields ?? [];
    // `trigger([])` would validate the whole form, so a step without fields
    // is treated as valid on its own.
    if (fields.length === 0) return true;
    return form.trigger([...fields], { shouldFocus: true });
  }, [currentIndex, form, steps]);

  const goTo = useCallback(
    (index: number) => setCurrentIndex(clamp(index)),
    [clamp]
  );

  const goPrev = useCallback(
    () => setCurrentIndex((index) => clamp(index - 1)),
    [clamp]
  );

  const goNext = useCallback(async (): Promise<boolean> => {
    const isValid = await validateCurrentStep();
    if (!isValid) return false;
    setCurrentIndex((index) => clamp(index + 1));
    return true;
  }, [clamp, validateCurrentStep]);

  // Reads the live error state (not the render-time formState proxy), so it
  // is accurate right after an awaited orm.trigger().
  const findFirstInvalidStepIndex = useCallback(
    (): number =>
      steps.findIndex((step) =>
        step.fields.some((field) => form.getFieldState(field).invalid)
      ),
    [form, steps]
  );

  return useMemo(
    () => ({
      currentIndex,
      currentStep,
      totalSteps: steps.length,
      isFirstStep: currentIndex === 0,
      isLastStep: currentIndex === lastIndex,
      goTo,
      goPrev,
      goNext,
      validateCurrentStep,
      findFirstInvalidStepIndex,
    }),
    [
      currentIndex,
      currentStep,
      steps.length,
      lastIndex,
      goTo,
      goPrev,
      goNext,
      validateCurrentStep,
      findFirstInvalidStepIndex,
    ]
  );
}
