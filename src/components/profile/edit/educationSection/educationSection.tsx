'use client';

import { PlusIcon, TrashIcon } from '@radix-ui/react-icons';
import { Check, ChevronDown } from 'lucide-react';
import React, { useRef, useState } from 'react';
import type { UseFormReturn } from 'react-hook-form';

import { ConfirmDialog } from '@/components/profile/edit/ConfirmDialog';
import {
  ExperienceReorderHeader,
  focusAfterExperienceRemoved,
} from '@/components/profile/edit/ExperienceReorderHeader';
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
  FormLabel,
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
import {
  useRepeatablePeriodSection,
  YEAR_OPTIONS,
} from '@/hooks/user/profile/useRepeatablePeriodSection';
import { hasExactMatch, searchSchools } from '@/lib/profile/searchSchools';
import { FORM_COMBOBOX_TRIGGER_CLASSES } from '@/lib/ui/formControl';
import { cn } from '@/lib/utils';
import type { ProfileFormValues } from '@/schemas/profileSchema';

import {
  EXPERIENCE_CARD_CLASSES,
  EXPERIENCE_CARD_FIELDS_CLASSES,
  EXPERIENCE_CARD_ITEM_CLASSES,
} from '../experienceCardLayout';
import { useProfileSectionLayout } from '../profileSectionLayout';
import { Section, SectionAddButton, SectionEmptyHint } from '../Section';
import { EDUCATION_SECTION_TITLE } from '../sectionTitles';
import { taiwanSchools } from './schoolData';

export function SchoolComboboxField({
  field,
  labelClassName,
}: {
  field: { value: string; onChange: (value: string) => void };
  labelClassName?: string;
}) {
  const [open, setOpen] = useState(false);
  const [search, setSearch] = useState('');

  const trimmedSearch = search.trim();
  const filteredSchools = searchSchools(search, taiwanSchools);
  const isExactMatch = hasExactMatch(search, taiwanSchools);
  const showCreateOption = trimmedSearch.length > 0 && !isExactMatch;

  const selectSchool = (value: string) => {
    field.onChange(value);
    setSearch('');
    setOpen(false);
  };

  return (
    <FormItem className={EXPERIENCE_CARD_ITEM_CLASSES}>
      <FormLabel className={labelClassName}>學校名稱</FormLabel>
      <SearchableSelect
        open={open}
        onOpenChange={(next) => {
          // Closing without an explicit pick (outside click / Escape) discards
          // whatever was typed rather than silently adopting it as the school
          // name — avoids turning a search-in-progress into stored data.
          setSearch('');
          setOpen(next);
        }}
        title="選擇學校"
        searchPlaceholder="搜尋學校..."
        search={search}
        onSearchChange={setSearch}
        trigger={
          <FormControl>
            <Button
              variant="outline"
              role="combobox"
              aria-expanded={open}
              // Same trigger as the other comboboxes / selects (#1010):
              // shared Q10 field look, 12px padding, chevron-down, red
              // invalid border (#1005).
              className={FORM_COMBOBOX_TRIGGER_CLASSES}
            >
              <span className={cn(!field.value && 'text-text-tertiary')}>
                {field.value || '請選擇'}
              </span>
              <ChevronDown className="ml-2 size-4 shrink-0 opacity-50" />
            </Button>
          </FormControl>
        }
      >
        <CommandEmpty>找不到相符的學校</CommandEmpty>
        <CommandGroup>
          {filteredSchools.map((school) => (
            <CommandItem key={school} value={school} onSelect={selectSchool}>
              <Check
                className={cn(
                  'mr-2 size-4',
                  field.value === school ? 'opacity-100' : 'opacity-0'
                )}
              />
              {school}
            </CommandItem>
          ))}
          {showCreateOption && (
            <CommandItem
              key="__create_school__"
              value={trimmedSearch}
              onSelect={() => selectSchool(trimmedSearch)}
            >
              <PlusIcon className="mr-2 size-4" />
              新增「{trimmedSearch}」
            </CommandItem>
          )}
        </CommandGroup>
      </SearchableSelect>
      <FormMessage />
    </FormItem>
  );
}

interface Props {
  form: UseFormReturn<ProfileFormValues>;
  isMentor: boolean;
  /** GA `feature` for the remove flow; the mentor wizard passes `onboarding`. */
  analyticsFeature?: 'profile' | 'onboarding';
}

