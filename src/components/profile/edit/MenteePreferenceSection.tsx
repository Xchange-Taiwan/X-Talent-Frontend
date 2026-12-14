'use client';

import React from 'react';
import {
  type FieldPath,
  type UseFormReturn,
  useFormState,
  useWatch,
} from 'react-hook-form';

import type { Category } from '@/components/ui/category-multi-select';
import { CompactCategoryPicker } from '@/components/ui/compact-category-picker';
import { InlineCategoryChecklist } from '@/components/ui/inline-category-checklist';
import {
  MENTEE_MAX_WANT_POSITIONS,
  MENTEE_MAX_WANT_TAGS,
  type ProfileFormValues,
} from '@/schemas/profileSchema';

import { useProfileSectionLayout } from './profileSectionLayout';
import { RequiredIndicator } from './RequiredIndicator';
import { Section } from './Section';

export interface MenteePreferenceSectionProps {
  form: UseFormReturn<ProfileFormValues>;
  wantPositionCategories: Category[];
  wantSkillCategories: Category[];
  wantTopicCategories: Category[];
  /** Positions are required: red * on 有興趣多了解的職位. */
  required?: boolean;
  /**
   * Skills and topics are required (red * on both). Defaults to `required`;
   * the profile editor passes `false`, since only the onboarding schema
   * requires them and only required fields get a * (#1009 Q12).
   */
  requirePreferences?: boolean;
  /**
   * Render only part of the section, so a multi-step form can put the
   * position picker and the skill/topic pickers on separate pages (#993).
   * Defaults to the full section.
   */
  part?: 'all' | 'positions' | 'preferences';
  /**
   * How positions are picked. `popover` (default): the 「＋新增職位」 button
   * and its searchable popover, as in the profile editor. `checklist`: every
   * position listed on the page as grouped checkboxes — mentee onboarding
   * step 3 only (#996 / #1014). There the step heading carries the question,
   * the red * and the 「已選 N / 10」 counter (#1021), so the section draws
   * no title or count of its own; `positionHeadingId` is that heading's id.
   */
  positionPicker?: 'popover' | 'checklist';
  /** Id of the step heading that labels the on-page position list. */
  positionHeadingId?: string;
  /**
   * How skills and topics are picked. `popover` (default): the anchored
   * popover, as in the profile editor. `dialog`: mentee onboarding step 4
   * (#1021): the two fields side by side on desktop, the count right after
   * each label, and a centered dialog picker.
   */
  preferencePicker?: 'popover' | 'dialog';
  /**
   * Extra classes for the on-page position list (`positionPicker="checklist"`),
   * e.g. its height cap. The layout that hosts the section owns this, since
   * only it knows how much screen height is left.
   */
  positionListClassName?: string;
}

