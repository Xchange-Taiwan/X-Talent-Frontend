import { type UseFormReturn, useFormState, useWatch } from 'react-hook-form';

import type { ProfileFormValues } from '@/schemas/profileSchema';

export type TagListFieldName =
  'have_topic' | 'have_skill' | 'want_position' | 'want_topic' | 'want_skill';

/**
 * One list of picked tags in the profile form, for the profile editor and both
 * onboarding wizards: the picks, the error to show, and a change handler that
 * validates again after a failed submit and clears the error once something is
 * picked.
 */
export function useTagListField(
  form: UseFormReturn<ProfileFormValues>,
  name: TagListFieldName,
  maxSelected: number
) {
  const selected = useWatch({ control: form.control, name }) ?? [];
  const { errors, isSubmitted } = useFormState({ control: form.control, name });
  const fieldError = errors[name];
  const error = fieldError?.message ?? fieldError?.root?.message ?? null;

  const onChange = (next: string[]) => {
    // The pickers already stop at the limit; the form must never hold more.
    const limited = next.slice(0, maxSelected);
    form.setValue(name, limited, {
      shouldDirty: true,
      shouldValidate: isSubmitted,
    });
    if (limited.length > 0) form.clearErrors(name);
  };

  return { selected, error, onChange };
}
