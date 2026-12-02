'use client';

import { TrashIcon } from '@radix-ui/react-icons';
import React, { useRef } from 'react';
import type { UseFormReturn } from 'react-hook-form';

import { ConfirmDialog } from '@/components/profile/edit/ConfirmDialog';
import {
  ExperienceReorderHeader,
  focusAfterExperienceRemoved,
} from '@/components/profile/edit/ExperienceReorderHeader';
import { SelectField } from '@/components/profile/edit/Fields';
import { Button } from '@/components/ui/button';
import { Checkbox } from '@/components/ui/checkbox';
import {
  FormControl,
  FormField,
  FormItem,
  FormLabel,
  FormMessage,
} from '@/components/ui/form';
import { Input } from '@/components/ui/input';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import { Textarea } from '@/components/ui/textarea';
import {
  useRepeatablePeriodSection,
  YEAR_OPTIONS,
} from '@/hooks/user/profile/useRepeatablePeriodSection';
import { cn } from '@/lib/utils';
import type { ProfileFormValues } from '@/schemas/profileSchema';

import {
  EXPERIENCE_CARD_CLASSES,
  EXPERIENCE_CARD_CONTROL_CLASSES,
  EXPERIENCE_CARD_FIELDS_CLASSES,
  EXPERIENCE_CARD_ITEM_CLASSES,
} from './experienceCardLayout';
import { useProfileSectionLayout } from './profileSectionLayout';
import { Section, SectionAddButton, SectionEmptyHint } from './Section';
import { JOB_EXPERIENCE_SECTION_TITLE } from './sectionTitles';

interface Props {
  industries: {
    subject: string;
    subject_group: string;
  }[];
  locations: {
    value: string;
    text: string;
  }[];
  form: UseFormReturn<ProfileFormValues>;
  isMentor: boolean;
}

