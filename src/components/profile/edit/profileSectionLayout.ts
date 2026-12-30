'use client';

import { useMemo } from 'react';

import { useSectionLayout } from '@/components/form-layout/sectionLayout';

import { EDITOR_FIELD_LABEL_CLASSES } from './editorLayout';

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
  /** 「選填」 badge on optional sections; the editor marks only required ones. */
  showOptionalBadge: boolean;
  /** 「請新增至少一項…」 hint; the wizard shows only the 「新增」 button. */
  showEmptyHint: boolean;
  /** One line under 工作經驗／教育經歷; Design Hub has none in the wizard (#1008). */
  showExperienceSubtitle: boolean;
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
  /** Inline section: title row spacing without / with a subtitle, subtitle spacing. */
  inlineHeaderClass: string;
  inlineHeaderWithSubtitleClass: string;
  inlineSubtitleClass: string;
  /**
   * Gap between the mentee 技能 / 主題 pickers. The editor matches the 28px
   * between 職位 and 技能, so all three are evenly spaced (#1007).
   * Not used by the wizard step 4, which has its own spacing (#1069).
   */
  preferenceListClass: string;
}

const EDITOR_SECTION_STYLES: ProfileSectionStyles = {
  pickerVariant: 'editor',
  showOptionalBadge: false,
  showEmptyHint: true,
  showExperienceSubtitle: true,
  addButtonClass: EDITOR_ADD_BUTTON_CLASSES,
  fieldLabelClass: EDITOR_FIELD_LABEL_CLASSES,
  checkboxLabelClass: EDITOR_FIELD_LABEL_CLASSES,
  descriptionTextareaClass: 'min-h-24 px-3.5 py-3 sm:min-h-40',
  linkListClass: 'gap-5',
  linkItemClass: 'space-y-2',
  linkLabelClass: EDITOR_FIELD_LABEL_CLASSES,
  inlineHeaderClass: 'mb-2',
  inlineHeaderWithSubtitleClass: 'mb-2',
  inlineSubtitleClass: 'mb-2',
  preferenceListClass: 'space-y-7',
};

/** #984 v25: 12px from label to field on mobile, 16px on desktop. */
const WIZARD_SECTION_STYLES: ProfileSectionStyles = {
  pickerVariant: 'default',
  showOptionalBadge: true,
  showEmptyHint: false,
  showExperienceSubtitle: false,
  addButtonClass: STACKED_ADD_BUTTON_CLASSES,
  // The wizards keep the FormLabel default scale.
  fieldLabelClass: undefined,
  checkboxLabelClass: 'text-sm font-normal',
  descriptionTextareaClass: 'h-24',
  linkListClass: 'gap-6',
  linkItemClass: 'flex flex-col gap-3 space-y-0 sm:gap-4',
  linkLabelClass: 'text-text-primary text-sm font-medium',
  inlineHeaderClass: 'mb-3 sm:mb-4',
  inlineHeaderWithSubtitleClass: 'mb-1',
  inlineSubtitleClass: 'mb-3 sm:mb-4',
  preferenceListClass: 'space-y-6',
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