export const EducationSection = ({
  form,
  isMentor,
  analyticsFeature = 'profile',
}: Props) => {
  const {
    control,
    formState: { errors },
  } = form;
  // The multi-step wizards keep their own label scale; the profile editor
  // uses the Design Hub card label (13px / 500).
  const { fieldLabelClass: labelClass, showExperienceSubtitle } =
    useProfileSectionLayout();

  const { fields, move, append, remove, createPeriodChangeHandlers } =
    useRepeatablePeriodSection(form, { arrayName: 'educations' });
  const cardsRef = useRef<HTMLDivElement | null>(null);
  const addButtonRef = useRef<HTMLButtonElement | null>(null);

  const addEducation = () => {
    append({
      id: -1,
      subject: '',
      school: '',
      education_period_start: '',
      education_period_end: '',
    });
  };

  return (
    <Section
      title={EDUCATION_SECTION_TITLE}
      required={isMentor}
      optional={!isMentor}
      subtitle={
        isMentor && showExperienceSubtitle
          ? '補充與服務主題相關的背景。'
          : undefined
      }
      variant="option-a"
    >
      <SectionEmptyHint show={isMentor && fields.length === 0}>
        請新增至少一項教育經歷
      </SectionEmptyHint>
      <div ref={cardsRef}>
        {fields.map((field, index) => {
          const { handleStartYearChange, handleEndYearChange } =
            createPeriodChangeHandlers(index);
          const canRemove = !isMentor || fields.length > 1;

          return (
            <div
              key={field.id}
              data-testid="education-card"
              className={EXPERIENCE_CARD_CLASSES}
            >
              <ExperienceReorderHeader
                index={index}
                total={fields.length}
                itemLabel="教育經歷"
                onMove={move}
              />
              <div
                data-testid="education-fields"
                className={EXPERIENCE_CARD_FIELDS_CLASSES}
              >
                <FormField
                  control={control}
                  name={`educations.${index}.subject`}
                  render={({ field }) => (
                    <FormItem className={EXPERIENCE_CARD_ITEM_CLASSES}>
                      <FormLabel className={labelClass}>主修</FormLabel>
                      <FormControl>
                        <Input {...field} placeholder="例如：資訊工程學系" />
                      </FormControl>
                      <FormMessage />
                    </FormItem>
                  )}
                />
                <FormField
                  control={control}
                  name={`educations.${index}.school`}
                  render={({ field }) => (
                    <SchoolComboboxField
                      field={field}
                      labelClassName={labelClass}
                    />
                  )}
                />
                <FormField
                  control={control}
                  name={`educations.${index}.education_period_start`}
                  render={({ field }) => (
                    <FormItem className={EXPERIENCE_CARD_ITEM_CLASSES}>
                      <FormLabel className={labelClass}>開始年份</FormLabel>
                      <Select
                        onValueChange={handleStartYearChange(field.onChange)}
                        defaultValue={field.value}
                      >
                        <FormControl>
                          <SelectTrigger>
                            <SelectValue placeholder="請選擇" />
                          </SelectTrigger>
                        </FormControl>
                        <SelectContent>
                          {YEAR_OPTIONS.map((year) => (
                            <SelectItem key={year} value={year}>
                              {year}
                            </SelectItem>
                          ))}
                        </SelectContent>
                      </Select>
                      <FormMessage />
                    </FormItem>
                  )}
                />
                <FormField
                  control={control}
                  name={`educations.${index}.education_period_end`}
                  render={({ field }) => (
                    <FormItem className={EXPERIENCE_CARD_ITEM_CLASSES}>
                      <FormLabel className={labelClass}>結束年份</FormLabel>
                      <Select
                        onValueChange={handleEndYearChange(field.onChange)}
                        defaultValue={field.value}
                      >
                        <FormControl>
                          <SelectTrigger>
                            <SelectValue placeholder="請選擇" />
                          </SelectTrigger>
                        </FormControl>
                        <SelectContent>
                          <SelectItem value="now">至今</SelectItem>
                          {YEAR_OPTIONS.map((year) => (
                            <SelectItem key={year} value={year}>
                              {year}
                            </SelectItem>
                          ))}
                        </SelectContent>
                      </Select>
                      <FormMessage />
                    </FormItem>
                  )}
                />
              </div>

              {canRemove && (
                <div className="mt-6">
                  <ConfirmDialog
                    analyticsFeature={analyticsFeature}
                    title="要刪除這筆學歷嗎？"
                    description="您確定要移除這個區塊嗎？"
                    onConfirm={() => {
                      remove(index);
                      focusAfterExperienceRemoved(
                        cardsRef.current,
                        index,
                        addButtonRef.current
                      );
                    }}
                    trigger={
                      <Button
                        type="button"
                        variant="dangerSoft"
                        className="focus-visible:ring-offset-0"
                        data-analytics-click="profile_edit_remove_education"
                        data-analytics-location="education_section"
                        data-analytics-feature={analyticsFeature}
                      >
                        <TrashIcon className="mr-2 size-5" />
                        移除
                      </Button>
                    }
                  />
                </div>
              )}
            </div>
          );
        })}
      </div>

      <SectionAddButton ref={addButtonRef} onClick={addEducation}>
        新增教育經歷
      </SectionAddButton>
      {(errors.educations?.message ?? errors.educations?.root?.message) && (
        <p className="text-status-error-default mt-2 text-sm font-medium">
          {errors.educations?.message ?? errors.educations?.root?.message}
        </p>
      )}
    </Section>
  );
};
