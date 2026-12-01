'use client';

import { useEffect, useRef, useState } from 'react';
import type { FieldPath, FieldValues, UseFormReturn } from 'react-hook-form';

import { findFieldFocusTarget } from '@/lib/ui/focusTarget';
import { revealBelowHeader } from '@/lib/ui/scrollBelowHeader';

import { type StepDefinition, useStepForm } from './useStepForm';

/** Default mapping from a form path to the DOM id of its wrapper. */
export function fieldPathToDomId(field: string): string {
  return field.replace(/\./g, '-');
}

export interface StepInvalidInfo<TValues extends FieldValues> {
  stepIndex: number;
  invalidKeys: FieldPath<TValues>[];
}

export interface UseStepFormControllerOptions<TValues extends FieldValues> {
  form: UseFormReturn<TValues>;
  steps: readonly StepDefinition<TValues>[];
  initialIndex?: number;
  /** The page's own saving flag (blocks navigation while true). */
  isSaving: boolean;
  /** The page's existing submit handler; called once on the last step. */
  onSubmit: () => unknown;
  /** 上一步 on the first step. Omit when there is nothing to go back to. */
  onExit?: () => void;
  /** Called when leaving a step fails validation (for analytics). */
  onStepInvalid?: (info: StepInvalidInfo<TValues>) => void;
  /**
   * Called whenever a step is shown, including the first one (for funnel
   * analytics). De-duplication is up to the receiver.
   */
  onStepViewed?: (info: { stepIndex: number }) => void;
  /** Maps a form path to the id of the element to scroll to. */
  getFieldElementId?: (field: string) => string;
}

/**
 * Navigation and submit behaviour shared by multi-step forms (#992, #993):
 *
 * - 下一步 validates only the current step, moves focus to its first
 *   invalid field and scrolls that field just below the fixed header.
 *   (#1005)
 * - Clicks are ignored while saving, while validating and right after a page
 *   change, so a double click cannot skip a page or submit early.
 * - On the last step the whole form is validated first; an error on an
 *   earlier step sends the user back there instead of failing on a hidden
 *   field.
 * - After the save, an error attached to an earlier step's field (e.g. a
 *   failed avatar upload) also sends the user back to that step.
 */
export function useStepFormController<TValues extends FieldValues>({
  form,
  steps,
  initialIndex,
  isSaving,
  onSubmit,
  onExit,
  onStepInvalid,
  onStepViewed,
  getFieldElementId = fieldPathToDomId,
}: UseStepFormControllerOptions<TValues>) {
  const stepper = useStepForm({ form, steps, initialIndex });
  const { currentIndex, isFirstStep, isLastStep } = stepper;

  const onStepViewedRef = useRef(onStepViewed);
  onStepViewedRef.current = onStepViewed;
  useEffect(() => {
    onStepViewedRef.current?.({ stepIndex: currentIndex });
  }, [currentIndex]);

  // A field to scroll to once its step has mounted (after jumping back).
  const pendingScrollFieldRef = useRef<string | null>(null);
  const isSubmittingRef = useRef(false);
  // True from the final full validation until the save settles, so 上一步
  // cannot move pages underneath an in-flight submit.
  const [isFinalizing, setIsFinalizing] = useState(false);

  /**
   * Focus the field's control without the browser's own scroll (which would
   * leave it under the fixed header), then scroll its wrapper (label
   * included) to just below header + banner + gap when it is not already
   * fully visible. `force` always scrolls (used after jumping back to
   * another step, where the pre-jump viewport says nothing about the new
   * page).
   */
  const scrollToElement = (field: string, force = false) => {
    if (typeof document === 'undefined') return;
    const wrapper = document.getElementById(getFieldElementId(field));
    if (!wrapper) return;
    findFieldFocusTarget(wrapper)?.focus({ preventScroll: true });
    revealBelowHeader(wrapper, { wholeElement: true, force });
  };

  // Read by StepFormShell during the same commit as the step change (child
  // effects run before this hook's effect clears the ref), so the shell skips
  // its own card reveal + title focus and this field reveal wins (#1003).
  const hasPendingFieldReveal = () => pendingScrollFieldRef.current !== null;

  useEffect(() => {
    const field = pendingScrollFieldRef.current;
    if (!field || typeof window === 'undefined') return undefined;
    pendingScrollFieldRef.current = null;
    // The step's fields only just mounted. Their errors were set while they
    // were not rendered, so react-hook-form's formState snapshot can lack
    // them (no message, aria-invalid="false"). Re-emit each leaf error so the
    // field renders its error before it is focused.
    for (const name of steps[currentIndex]?.fields ?? []) {
      const { error } = form.getFieldState(name);
      if (error?.message) {
        form.setError(name, { type: error.type, message: error.message });
      }
    }
    const frame = window.requestAnimationFrame(() =>
      scrollToElement(field, true)
    );
    return () => window.cancelAnimationFrame(frame);
    // eslint-disable-next-line react-hooks/exhaustive-deps -- run per step change only
  }, [currentIndex]);

  const reportStepErrors = (stepIndex: number, track = true) => {
    const step = steps[stepIndex];
    if (!step) return;
    const invalidKeys = step.fields.filter(
      (field) => form.getFieldState(field).invalid
    );
    if (track) onStepInvalid?.({ stepIndex, invalidKeys });
    const first = invalidKeys[0];
    if (!first) return;
    if (stepIndex === currentIndex) {
      // Wait a frame so the error state (aria-invalid) has rendered and the
      // invalid control inside the wrapper can be found.
      if (typeof window !== 'undefined') {
        window.requestAnimationFrame(() => scrollToElement(first));
      }
    } else {
      pendingScrollFieldRef.current = first;
    }
  };

  /** Sends the user to the first step that holds an error. */
  const returnToFirstInvalidStep = (track = true): boolean => {
    const invalidIndex = stepper.findFirstInvalidStepIndex();
    if (invalidIndex < 0) return false;
    stepper.markStepAttempted(invalidIndex);
    reportStepErrors(invalidIndex, track);
    if (invalidIndex !== currentIndex) stepper.goTo(invalidIndex);
    return true;
  };

  const handleNext = async () => {
    if (isSaving || isSubmittingRef.current || !stepper.canAdvance()) return;
    if (!isLastStep) {
      const advanced = await stepper.goNext();
      if (!advanced) reportStepErrors(currentIndex);
      return;
    }

    isSubmittingRef.current = true;
    setIsFinalizing(true);
    try {
      const allValid = await form.trigger();
      if (!allValid && returnToFirstInvalidStep()) return;

      await onSubmit();

      // A save failure is not a validation failure, so it is not tracked.
      returnToFirstInvalidStep(false);
    } finally {
      isSubmittingRef.current = false;
      setIsFinalizing(false);
    }
  };

  const handlePrev = () => {
    if (isFirstStep) {
      onExit?.();
      return;
    }
    stepper.goPrev();
  };

  return {
    stepper,
    handleNext,
    handlePrev,
    isFinalizing,
    /** Whether 上一步 should be shown on the current step. */
    canGoBack: !isFirstStep || Boolean(onExit),
    hasPendingFieldReveal,
  };
}
