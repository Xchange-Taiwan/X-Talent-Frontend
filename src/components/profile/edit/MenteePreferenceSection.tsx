'use client';

import React from 'react';
import {
  type FieldPath,
  type UseFormReturn,
  useFormState,
  useWatch,
} from 'react-hook-form';

import { useSectionLayout } from '@/components/form-layout/sectionLayout';
import type { Category } from '@/components/ui/category-multi-select';
import { CompactCategoryPicker } from '@/components/ui/compact-category-picker';
import {
  MENTEE_MAX_WANT_POSITIONS,
  MENTEE_MAX_WANT_TAGS,
  type ProfileFormValues,
} from '@/schemas/profileSchema';

import {
  EDITOR_LABEL_COLUMN_CLASSES,
  EDITOR_LABEL_TEXT_CLASSES,
  EDITOR_ROW_CLASSES,
} from './editorLayout';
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
}: MenteePreferenceSectionProps) {
  const { stacked } = useSectionLayout();
  const showPositions = part !== 'preferences';
  const showPreferences = part !== 'positions';
  const rowClass = stacked
    ? 'flex flex-col gap-3 sm:gap-4'
    : EDITOR_ROW_CLASSES;
  const labelColumnClass = stacked ? undefined : EDITOR_LABEL_COLUMN_CLASSES;
  const labelTextClass = stacked
    ? 'text-text-primary text-sm font-bold'
    : EDITOR_LABEL_TEXT_CLASSES;
  const pickerVariant = stacked ? 'default' : 'editor';
  const requiredMark = (
    <RequiredIndicator
      show={requirePreferences}
      position={stacked ? 'suffix' : 'prefix'}
    />
  );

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
  const skillError = errorText('want_skill');
  const topicError = errorText('want_topic');

  return (
    <div className="space-y-7">
      {showPositions && (
        <Section
          id="want_position"
          dataTestId="mentee-section-preferences"
          variant="option-a"
          title="有興趣多了解的職位"
          required={required}
          requiredPosition={stacked ? 'suffix' : 'prefix'}
        >
          <div className="space-y-2">
            <CompactCategoryPicker
              categories={wantPositionCategories}
              value={positions}
              onChange={(next) =>
                setList(
                  'want_position',
                  next.slice(0, MENTEE_MAX_WANT_POSITIONS)
                )
              }
              maxSelected={MENTEE_MAX_WANT_POSITIONS}
              addLabel="新增職位"
              searchPlaceholder="搜尋職位"
              variant={pickerVariant}
              countText={`已選 ${positions.length} / ${MENTEE_MAX_WANT_POSITIONS}`}
            />
            {positionError && (
              <p
                role="alert"
                className="text-status-error-default text-sm font-medium"
              >
                {positionError}
              </p>
            )}
          </div>
        </Section>
      )}

      {showPreferences && (
        <div data-testid="mentee-preference-panel" className="space-y-6">
          <div id="want_skill" className={rowClass}>
            <div className={labelColumnClass}>
              <p className={labelTextClass}>
                {!stacked && requiredMark}
                想加強的技能
                {stacked && requiredMark}
              </p>
            </div>
            <div className="min-w-0 flex-1 space-y-2">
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
              {skillError && (
                <p
                  role="alert"
                  className="text-status-error-default text-sm font-medium"
                >
                  {skillError}
                </p>
              )}
            </div>
          </div>

          <div id="want_topic" className={rowClass}>
            <div className={labelColumnClass}>
              <p className={labelTextClass}>
                {!stacked && requiredMark}
                想了解的主題
                {stacked && requiredMark}
              </p>
            </div>
            <div className="min-w-0 flex-1 space-y-2">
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
              {topicError && (
                <p
                  role="alert"
                  className="text-status-error-default text-sm font-medium"
                >
                  {topicError}
                </p>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

export const MenteePreferenceSection = React.memo(MenteePreferenceSectionInner);
