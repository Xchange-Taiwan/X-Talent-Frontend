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
   * `dialog`: the 「＋新增」 button opens the centered dialog (onboarding wizards, #1021).
   * Defaults to the anchored popover the profile editor uses. Needs `addLabel`.
   */
  presentation?: 'popover' | 'dialog';
  /** Dialog title, e.g. 「選擇服務」; defaults to the add label with 「新增」 swapped for 「選擇」. */
  dialogTitle?: string;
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
  presentation,
  dialogTitle,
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
                variant={pickerVariant}
                presentation={presentation}
                dialogTitle={dialogTitle}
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
