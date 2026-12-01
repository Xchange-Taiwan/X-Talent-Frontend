import { useFieldArray, type UseFormReturn } from 'react-hook-form';

import { useToast } from '@/components/ui/use-toast';
import { type ProfileFormValues } from '@/schemas/profileSchema';

export type RepeatableArrayPath = 'work_experiences' | 'educations';

export interface RepeatablePeriodConfig<K extends RepeatableArrayPath> {
  arrayName: K;
  /**
   * Optional guard that blocks appending while the last entry is incomplete
   * and shows `incompleteAlertMessage` instead. The profile sections no
   * longer use it: like the prototype, 新增 always adds an entry (#1005).
   */
  isIncompleteForAppend?: (
    last: ProfileFormValues[K][number] | undefined
  ) => boolean;
  incompleteAlertMessage?: string;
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
  const { toast } = useToast();

  const { fields, append, remove, move } = useFieldArray<ProfileFormValues, K>({
    control,
    name: config.arrayName,
  });

  const tryAppend = (defaultValue: ProfileFormValues[K][number]) => {
    const items = form.getValues(config.arrayName) ?? [];
    const last = items.at(-1);

    if (items.length > 0 && config.isIncompleteForAppend?.(last)) {
      toast({
        variant: 'destructive',
        description: config.incompleteAlertMessage,
      });
      return;
    }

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
    tryAppend,
    remove,
    createPeriodChangeHandlers,
  };
}
