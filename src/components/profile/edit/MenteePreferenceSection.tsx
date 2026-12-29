'use client';

import React from 'react';
import type { UseFormReturn } from 'react-hook-form';

import type { Category } from '@/components/ui/category-multi-select';
import { CompactCategoryPicker } from '@/components/ui/compact-category-picker';
import { InlineCategoryChecklist } from '@/components/ui/inline-category-checklist';
import {
  MENTEE_MAX_WANT_POSITIONS,
  MENTEE_MAX_WANT_TAGS,
  type ProfileFormValues,
} from '@/schemas/profileSchema';

import { FieldError } from './FieldError';
import {
  ONBOARDING_PICKER_LIST_CLASSES,
  OnboardingPickerField,
} from './OnboardingPickerField';
import { useProfileSectionLayout } from './profileSectionLayout';
import { Section } from './Section';
import { useTagListField } from './useTagListField';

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
   * popover, as in the profile editor. `dialog`: mentee onboarding step 4:
   * the field shared with the mentor wizard, one under the other (#1069).
   */
  preferencePicker?: 'popover' | 'dialog';
  /**
   * Extra classes for the on-page position list (`positionPicker="checklist"`),
   * e.g. its height cap. The layout that hosts the section owns this, since
   * only it knows how much screen height is left.
   */
  positionListClassName?: string;
}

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

  const positions = useTagListField(
    form,
    'want_position',
    MENTEE_MAX_WANT_POSITIONS
  );
  const skills = useTagListField(form, 'want_skill', MENTEE_MAX_WANT_TAGS);
  const topics = useTagListField(form, 'want_topic', MENTEE_MAX_WANT_TAGS);
  const isChecklist = positionPicker === 'checklist';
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
            value={positions.selected}
            onChange={positions.onChange}
            maxSelected={MENTEE_MAX_WANT_POSITIONS}
            invalid={Boolean(positions.error)}
            describedBy={positions.error ? positionErrorId : undefined}
            emptyText="目前沒有可選擇的職位"
            className={positionListClassName}
          />
          <FieldError id={positionErrorId} message={positions.error} />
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
              value={positions.selected}
              onChange={positions.onChange}
              maxSelected={MENTEE_MAX_WANT_POSITIONS}
              addLabel="新增職位"
              searchPlaceholder="搜尋職位"
              variant={pickerVariant}
              countText={`已選 ${positions.selected.length} / ${MENTEE_MAX_WANT_POSITIONS}`}
            />
            <FieldError id={positionErrorId} message={positions.error} />
          </div>
        </Section>
      )}

      {showPreferences && isDialog && (
        <div
          data-testid="mentee-preference-panel"
          className={ONBOARDING_PICKER_LIST_CLASSES}
        >
          <OnboardingPickerField
            form={form}
            name="want_skill"
            label="想加強的技能"
            required={requirePreferences}
            categories={wantSkillCategories}
            maxSelected={MENTEE_MAX_WANT_TAGS}
            addLabel="新增技能"
            searchPlaceholder="搜尋技能"
          />
          <OnboardingPickerField
            form={form}
            name="want_topic"
            label="想了解的主題"
            required={requirePreferences}
            categories={wantTopicCategories}
            maxSelected={MENTEE_MAX_WANT_TAGS}
            addLabel="新增主題"
            searchPlaceholder="搜尋主題"
          />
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
                value={skills.selected}
                onChange={skills.onChange}
                maxSelected={MENTEE_MAX_WANT_TAGS}
                addLabel="新增技能"
                searchPlaceholder="搜尋技能"
                variant={pickerVariant}
                countText={`已選 ${skills.selected.length} / ${MENTEE_MAX_WANT_TAGS}`}
              />
              <FieldError message={skills.error} />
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
                value={topics.selected}
                onChange={topics.onChange}
                maxSelected={MENTEE_MAX_WANT_TAGS}
                addLabel="新增主題"
                searchPlaceholder="搜尋主題"
                variant={pickerVariant}
                countText={`已選 ${topics.selected.length} / ${MENTEE_MAX_WANT_TAGS}`}
              />
              <FieldError message={topics.error} />
            </div>
          </Section>
        </div>
      )}
    </div>
  );
}

export const MenteePreferenceSection = React.memo(MenteePreferenceSectionInner);
