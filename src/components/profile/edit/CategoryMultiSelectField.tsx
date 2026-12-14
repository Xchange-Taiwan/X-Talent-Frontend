'use client';

import { FieldPath, FieldValues, UseFormReturn } from 'react-hook-form';

import {
  type Category,
  CategoryMultiSelect,
} from '@/components/ui/category-multi-select';
import { CompactCategoryPicker } from '@/components/ui/compact-category-picker';
import {
  FormControl,
  FormField,
  FormItem,
  FormMessage,
} from '@/components/ui/form';

import { useProfileSectionLayout } from './profileSectionLayout';

interface CategoryMultiSelectFieldProps<T extends FieldValues> {
  form: UseFormReturn<T>;
  name: FieldPath<T>;
  categories: Category[];
  flat?: boolean;
  maxSelected?: number;
  singleSelect?: boolean;
  addLabel?: string;
  searchPlaceholder?: string;
  /**
   * `mentor-onboarding`: the mentor step-3 picker look (#1021): 38px chips,
   * expanded groups and the 「已選 N 項，最多 10 項」 footer in the popover, a
   * bottom sheet on phones. Defaults to the section layout's picker (the
   * profile editor's popover). Needs `addLabel`.
   */
  variant?: 'mentor-onboarding';
}

export function CategoryMultiSelectField<T extends FieldValues>({
  form,
  name,
  categories,
  flat = false,
  maxSelected = 10,
  singleSelect = false,
  addLabel,
  searchPlaceholder,
  variant,
}: CategoryMultiSelectFieldProps<T>) {
  // The profile editor uses the Design Hub chip metrics (#1007); the
  // multi-step wizards keep their own picker look.
  const { pickerVariant } = useProfileSectionLayout();
  return (
    <FormField
      control={form.control}
      name={name}
      render={({ field }) => (
        <FormItem>
          <FormControl>
            {addLabel ? (
              <CompactCategoryPicker
                flat={flat}
                categories={categories}
                value={(field.value as string[]) ?? []}
                onChange={field.onChange}
                maxSelected={maxSelected}
                singleSelect={singleSelect}
                addLabel={addLabel}
                searchPlaceholder={searchPlaceholder ?? '搜尋'}
                variant={variant ?? pickerVariant}
                // The count sits after the field label on the onboarding step.
                countText={variant === 'mentor-onboarding' ? '' : undefined}
              />
            ) : (
              <CategoryMultiSelect
                flat={flat}
                categories={categories}
                value={(field.value as string[]) ?? []}
                onChange={field.onChange}
                maxSelected={maxSelected}
                singleSelect={singleSelect}
                searchPlaceholder={searchPlaceholder ?? '搜尋'}
              />
            )}
          </FormControl>
          <FormMessage />
        </FormItem>
      )}
    />
  );
}