/** Error line under a picker (`role="alert"`), or nothing. */
function FieldError({ message, id }: { message: string | null; id?: string }) {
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

interface OnboardingPickerFieldProps {
  id: string;
  label: string;
  required: boolean;
  count: string;
  error: string | null;
  children: React.ReactNode;
}

/**
 * One field of mentee step 4 (#1021): label, red * and 「已選 N / 10」 on one
 * line (14px / 500 label, 12px count), 16px (12px on phones) above the picker.
 */
function OnboardingPickerField({
  id,
  label,
  required,
  count,
  error,
  children,
}: OnboardingPickerFieldProps) {
  const labelId = React.useId();
  return (
    <div id={id} className="min-w-0">
      <div className="mb-3 flex flex-wrap items-baseline gap-x-2 sm:mb-4">
        <p
          id={labelId}
          className="text-text-primary text-sm leading-5 font-medium"
        >
          {label}
          <RequiredIndicator show={required} position="suffix" />
        </p>
        <span
          aria-live="polite"
          aria-atomic="true"
          className="text-text-tertiary shrink-0 text-xs leading-[18px] tabular-nums"
        >
          {count}
        </span>
      </div>
      <div role="group" aria-labelledby={labelId} className="space-y-2">
        {children}
        <FieldError message={error} />
      </div>
    </div>
  );
}

type WantField = Extract<
  FieldPath<ProfileFormValues>,
  'want_position' | 'want_skill' | 'want_topic'
>;

/**
 * Mentee interests: positions, skills and topics as three independent lists
 * (#1000). The backend only stores flat `want_*` arrays until it can keep
 * skills and topics per position (#964); binding them comes back with #965,
 * #966 and #999.
 */
function MenteePreferenceSectionInner({
  form,
  wantPositionCategories,
  wantSkillCategories,
  wantTopicCategories,
  required = false,
  requirePreferences = required,
  part = 'all',
  positionPicker = 'popover',
  positionHeadingId,
  preferencePicker = 'popover',
  positionListClassName,
}: MenteePreferenceSectionProps) {
  const positionErrorId = React.useId();
  const { pickerVariant, preferenceListClass } = useProfileSectionLayout();
  const showPositions = part !== 'preferences';
  const showPreferences = part !== 'positions';

  const [positions = [], skills = [], topics = []] = useWatch({
    control: form.control,
    name: ['want_position', 'want_skill', 'want_topic'],
  });
  const { errors, isSubmitted } = useFormState({ control: form.control });

  const setList = (field: WantField, next: string[]) => {
    form.setValue(field, next, {
      shouldDirty: true,
      shouldValidate: isSubmitted,
    });
    if (next.length > 0) form.clearErrors(field);
  };

  const errorText = (field: WantField) => {
    const fieldError = errors[field];
    const message = fieldError?.message ?? fieldError?.root?.message;
    return message ? String(message) : null;
  };
  const positionError = errorText('want_position');
  const isChecklist = positionPicker === 'checklist';
  const positionCountText = `已選 ${positions.length} / ${MENTEE_MAX_WANT_POSITIONS}`;
  // The slice is a deliberate second guard: the pickers already stop at the
  // limit, but the form must never hold more than 10 positions.
  const onPositionsChange = (next: string[]) =>
    setList('want_position', next.slice(0, MENTEE_MAX_WANT_POSITIONS));
  const skillError = errorText('want_skill');
  const topicError = errorText('want_topic');
  const isDialog = preferencePicker === 'dialog';

  return (
    <div className="space-y-7">
      {showPositions && isChecklist && (
        <div
          id="want_position"
          data-testid="mentee-section-preferences"
          role="group"
          aria-labelledby={positionHeadingId}
          className="space-y-2"
        >
          <InlineCategoryChecklist
            categories={wantPositionCategories}
            value={positions}
            onChange={onPositionsChange}
            maxSelected={MENTEE_MAX_WANT_POSITIONS}
            invalid={Boolean(positionError)}
            describedBy={positionError ? positionErrorId : undefined}
            emptyText="目前沒有可選擇的職位"
            className={positionListClassName}
          />
          <FieldError id={positionErrorId} message={positionError} />
        </div>
      )}

      {showPositions && !isChecklist && (
        <Section
          id="want_position"
          dataTestId="mentee-section-preferences"
          variant="option-a"
          title="有興趣多了解的職位"
          required={required}
        >
          <div className="space-y-2">
            <CompactCategoryPicker
              categories={wantPositionCategories}
              value={positions}
              onChange={onPositionsChange}
              maxSelected={MENTEE_MAX_WANT_POSITIONS}
              addLabel="新增職位"
              searchPlaceholder="搜尋職位"
              variant={pickerVariant}
              countText={positionCountText}
            />
            <FieldError id={positionErrorId} message={positionError} />
          </div>
        </Section>
      )}

      {showPreferences && isDialog && (
        <div
          data-testid="mentee-preference-panel"
          // Two columns above 600px, one below, 24px apart (prototype).
          className="grid grid-cols-1 gap-6 min-[601px]:grid-cols-2"
        >
          <OnboardingPickerField
            id="want_skill"
            label="想加強的技能"
            required={requirePreferences}
            count={`已選 ${skills.length} / ${MENTEE_MAX_WANT_TAGS}`}
            error={skillError}
          >
            <CompactCategoryPicker
              categories={wantSkillCategories}
              value={skills}
              onChange={(next) =>
                setList('want_skill', next.slice(0, MENTEE_MAX_WANT_TAGS))
              }
              maxSelected={MENTEE_MAX_WANT_TAGS}
              addLabel="新增技能"
              searchPlaceholder="搜尋技能"
              variant="onboarding"
              presentation="dialog"
              countText=""
            />
          </OnboardingPickerField>
          <OnboardingPickerField
            id="want_topic"
            label="想了解的主題"
            required={requirePreferences}
            count={`已選 ${topics.length} / ${MENTEE_MAX_WANT_TAGS}`}
            error={topicError}
          >
            <CompactCategoryPicker
              categories={wantTopicCategories}
              value={topics}
              onChange={(next) =>
                setList('want_topic', next.slice(0, MENTEE_MAX_WANT_TAGS))
              }
              maxSelected={MENTEE_MAX_WANT_TAGS}
              addLabel="新增主題"
              searchPlaceholder="搜尋主題"
              variant="onboarding"
              presentation="dialog"
              countText=""
            />
          </OnboardingPickerField>
        </div>
      )}

      {showPreferences && !isDialog && (
        <div
          data-testid="mentee-preference-panel"
          className={preferenceListClass}
        >
          <Section
            id="want_skill"
            variant="option-a"
            noBorderTop
            title="想加強的技能"
            required={requirePreferences}
          >
            <div className="space-y-2">
              <CompactCategoryPicker
                categories={wantSkillCategories}
                value={skills}
                onChange={(next) =>
                  setList('want_skill', next.slice(0, MENTEE_MAX_WANT_TAGS))
                }
                maxSelected={MENTEE_MAX_WANT_TAGS}
                addLabel="新增技能"
                searchPlaceholder="搜尋技能"
                variant={pickerVariant}
                countText={`已選 ${skills.length} / ${MENTEE_MAX_WANT_TAGS}`}
              />
              <FieldError message={skillError} />
            </div>
          </Section>

          <Section
            id="want_topic"
            variant="option-a"
            noBorderTop
            title="想了解的主題"
            required={requirePreferences}
          >
            <div className="space-y-2">
              <CompactCategoryPicker
                categories={wantTopicCategories}
                value={topics}
                onChange={(next) =>
                  setList('want_topic', next.slice(0, MENTEE_MAX_WANT_TAGS))
                }
                maxSelected={MENTEE_MAX_WANT_TAGS}
                addLabel="新增主題"
                searchPlaceholder="搜尋主題"
                variant={pickerVariant}
                countText={`已選 ${topics.length} / ${MENTEE_MAX_WANT_TAGS}`}
              />
              <FieldError message={topicError} />
            </div>
          </Section>
        </div>
      )}
    </div>
  );
}

export const MenteePreferenceSection = React.memo(MenteePreferenceSectionInner);
