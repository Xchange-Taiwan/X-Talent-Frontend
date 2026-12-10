import type { LucideIcon } from 'lucide-react';

/**
 * Presentation-only step fields shared by the step definitions
 * (`StepDefinition`, useStepForm) and the shell's progress bar
 * (`StepProgressStep`): how a step is named in the progress bar (#1015).
 */
export interface StepMeta {
  /** Name in the wide stepper; defaults to the step title. */
  label?: string;
  /** Caption above the narrow progress segments; defaults to the label. */
  progressLabel?: string;
  /** Shown in the wide stepper while the step is current; defaults to its number. */
  icon?: LucideIcon;
}
