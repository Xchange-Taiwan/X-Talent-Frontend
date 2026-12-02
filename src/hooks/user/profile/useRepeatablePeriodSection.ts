import { useFieldArray, type UseFormReturn } from 'react-hook-form';

import { type ProfileFormValues } from '@/schemas/profileSchema';

export type RepeatableArrayPath = 'work_experiences' | 'educations';

export interface RepeatablePeriodConfig<K extends RepeatableArrayPath> {
  arrayName: K;
}

const CURRENT_YEAR = new Date().getFullYear();
export const YEAR_OPTIONS = Array.from(
  { length: CURRENT_YEAR - 1940 + 1 },
  (_, i) => (CURRENT_YEAR - i).toString()
);

type PeriodEndPath =
  | `work_experiences.${number}.job_period_end`
  | `educations.${number}.education_period_end`;

function getPeriodEndPath(
  arrayName: RepeatableArrayPath,
  index: number
): PeriodEndPath {
  return arrayName === 'work_experiences'
    ? `work_experiences.${index}.job_period_end`
    : `educations.${index}.education_period_end`;
}

export function useRepeatablePeriodSection<K extends RepeatableArrayPath>(
  form: UseFormReturn<ProfileFormValues>,
  config: RepeatablePeriodConfig<K>
) {
  const { control } = form;

  const { fields, append, remove, move } = useFieldArray<ProfileFormValues, K>({
    control,
    name: config.arrayName,
  });

  // #1005: like the prototype, 新增 always adds an entry, even while the
  // previous one is still blank; save-time validation flags empty fields.
  const appendEntry = (defaultValue: ProfileFormValues[K][number]) => {
    append(defaultValue as Parameters<typeof append>[0]);
  };

  const createPeriodChangeHandlers = (index: number) => {
    const endPath = getPeriodEndPath(config.arrayName, index);

    return {
      handleStartYearChange:
        (onChange: (value: string) => void) => (value: string) => {
          onChange(value);
          if (form.getValues(endPath)) {
            void form.trigger(endPath);
          }
        },
      handleEndYearChange:
        (onChange: (value: string) => void) => (value: string) => {
          onChange(value);
          void form.trigger(endPath);
        },
    };
  };

  return {
    fields,
    move,
    append: appendEntry,
    remove,
    createPeriodChangeHandlers,
  };
}
