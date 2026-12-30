'use client';

import {
  type Control,
  type FieldPath,
  type FieldValues,
  useWatch,
} from 'react-hook-form';

import { cn } from '@/lib/utils';

export interface FieldLengthCounterProps<TValues extends FieldValues> {
  control: Control<TValues>;
  name: FieldPath<TValues>;
  /** Shows `len / max` when set, otherwise `len 字`. */
  max?: number;
  /** Extra classes, e.g. the profile editor's 	ext-text-secondary (#1007). */
  className?: string;
}

/**
 * Live character count for a text field (e.g. 姓名 0 / 20, 關於我 0 字), shared by
 * the profile editor and the multi-step forms so the format stays the same.
 */
export function FieldLengthCounter<TValues extends FieldValues>({
  control,
  name,
  max,
  className,
}: FieldLengthCounterProps<TValues>) {
  const value = useWatch({ control, name });
  // Same unit as the schema / maxLength checks (UTF-16 length).
  const len = typeof value === 'string' ? value.length : 0;
  return (
    <span className={cn('text-text-tertiary text-xs tabular-nums', className)}>
      {max ? `${len} / ${max}` : `${len} 字`}
    </span>
  );
}
