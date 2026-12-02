'use client';

import { useMemo } from 'react';

import { useSectionLayout } from '@/components/form-layout/sectionLayout';

import {
  EDITOR_FIELD_LABEL_CLASSES,
  EDITOR_LABEL_COLUMN_CLASSES,
  EDITOR_LABEL_TEXT_CLASSES,
  EDITOR_ROW_CLASSES,
} from './editorLayout';

/**
 * 「新增」 button of a repeatable section (work / education) inside a
 * multi-step page, where it is often the page's only action: a full-width
 * dashed tile, as in the 11/30 prototype.
 */
export const STACKED_ADD_BUTTON_CLASSES =
  'border-brand-300 bg-brand-50 text-brand-700 hover:bg-brand-100 h-[52px] w-full justify-center rounded-2xl border border-dashed font-medium focus-visible:ring-offset-0';

/** The same button in the profile editor: the original ghost button. */
const EDITOR_ADD_BUTTON_CLASSES =
  'text-brand-500 rounded-full px-4 py-3 focus-visible:ring-offset-0';

/**
 * Everything the profile sections draw differently in the profile editor
 * (`/profile/[id]/edit`, Design Hub `mentee-edit`, #1007) and inside a
 * multi-step onboarding wizard (#984 v25, #992, #993). Sections read these
 * values instead of branching on `stacked` themselves.
 */
export interface ProfileSectionStyles {
  /** Chip picker look: `editor` = Design Hub chip metrics. */
  pickerVariant: 'default' | 'editor';
  /** Where the red * sits: before the label (editor) or after it (wizard). */
  requiredPosition: 'prefix' | 'suffix';
  /** 「選填」 badge on optional sections; the editor marks only required ones. */
  showOptionalBadge: boolean;
  /** 「請新增至少一項…」 hint; the wizard subtitle already says it. */
  showEmptyHint: boolean;
  /** 「新增工作經驗／教育經歷」 button. */
  addButtonClass: string;
  /** Field label inside a work / education card (undefined = FormLabel default). */
  fieldLabelClass: string | undefined;
  /** 「設為頁面顯示的職稱」 checkbox label. */
  checkboxLabelClass: string;
  /** Size of the work-experience 描述 textarea. */
  descriptionTextareaClass: string;
  /** Personal links: gap between fields, one field, its label. */
  linkListClass: string;
  linkItemClass: string;
  linkLabelClass: string;
  /** Mentee 想加強的技能 / 想了解的主題 rows (label column + picker). */
  preferenceRowClass: string;
  preferenceLabelColumnClass: string | undefined;
  preferenceLabelTextClass: string;
  /** Inline section: title row spacing without / with a subtitle, subtitle spacing. */
  inlineHeaderClass: string;
  inlineHeaderWithSubtitleClass: string;
  inlineSubtitleClass: string;
}

const EDITOR_SECTION_STYLES: ProfileSectionStyles = {
  pickerVariant: 'editor',
  requiredPosition: 'prefix',
  showOptionalBadge: false,
  showEmptyHint: true,
  addButtonClass: EDITOR_ADD_BUTTON_CLASSES,
  fieldLabelClass: EDITOR_FIELD_LABEL_CLASSES,
  checkboxLabelClass: EDITOR_FIELD_LABEL_CLASSES,
  descriptionTextareaClass: 'min-h-24 px-3.5 py-3 sm:min-h-40',
  linkListClass: 'gap-5',
  linkItemClass: 'space-y-2',
  linkLabelClass: EDITOR_FIELD_LABEL_CLASSES,
  preferenceRowClass: EDITOR_ROW_CLASSES,
  preferenceLabelColumnClass: EDITOR_LABEL_COLUMN_CLASSES,
  preferenceLabelTextClass: EDITOR_LABEL_TEXT_CLASSES,
  inlineHeaderClass: 'mb-2',
  inlineHeaderWithSubtitleClass: 'mb-2',
  inlineSubtitleClass: 'mb-2',
};

/** #984 v25: 12px from label to field on mobile, 16px on desktop. */
const WIZARD_SECTION_STYLES: ProfileSectionStyles = {
  pickerVariant: 'default',
  requiredPosition: 'suffix',
  showOptionalBadge: true,
  showEmptyHint: false,
  addButtonClass: STACKED_ADD_BUTTON_CLASSES,
  // The wizards keep the FormLabel default scale.
  fieldLabelClass: undefined,
  checkboxLabelClass: 'text-sm font-normal',
  descriptionTextareaClass: 'h-24',
  linkListClass: 'gap-6',
  linkItemClass: 'flex flex-col gap-3 space-y-0 sm:gap-4',
  linkLabelClass: 'text-text-primary text-sm font-medium',
  preferenceRowClass: 'flex flex-col gap-3 sm:gap-4',
  preferenceLabelColumnClass: undefined,
  preferenceLabelTextClass: 'text-text-primary text-sm font-bold',
  inlineHeaderClass: 'mb-3 sm:mb-4',
  inlineHeaderWithSubtitleClass: 'mb-1',
  inlineSubtitleClass: 'mb-3 sm:mb-4',
};

export interface ProfileSectionLayout extends ProfileSectionStyles {
  /** Inside a multi-step page: sections stack (label above field). */
  stacked: boolean;
  /** Section titles that only repeat the step heading. */
  hiddenTitles: readonly string[] | undefined;
}

/**
 * Section layout plus the derived profile-section styles. Without a
 * `SectionLayoutProvider` (the profile editor) it returns the editor values;
 * a multi-step form's `stacked` provider switches to the wizard values.
 *
 * The derived styles live here, in the profile feature, so the generic
 * `form-layout/sectionLayout` context stays free of profile classes.
 */
export function useProfileSectionLayout(): ProfileSectionLayout {
  const { stacked = false, hiddenTitles } = useSectionLayout();
  return useMemo(
    () => ({
      ...(stacked ? WIZARD_SECTION_STYLES : EDITOR_SECTION_STYLES),
      stacked,
      hiddenTitles,
    }),
    [stacked, hiddenTitles]
  );
}