export const JobExperienceSection = ({
  industries,
  locations,
  form,
  isMentor,
}: Props) => {
  const {
    control,
    getValues,
    setValue,
    formState: { errors },
  } = form;
  // The multi-step wizards keep their own label scale; the profile editor
  // uses the Design Hub card label (13px / 500).
  const {
    fieldLabelClass: labelClass,
    checkboxLabelClass,
    descriptionTextareaClass,
  } = useProfileSectionLayout();

  const { fields, move, append, remove, createPeriodChangeHandlers } =
    useRepeatablePeriodSection(form, { arrayName: 'work_experiences' });
  const cardsRef = useRef<HTMLDivElement | null>(null);
  const addButtonRef = useRef<HTMLButtonElement | null>(null);

  const setPrimary = (targetIndex: number) => {
    const experiences = getValues('work_experiences') ?? [];
    experiences.forEach((_, i) => {
      setValue(`work_experiences.${i}.is_primary`, i === targetIndex, {
        shouldDirty: true,
      });
    });
  };

  const removeAndReassignPrimary = (index: number) => {
    const experiences = getValues('work_experiences') ?? [];
    const removingPrimary = experiences[index]?.is_primary === true;
    remove(index);

    if (!removingPrimary) return;
    const next = getValues('work_experiences') ?? [];
    if (next.length > 0) {
      setValue(`work_experiences.0.is_primary`, true, { shouldDirty: true });
    }
  };

  const addJob = () => {
    const hasNoExperiences = (getValues('work_experiences') ?? []).length === 0;
    append({
      id: -1,
      job: '',
      company: '',
      job_period_start: '',
      job_period_end: 'now',
      industry: '',
      job_location: 'TWN',
      description: '',
      is_primary: hasNoExperiences,
    });
  };

  return (
    <Section
      title={JOB_EXPERIENCE_SECTION_TITLE}
      required={isMentor}
      optional={!isMentor}
      subtitle={
        isMentor ? '補充與專業相關的工作經歷。建議至少 1 筆。' : undefined
      }
      variant="option-a"
    >
      <SectionEmptyHint show={isMentor && fields.length === 0}>
        請新增至少一項工作經歷
      </SectionEmptyHint>
      <div ref={cardsRef}>
        {fields.map((field, index) => {
          const { handleStartYearChange, handleEndYearChange } =
            createPeriodChangeHandlers(index);
          const canRemove = !isMentor || fields.length > 1;

          return (
            <div
              key={field.id}
              data-testid="work-experience-card"
              className={EXPERIENCE_CARD_CLASSES}
            >
              <ExperienceReorderHeader
                index={index}
                total={fields.length}
                itemLabel="工作經驗"
                onMove={move}
              />
              <div
                data-testid="work-experience-fields"
                className={EXPERIENCE_CARD_FIELDS_CLASSES}
              >
                {/* Title & Company */}
                <FormField
                  control={control}
                  name={`work_experiences.${index}.job`}
                  render={({ field }) => (
                    <FormItem className={EXPERIENCE_CARD_ITEM_CLASSES}>
                      <FormLabel className={labelClass}>職稱</FormLabel>
                      <FormControl>
                        <Input
                          {...field}
                          placeholder="例如：前端工程師"
                          className={EXPERIENCE_CARD_CONTROL_CLASSES}
                        />
                      </FormControl>
                      <FormMessage />
                    </FormItem>
                  )}
                />
                <FormField
                  control={control}
                  name={`work_experiences.${index}.company`}
                  render={({ field }) => (
                    <FormItem className={EXPERIENCE_CARD_ITEM_CLASSES}>
                      <FormLabel className={labelClass}>公司名稱</FormLabel>
                      <FormControl>
                        <Input
                          {...field}
                          placeholder="例如：Startup Studio"
                          className={EXPERIENCE_CARD_CONTROL_CLASSES}
                        />
                      </FormControl>
                      <FormMessage />
                    </FormItem>
                  )}
                />

                {/* Period */}
                <FormField
                  control={control}
                  name={`work_experiences.${index}.job_period_start`}
                  render={({ field }) => (
                    <FormItem className={EXPERIENCE_CARD_ITEM_CLASSES}>
                      <FormLabel className={labelClass}>開始年份</FormLabel>
                      <Select
                        onValueChange={handleStartYearChange(field.onChange)}
                        defaultValue={field.value}
                      >
                        <FormControl>
                          <SelectTrigger
                            className={EXPERIENCE_CARD_CONTROL_CLASSES}
                          >
                            <SelectValue placeholder="請選擇年份" />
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
                  name={`work_experiences.${index}.job_period_end`}
                  render={({ field }) => (
                    <FormItem className={EXPERIENCE_CARD_ITEM_CLASSES}>
                      <FormLabel className={labelClass}>結束年份</FormLabel>
                      <Select
                        onValueChange={handleEndYearChange(field.onChange)}
                        defaultValue={field.value}
                      >
                        <FormControl>
                          <SelectTrigger
                            className={EXPERIENCE_CARD_CONTROL_CLASSES}
                          >
                            <SelectValue placeholder="至今" />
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

                {/* Industry & Location */}
                <div className={EXPERIENCE_CARD_ITEM_CLASSES}>
                  <FormLabel className={labelClass}>產業</FormLabel>
                  <SelectField
                    form={form}
                    name={`work_experiences.${index}.industry`}
                    placeholder="請選擇產業"
                    options={industries.map((i) => ({
                      value: i.subject_group,
                      label: i.subject,
                    }))}
                  />
                </div>

                <div className={EXPERIENCE_CARD_ITEM_CLASSES}>
                  <FormLabel className={labelClass}>地點</FormLabel>
                  <SelectField
                    form={form}
                    name={`work_experiences.${index}.job_location`}
                    placeholder="請選擇地區"
                    options={locations.map((loc) => ({
                      value: loc.value,
                      label: loc.text,
                    }))}
                  />
                </div>

                {/* Description */}
                <FormField
                  control={control}
                  name={`work_experiences.${index}.description`}
                  render={({ field }) => (
                    <FormItem
                      className={cn(
                        EXPERIENCE_CARD_ITEM_CLASSES,
                        'md:col-span-2'
                      )}
                    >
                      <FormLabel className={labelClass}>描述</FormLabel>
                      <FormControl>
                        <Textarea
                          {...field}
                          placeholder="例如：負責產品前端介面，與產品及設計團隊協作。"
                          className={cn(
                            'rounded-lg focus-visible:ring-offset-0',
                            descriptionTextareaClass
                          )}
                        />
                      </FormControl>
                      <FormMessage />
                    </FormItem>
                  )}
                />

                {/* Primary toggle */}
                <FormField
                  control={control}
                  name={`work_experiences.${index}.is_primary`}
                  render={({ field }) => (
                    <FormItem className="flex items-center gap-2 space-y-0 md:col-span-2">
                      <FormControl>
                        <Checkbox
                          checked={field.value ?? false}
                          // One ring without the white offset gap (#1007 QA). A
                          // checked box is filled with brand-500 (the ring
                          // colour), so its ring turns brand-700 to stay visible.
                          className="data-[state=checked]:focus-visible:ring-brand-700 size-6 rounded-[4px] focus-visible:ring-offset-0"
                          onCheckedChange={(checked) => {
                            if (checked) setPrimary(index);
                            else field.onChange(false);
                          }}
                        />
                      </FormControl>
                      <FormLabel
                        className={cn('cursor-pointer', checkboxLabelClass)}
                      >
                        設為頁面顯示的職稱
                      </FormLabel>
                    </FormItem>
                  )}
                />
              </div>

              {canRemove && (
                <div className="mt-6">
                  <ConfirmDialog
                    title="要刪除這段工作經驗嗎？"
                    description="您確定要移除這個區塊嗎？"
                    onConfirm={() => {
                      removeAndReassignPrimary(index);
                      focusAfterExperienceRemoved(
                        cardsRef.current,
                        index,
                        addButtonRef.current
                      );
                    }}
                    trigger={
                      <Button
                        type="button"
                        variant="destructive"
                        className="focus-visible:ring-offset-0"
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

      <SectionAddButton ref={addButtonRef} onClick={addJob}>
        新增工作經驗
      </SectionAddButton>
      {(errors.work_experiences?.message ??
        errors.work_experiences?.root?.message) && (
        <p className="text-status-error-default mt-2 text-sm font-medium">
          {errors.work_experiences?.message ??
            errors.work_experiences?.root?.message}
        </p>
      )}
    </Section>
  );
};
