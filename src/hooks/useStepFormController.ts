'use client';

import { useEffect, useRef, useState } from 'react';
import type { FieldPath, FieldValues, UseFormReturn } from 'react-hook-form';

import { revealWithinContainer } from '@/lib/ui/focusReveal';
import {
  findFieldFocusTarget,
  findFieldRevealTarget,
} from '@/lib/ui/focusTarget';
import {
  revealBelowHeader,
  STEP_FORM_CARD_ATTRIBUTE,
  STEP_FORM_SCROLL_ATTRIBUTE,
} from '@/lib/ui/scrollBelowHeader';

import { type StepDefinition, useStepForm } from './useStepForm';

/**
 * Every leaf error under a react-hook-form error node, with its full path:
 * a flat field error, the children of a nested object (`links.linkedin`) or
 * the items of an array of objects (`work_experiences.0.job`, plus an
 * array-level `root` error). `ref` / `types` are react-hook-form internals.
 */
export function collectLeafErrors(
  error: unknown,
  path: string
): Array<{ path: string; type: string; message: string }> {
  if (!error || typeof error !== 'object') return [];
  const node = error as Record<string, unknown>;
  if (typeof node.message === 'string' && node.message) {
    return [
      { path, type: String(node.type ?? 'manual'), message: node.message },
    ];
  }
  return Object.entries(node).flatMap(([key, child]) =>
    key === 'ref' || key === 'types'
      ? []
      : collectLeafErrors(child, `${path}.${key}`)
  );
}

/**
 * How long a jump back to another step waits for the invalid field's control
 * to mount (e.g. a lazily loaded section) before revealing anyway.
 */
const REVEAL_MOUNT_TIMEOUT_MS = 3000;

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

  // A field to focus and reveal once its step has mounted (after 完成建立
  // jumps back). Kept in state and set together with the step change, so
  // the same render that shows the new step also tells StepFormShell (via
  // `skipStepReveal`) to leave scroll and focus to this controller.
  const [pendingReveal, setPendingReveal] = useState<{
    stepIndex: number;
    field: string;
  } | null>(null);
  const skipStepReveal =
    pendingReveal !== null && pendingReveal.stepIndex === currentIndex;
  const isSubmittingRef = useRef(false);
  // True from the final full validation until the save settles, so 上一步
  // cannot move pages underneath an in-flight submit.
  const [isFinalizing, setIsFinalizing] = useState(false);

  /**
   * Two steps, in this order:
   * 1. Focus: move focus to the field's control (the aria-invalid one, else
   *    the first focusable) with `preventScroll`, so the browser does not
   *    scroll it under the fixed header on its own.
   * 2. Reveal: scroll the field (label + control + error) to just below
   *    header + banner + 16px when it is not already fully visible. In a
   *    wrapper with several fields (work experiences, links) that is the
   *    focused control's own FormItem, not the wrapper top, which can sit
   *    a screen above it; a single-field wrapper is revealed whole so its
   *    title stays in view (findFieldRevealTarget).
   *    `force` always scrolls (used after jumping back to another step,
   *    where the pre-jump viewport says nothing about the new page); then
   *    the stepper card top is preferred when the field still fits fully in
   *    the viewport from there, so the step title and progress show too.
   */
  const focusAndRevealField = (field: string, force = false) => {
    if (typeof document === 'undefined') return;
    const wrapper = document.getElementById(getFieldElementId(field));
    if (!wrapper) return;
    const target = findFieldFocusTarget(wrapper);
    target?.focus({ preventScroll: true });
    const revealTarget = findFieldRevealTarget(wrapper, target);
    // The step card scrolls its own content area (#1020): bring the field into
    // that area first, then (below) the card itself into the window.
    const scrollArea = wrapper.closest(`[${STEP_FORM_SCROLL_ATTRIBUTE}]`);
    if (scrollArea instanceof HTMLElement && revealTarget) {
      revealWithinContainer(scrollArea, revealTarget, { top: 16, bottom: 16 });
    }
    revealBelowHeader(revealTarget, {
      wholeElement: true,
      force,
      preferContainer: force
        ? wrapper.closest(`[${STEP_FORM_CARD_ATTRIBUTE}]`)
        : null,
    });
  };

  useEffect(() => {
    if (!pendingReveal || typeof window === 'undefined') return undefined;
    // The user left that step before the reveal ran: drop it.
    if (pendingReveal.stepIndex !== currentIndex) {
      setPendingReveal(null);
      return undefined;
    }
    const { field } = pendingReveal;
    // The step's fields only just mounted. Their errors were set while they
    // were not rendered, so react-hook-form's formState snapshot can lack
    // them (no message, aria-invalid="false"). Re-emit every leaf error
    // (nested objects and array items included) so the fields render their
    // errors before one is focused.
    for (const name of steps[currentIndex]?.fields ?? []) {
      for (const leaf of collectLeafErrors(
        form.getFieldState(name).error,
        name
      )) {
        form.setError(leaf.path as FieldPath<TValues>, {
          type: leaf.type,
          message: leaf.message,
        });
      }
    }
    // A lazily loaded section (next/dynamic) can still show its loading
    // placeholder on the first frame, leaving nothing to focus yet: wait for
    // the control to mount, for at most REVEAL_MOUNT_TIMEOUT_MS. `frame`
    // always holds the latest request, so leaving the step or unmounting
    // cancels the frame that is actually pending.
    const startedAt = Date.now();
    let frame = 0;
    const reveal = () => {
      const wrapper = document.getElementById(getFieldElementId(field));
      const mounted = wrapper && findFieldFocusTarget(wrapper);
      if (!mounted && Date.now() - startedAt < REVEAL_MOUNT_TIMEOUT_MS) {
        frame = window.requestAnimationFrame(reveal);
        return;
      }
      focusAndRevealField(field, true);
      setPendingReveal(null);
    };
    frame = window.requestAnimationFrame(reveal);
    return () => window.cancelAnimationFrame(frame);
    // eslint-disable-next-line react-hooks/exhaustive-deps -- run per step change / new pending reveal only
  }, [currentIndex, pendingReveal]);
  /**
   * Tracks the failed step and returns its first invalid field. On the
   * current step it also focuses/reveals that field (after a frame, once
   * aria-invalid has rendered); for another step the caller jumps there and
   * schedules the reveal.
   */
  const reportStepErrors = (
    stepIndex: number,
    track = true
  ): string | undefined => {
    const step = steps[stepIndex];
    if (!step) return undefined;
    const invalidKeys = step.fields.filter(
      (field) => form.getFieldState(field).invalid
    );
    if (track) onStepInvalid?.({ stepIndex, invalidKeys });
    const first = invalidKeys[0];
    if (first && stepIndex === currentIndex && typeof window !== 'undefined') {
      // Wait a frame so the error state (aria-invalid) has rendered and the
      // invalid control inside the wrapper can be found.
      window.requestAnimationFrame(() => focusAndRevealField(first));
    }
    return first;
  };

  /** Sends the user to the first step that holds an error. */
  const returnToFirstInvalidStep = (track = true): boolean => {
    const invalidIndex = stepper.findFirstInvalidStepIndex();
    if (invalidIndex < 0) return false;
    stepper.markStepAttempted(invalidIndex);
    const first = reportStepErrors(invalidIndex, track);
    if (invalidIndex !== currentIndex) {
      stepper.goTo(invalidIndex);
      if (first) setPendingReveal({ stepIndex: invalidIndex, field: first });
    }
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
    /** Lets StepFormShell skip its own reveal for a controller-owned jump. */
    skipStepReveal,
  };
}
