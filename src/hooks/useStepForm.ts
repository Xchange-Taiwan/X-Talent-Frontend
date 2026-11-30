'use client';

import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import type { FieldPath, FieldValues, UseFormReturn } from 'react-hook-form';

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
 *
 * Once a step has failed validation, edits to that step's fields re-validate
 * immediately (like react-hook-form does after a submit), so fixed errors
 * clear without pressing 下一步 again.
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
  const attemptedStepsRef = useRef(new Set<number>());
  const isAdvancingRef = useRef(false);

  const currentStep = steps[currentIndex];

  const markStepAttempted = useCallback((index: number) => {
    attemptedStepsRef.current.add(index);
  }, []);

  // Live re-validation for steps the user already tried to leave.
  useEffect(() => {
    const fields = steps[currentIndex]?.fields ?? [];
    if (fields.length === 0) return undefined;
    const subscription = form.watch((_values, { name }) => {
      if (!name || !attemptedStepsRef.current.has(currentIndex)) return;
      const owner = fields.find(
        (field) => name === field || name.startsWith(`${field}.`)
      );
      if (owner) void form.trigger(owner);
    });
    return () => subscription.unsubscribe();
  }, [currentIndex, form, steps]);

  const validateCurrentStep = useCallback(async (): Promise<boolean> => {
    const fields = steps[currentIndex]?.fields ?? [];
    // `trigger([])` would validate the whole form, so a step without fields
    // is treated as valid on its own.
    if (fields.length === 0) return true;
    const isValid = await form.trigger([...fields], { shouldFocus: true });
    if (!isValid) markStepAttempted(currentIndex);
    return isValid;
  }, [currentIndex, form, markStepAttempted, steps]);

  const goTo = useCallback(
    (index: number) => setCurrentIndex(clamp(index)),
    [clamp]
  );

  const goPrev = useCallback(
    () => setCurrentIndex((index) => clamp(index - 1)),
    [clamp]
  );

  const goNext = useCallback(async (): Promise<boolean> => {
    // Ignore repeated clicks / Enter presses while a step is being validated,
    // so a fast double click cannot skip the next step's validation.
    if (isAdvancingRef.current) return false;
    isAdvancingRef.current = true;
    try {
      const isValid = await validateCurrentStep();
      if (!isValid) return false;
      setCurrentIndex(clamp(currentIndex + 1));
      return true;
    } finally {
      isAdvancingRef.current = false;
    }
  }, [clamp, currentIndex, validateCurrentStep]);

  // Reads the live error state (not the render-time formState proxy), so it
  // is accurate right after an awaited `form.trigger()` or a failed save.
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
      markStepAttempted,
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
      markStepAttempted,
    ]
  );
}
