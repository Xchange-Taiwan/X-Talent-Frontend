import React from 'react';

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

export interface OnboardingPickerFieldProps {
  id: string;
  label: string;
  required: boolean;
  /** 「已選 N / 10」, shown right after the label. */
  count: string;
  /** Validation message under the picker (a field that renders its own passes none). */
  error?: string | null;
  /** One short line under the label, e.g. 「選擇最有把握協助的項目。」 (mentor step 3). */
  hint?: string;
  /**
   * Where the red *: `prefix` (default) before the label (mentor step 3),
   * `suffix` after it (mentee step 4), as in each prototype.
   */
  requiredPosition?: 'prefix' | 'suffix';
  children: React.ReactNode;
}

/**
 * One picker field of an onboarding step (#1021): label, red * and 「已選 N /
 * 10」 on one line (16px / 500 label, 14px count), an optional 14px hint
 * under it, and 16px (12px on phones) above the picker. Type sizes and the
 * #474D57 count are the Design Hub's (#1067).
 */
export function OnboardingPickerField({
  id,
  label,
  required,
  count,
  error = null,
  hint,
  requiredPosition = 'prefix',
  children,
}: OnboardingPickerFieldProps) {
  const labelId = React.useId();
  return (
    <div id={id} className="min-w-0">
      <div className="mb-3 sm:mb-4">
        <div className="flex flex-wrap items-baseline gap-x-2">
          <p
            id={labelId}
            className="text-text-primary text-base leading-6 font-medium"
          >
            {requiredPosition === 'prefix' && (
              <RequiredIndicator show={required} />
            )}
            {label}
            {requiredPosition === 'suffix' && (
              <RequiredIndicator show={required} position="suffix" />
            )}
          </p>
          <span
            aria-live="polite"
            aria-atomic="true"
            className="text-text-secondary shrink-0 text-sm leading-5 tabular-nums"
          >
            {count}
          </span>
        </div>
        {hint && (
          <p className="text-text-secondary mt-1 text-sm leading-5">{hint}</p>
        )}
      </div>
      <div role="group" aria-labelledby={labelId} className="space-y-2">
        {children}
        <FieldError message={error} />
      </div>
    </div>
  );
}
