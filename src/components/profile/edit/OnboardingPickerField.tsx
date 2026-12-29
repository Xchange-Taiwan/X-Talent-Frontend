import React from 'react';
import { type UseFormReturn, useFormState, useWatch } from 'react-hook-form';

import type { Category } from '@/components/ui/category-multi-select';
import { CompactCategoryPicker } from '@/components/ui/compact-category-picker';
import type { ProfileFormValues } from '@/schemas/profileSchema';

import { RequiredIndicator } from './RequiredIndicator';

/** Error line under a picker (`role="alert"`), or nothing. */
export function FieldError({
  message,
  id,
}: {
  message: string | null;
  id?: string;
}) {
  if (!message) return null;
  return (
    <p
      id={id}
      role="alert"
      className="text-status-error-default text-sm font-medium"
    >
      {message}
    </p>
  );
}

/**
 * The column holding a step's two picker fields, in both wizards. Design Hub:
 * 28px apart on phones, 32px from sm, 12px on short screens.
 */
export const ONBOARDING_PICKER_LIST_CLASSES =
  'flex flex-col gap-7 sm:gap-8 [@media(max-height:680px)]:gap-3';

export interface OnboardingPickerFieldProps {
  form: UseFormReturn<ProfileFormValues>;
  /** Also the DOM id of the field, which the wizards scroll to on an error. */
  name: 'have_topic' | 'have_skill' | 'want_topic' | 'want_skill';
  label: string;
  required: boolean;
  categories: Category[];
  maxSelected: number;
  /** 「新增服務」; the dialog title swaps 「新增」 for 「選擇」. */
  addLabel: string;
  searchPlaceholder: string;
}

/**
 * One skill / topic / service field, the same in both onboarding wizards
 * (#1069): red *, label and 「已選 N / 10」 on one line, the error under it,
 * then the chips and the 「＋新增」 button. The error row keeps its height
 * while empty, so nothing below moves when a message appears or goes away.
 */
export function OnboardingPickerField({
  form,
  name,
  label,
  required,
  categories,
  maxSelected,
  addLabel,
  searchPlaceholder,
}: OnboardingPickerFieldProps) {
  const labelId = React.useId();
  const errorId = React.useId();
  const selected = useWatch({ control: form.control, name }) ?? [];
  const { errors, isSubmitted } = useFormState({ control: form.control, name });
  const fieldError = errors[name];
  const error = fieldError?.message ?? fieldError?.root?.message;

  const handleChange = (next: string[]) => {
    // The picker already stops at the limit; the form must never hold more.
    const limited = next.slice(0, maxSelected);
    form.setValue(name, limited, {
      shouldDirty: true,
      shouldValidate: isSubmitted,
    });
    if (limited.length > 0) form.clearErrors(name);
  };

  return (
    <div id={name} className="min-w-0">
      <div className="flex flex-wrap items-baseline gap-x-2">
        <p
          id={labelId}
          className="text-text-primary text-base leading-6 font-medium"
        >
          <RequiredIndicator show={required} />
          {label}
        </p>
        <span
          aria-live="polite"
          aria-atomic="true"
          className="text-text-secondary shrink-0 text-sm leading-5 tabular-nums"
        >
          {`已選 ${selected.length} / ${maxSelected}`}
        </span>
      </div>
      <div
        data-testid="onboarding-picker-error"
        className="text-status-error-text mt-0.5 mb-1 min-h-5 text-sm leading-5 font-medium [@media(max-height:680px)]:my-0"
      >
        {error && (
          <p id={errorId} role="alert">
            {error}
          </p>
        )}
      </div>
      <div role="group" aria-labelledby={labelId}>
        <CompactCategoryPicker
          variant="onboarding"
          categories={categories}
          value={selected}
          onChange={handleChange}
          maxSelected={maxSelected}
          addLabel={addLabel}
          searchPlaceholder={searchPlaceholder}
          invalid={Boolean(error)}
          describedBy={error ? errorId : undefined}
        />
      </div>
    </div>
  );
}
