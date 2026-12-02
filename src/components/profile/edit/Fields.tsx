'use client';

import { Check, ChevronDown } from 'lucide-react';
import { useState } from 'react';
import {
  Control,
  FieldPath,
  FieldValues,
  UseFormReturn,
} from 'react-hook-form';

import { Button } from '@/components/ui/button';
import {
  CommandEmpty,
  CommandGroup,
  CommandItem,
} from '@/components/ui/command';
import {
  FormControl,
  FormField,
  FormItem,
  FormMessage,
} from '@/components/ui/form';
import { Input } from '@/components/ui/input';
import { SearchableSelect } from '@/components/ui/searchable-select';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import { Textarea } from '@/components/ui/textarea';
import {
  FORM_CONTROL_FOCUS_CLASSES,
  FORM_CONTROL_HEIGHT_CLASSES,
  FORM_CONTROL_SURFACE_CLASSES,
  FORM_TEXT_TRACKING_CLASSES,
} from '@/lib/ui/formControl';
import { cn } from '@/lib/utils';

//--------------------------------------------------
// 📦 Reusable Field Components
//--------------------------------------------------

export interface TextFieldProps<
  TFieldValues extends FieldValues = FieldValues,
> {
  control: Control<TFieldValues>;
  /** Only string fields are supported; use `as const` for other types to avoid errors */
  name: FieldPath<TFieldValues>;
  /** Placeholder text (you can pass Traditional Chinese here) */
  placeholder?: string;
  /** HTML input type (e.g. "text", "email") */
  type?: React.HTMLInputTypeAttribute;
  maxLength?: number;
  autoComplete?: string;
  className?: string;
}

/**
 * A generic text input field that guards against non-string values.
 */
export const TextField = <TFieldValues extends FieldValues>({
  control,
  name,
  placeholder,
  type = 'text',
  maxLength,
  autoComplete,
  className,
}: TextFieldProps<TFieldValues>) => (
  <FormField
    control={control}
    name={name}
    render={({ field }) => (
      <FormItem data-clarity-mask="true">
        <FormControl>
          {/* Render empty string for non-string values to satisfy InputProps */}
          <Input
            {...field}
            value={typeof field.value === 'string' ? field.value : ''}
            placeholder={placeholder}
            type={type}
            maxLength={maxLength}
            autoComplete={autoComplete}
            // Size, radius, colours, focus ring and letter-spacing come from
            // the shared Input (#1010); name fields pass autoComplete="name"
            // and so keep normal spacing.
            className={className}
          />
        </FormControl>
        <FormMessage />
      </FormItem>
    )}
  />
);

export interface TextareaFieldProps<
  TFieldValues extends FieldValues = FieldValues,
> extends Omit<TextFieldProps<TFieldValues>, 'type'> {
  /** Number of rows (height) for the textarea */
  rows?: number;
}

/**
 * A generic textarea field with configurable row height.
 */
export const TextareaField = <TFieldValues extends FieldValues>({
  control,
  name,
  rows = 6,
  placeholder,
  className,
}: TextareaFieldProps<TFieldValues>) => (
  <FormField
    control={control}
    name={name}
    render={({ field }) => (
      <FormItem data-clarity-mask="true">
        <FormControl>
          {/* Render empty string for non-string values to satisfy TextareaProps */}
          <Textarea
            {...field}
            value={typeof field.value === 'string' ? field.value : ''}
            placeholder={placeholder}
            rows={rows}
            className={className}
          />
        </FormControl>
        <FormMessage />
      </FormItem>
    )}
  />
);

export interface SelectFieldProps<T extends FieldValues> {
  form: UseFormReturn<T>;
  name: FieldPath<T>;
  placeholder?: string;
  options: Array<{ label: string; value: string }>;
}

/**
 * Layout of SelectField's item. A flex gap instead of FormItem's `space-y`:
 * Radix Select appends a visually hidden native <select> after the trigger,
 * so `space-y` left an 8px margin under the trigger and made every select
 * 8px taller than the other fields (#1005, #1007).
 */
export const SELECT_FIELD_ITEM_CLASSES = 'flex flex-col gap-2 space-y-0';

/**
 * A generic select dropdown field.
 */
