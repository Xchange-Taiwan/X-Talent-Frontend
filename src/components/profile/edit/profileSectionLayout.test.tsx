import { renderHook } from '@testing-library/react';
import React from 'react';
import { describe, expect, it } from 'vitest';

import {
  type SectionLayoutOptions,
  SectionLayoutProvider,
} from '@/components/form-layout/sectionLayout';

import { EDITOR_FIELD_LABEL_CLASSES } from './editorLayout';
import {
  STACKED_ADD_BUTTON_CLASSES,
  useProfileSectionLayout,
} from './profileSectionLayout';

const withLayout = (value: SectionLayoutOptions) => {
  function LayoutWrapper({ children }: { children: React.ReactNode }) {
    return (
      <SectionLayoutProvider value={value}>{children}</SectionLayoutProvider>
    );
  }
  return LayoutWrapper;
};

describe('useProfileSectionLayout (#1007)', () => {
  it('defaults to the profile editor when no provider is present', () => {
    const { result } = renderHook(() => useProfileSectionLayout());
    expect(result.current).toMatchObject({
      stacked: false,
      hiddenTitles: undefined,
      pickerVariant: 'editor',
      requiredPosition: 'prefix',
      showOptionalBadge: false,
      showEmptyHint: true,
      fieldLabelClass: EDITOR_FIELD_LABEL_CLASSES,
      checkboxLabelClass: EDITOR_FIELD_LABEL_CLASSES,
      descriptionTextareaClass: 'min-h-24 px-3.5 py-3 sm:min-h-40',
      linkListClass: 'gap-5',
      linkItemClass: 'space-y-2',
      linkLabelClass: EDITOR_FIELD_LABEL_CLASSES,
      inlineHeaderClass: 'mb-2',
      inlineHeaderWithSubtitleClass: 'mb-2',
      inlineSubtitleClass: 'mb-2',
      // 28px between every mentee picker (職位 / 技能 / 主題), #1007 round 7.
      preferenceListClass: 'space-y-7',
    });
    // The mentee 技能 / 主題 rows are Sections now, so the layout keeps no
    // row classes of its own for them.
    expect(result.current).not.toHaveProperty('preferenceRowClass');
    expect(result.current).not.toHaveProperty('preferenceLabelColumnClass');
    expect(result.current).not.toHaveProperty('preferenceLabelTextClass');
    expect(result.current.addButtonClass).toContain('rounded-full');
    expect(result.current.addButtonClass).not.toContain('border-dashed');
  });

  it('treats an explicit stacked: false provider like the profile editor', () => {
    const { result } = renderHook(() => useProfileSectionLayout(), {
      wrapper: withLayout({ stacked: false }),
    });
    expect(result.current.stacked).toBe(false);
    expect(result.current.pickerVariant).toBe('editor');
    expect(result.current.fieldLabelClass).toBe(EDITOR_FIELD_LABEL_CLASSES);
  });

  it('returns the multi-step wizard values inside a stacked provider', () => {
    const { result } = renderHook(() => useProfileSectionLayout(), {
      wrapper: withLayout({ stacked: true, hiddenTitles: ['工作經驗'] }),
    });
    expect(result.current).toMatchObject({
      stacked: true,
      hiddenTitles: ['工作經驗'],
      pickerVariant: 'default',
      requiredPosition: 'suffix',
      showOptionalBadge: true,
      showEmptyHint: false,
      fieldLabelClass: undefined,
      checkboxLabelClass: 'text-sm font-normal',
      descriptionTextareaClass: 'h-24',
      linkListClass: 'gap-6',
      linkItemClass: 'flex flex-col gap-3 space-y-0 sm:gap-4',
      linkLabelClass: 'text-text-primary text-sm font-medium',
      inlineHeaderClass: 'mb-3 sm:mb-4',
      inlineHeaderWithSubtitleClass: 'mb-1',
      inlineSubtitleClass: 'mb-3 sm:mb-4',
      // Mentee step 4 (技能 / 主題) keeps its 24px rhythm.
      preferenceListClass: 'space-y-6',
      addButtonClass: STACKED_ADD_BUTTON_CLASSES,
    });
  });

  it('returns a stable object across renders of the same layout', () => {
    const { result, rerender } = renderHook(() => useProfileSectionLayout(), {
      wrapper: withLayout({ stacked: true }),
    });
    const first = result.current;
    rerender();
    expect(result.current).toBe(first);
  });
});
