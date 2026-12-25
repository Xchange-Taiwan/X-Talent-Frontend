'use client';

import { type ReactNode, type Ref, useMemo } from 'react';
import type { FieldValues, UseFormReturn } from 'react-hook-form';

import { SectionLayoutProvider } from '@/components/form-layout/sectionLayout';
import { Form } from '@/components/ui/form';

import {
  StepFormShell,
  type StepFormShellProps,
  type StepFormShellStep,
} from './StepFormShell';

/** The parts of `useStepFormController` that the frame needs. */
export interface StepFormController {
  stepper: { currentIndex: number; currentStep: { title: string } };
  handleNext: () => Promise<void>;
  handlePrev: () => void;
  isFinalizing: boolean;
  canGoBack: boolean;
  /**
   * True in the render where the controller jumped back to a step and will
   * focus and reveal an invalid field there itself; the shell then skips
   * its own card reveal and title focus for that step change.
   */
  skipStepReveal?: boolean;
}

export interface StepFormProps<TValues extends FieldValues> {
  form: UseFormReturn<TValues>;
  controller: StepFormController;
  steps: readonly StepFormShellStep[];
  children: ReactNode;
  formRef?: Ref<HTMLFormElement>;
  formId?: string;
  /** The step's own heading instead of the plain step title (see StepFormShell). */
  heading?: ReactNode;
  isSubmitting: boolean;
  /** See StepFormShellProps.actionSize. */
  actionSize?: StepFormShellProps['actionSize'];
  /** See StepFormShellProps.analytics (上一步 / 下一步 click events). */
  analytics?: StepFormShellProps['analytics'];
}

/**
 * Everything a multi-step form page shares (#992, #993): the `<form>`
 * element, the StepFormShell frame, the stacked section layout (a section
 * title that repeats the step heading is hidden) and a visually hidden submit
 * button so Enter in a text field advances the step. Pages only render the
 * fields of the current step as children.
 */
export function StepForm<TValues extends FieldValues>({
  form,
  controller,
  steps,
  children,
  formRef,
  formId,
  heading,
  isSubmitting,
  actionSize,
  analytics,
}: StepFormProps<TValues>) {
  const {
    stepper,
    handleNext,
    handlePrev,
    isFinalizing,
    canGoBack,
    skipStepReveal,
  } = controller;
  const { currentIndex, currentStep } = stepper;

  const sectionLayout = useMemo(
    () => ({ stacked: true, hiddenTitles: [currentStep.title] }),
    [currentStep.title]
  );

  return (
    <Form {...form}>
      <form
        ref={formRef}
        id={formId}
        data-clarity-mask="true"
        noValidate
        onSubmit={(event) => {
          event.preventDefault();
          void handleNext();
        }}
      >
        <StepFormShell
          steps={steps}
          currentIndex={currentIndex}
          heading={heading}
          onPrev={handlePrev}
          onNext={() => void handleNext()}
          isSubmitting={isSubmitting}
          prevDisabled={isFinalizing}
          showPrev={canGoBack}
          skipStepReveal={skipStepReveal}
          actionSize={actionSize}
          analytics={analytics}
        >
          <SectionLayoutProvider value={sectionLayout}>
            {children}
          </SectionLayoutProvider>
        </StepFormShell>
        {/*
          Implicit submission: browsers only submit on Enter when the form
          has a submit button (or a single text input). The form's onSubmit
          routes it through handleNext.
        */}
        <button
          type="submit"
          tabIndex={-1}
          aria-hidden="true"
          className="sr-only"
        >
          下一步
        </button>
      </form>
    </Form>
  );
}