export const SelectField = <T extends FieldValues>({
  form,
  name,
  placeholder,
  options,
}: SelectFieldProps<T>) => (
  <FormField
    control={form.control}
    name={name}
    render={({ field }) => (
      <FormItem className={SELECT_FIELD_ITEM_CLASSES}>
        <Select
          onValueChange={field.onChange}
          value={typeof field.value === 'string' ? field.value : ''}
          defaultValue={typeof field.value === 'string' ? field.value : ''}
        >
          <FormControl>
            <SelectTrigger>
              <SelectValue placeholder={placeholder} />
            </SelectTrigger>
          </FormControl>
          <SelectContent>
            {options.map((opt) => (
              <SelectItem key={opt.value} value={opt.value}>
                {opt.label}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
        <FormMessage />
      </FormItem>
    )}
  />
);

/**
 * Trigger button of a searchable combobox (`ComboboxField`, the education
 * 「學校名稱」 picker). It is an outline Button, not SelectTrigger, so it
 * takes the shared field look itself: Q10 radius / border / text / height /
 * focus ring, 12px side padding and the #1005 invalid border (#1010). Pair it
 * with a `ChevronDown` and a `text-text-tertiary` placeholder span.
 */
export const COMBOBOX_TRIGGER_CLASSES = cn(
  'hover:bg-background-white hover:text-text-secondary w-full justify-between px-3 py-2 font-normal',
  FORM_CONTROL_SURFACE_CLASSES,
  FORM_CONTROL_HEIGHT_CLASSES,
  FORM_CONTROL_FOCUS_CLASSES,
  FORM_TEXT_TRACKING_CLASSES.wide
);

export interface ComboboxFieldProps<T extends FieldValues> {
  form: UseFormReturn<T>;
  name: FieldPath<T>;
  placeholder?: string;
  searchPlaceholder?: string;
  emptyText?: string;
  /**
   * 手機版底部面板的標題。省略時沿用 `placeholder`。
   */
  title?: string;
  options: Array<{ label: string; value: string }>;
}

/**
 * A searchable single-select combobox, for fields whose option list is too
 * large for Select: Radix Select always mounts a hidden native <select>
 * mirroring every SelectItem (even while closed, for native form/typeahead
 * support), so a several-hundred-option Select forces that many DOM nodes on
 * mount regardless of open state. Popover+Command has no such mirror — its
 * option list only mounts once opened.
 *
 * Presentation is delegated to SearchableSelect, which renders a popover on
 * desktop and a bottom sheet on mobile.
 */
export const ComboboxField = <T extends FieldValues>({
  form,
  name,
  placeholder = '請選擇',
  searchPlaceholder = '搜尋...',
  emptyText = '沒有符合的選項',
  title,
  options,
}: ComboboxFieldProps<T>) => {
  const [open, setOpen] = useState(false);

  return (
    <FormField
      control={form.control}
      name={name}
      render={({ field }) => {
        const selected = options.find((opt) => opt.value === field.value);
        return (
          <FormItem>
            <SearchableSelect
              open={open}
              onOpenChange={(next) => {
                setOpen(next);
                if (!next) field.onBlur();
              }}
              title={title ?? placeholder}
              searchPlaceholder={searchPlaceholder}
              trigger={
                <FormControl>
                  <Button
                    ref={field.ref}
                    disabled={field.disabled}
                    onBlur={field.onBlur}
                    type="button"
                    variant="outline"
                    role="combobox"
                    aria-expanded={open}
                    className={COMBOBOX_TRIGGER_CLASSES}
                  >
                    <span className={cn(!selected && 'text-text-tertiary')}>
                      {selected ? selected.label : placeholder}
                    </span>
                    <ChevronDown className="size-4 shrink-0 opacity-50" />
                  </Button>
                </FormControl>
              }
            >
              <CommandEmpty>{emptyText}</CommandEmpty>
              <CommandGroup>
                {options.map((opt) => (
                  <CommandItem
                    key={opt.value}
                    value={opt.label}
                    onSelect={() => {
                      field.onChange(opt.value);
                      field.onBlur();
                      setOpen(false);
                    }}
                  >
                    <Check
                      className={cn(
                        'mr-2 size-4',
                        opt.value === field.value ? 'opacity-100' : 'opacity-0'
                      )}
                    />
                    {opt.label}
                  </CommandItem>
                ))}
              </CommandGroup>
            </SearchableSelect>
            <FormMessage />
          </FormItem>
        );
      }}
    />
  );
};
