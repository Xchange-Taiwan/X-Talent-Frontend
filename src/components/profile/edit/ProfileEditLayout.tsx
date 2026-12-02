'use client';

import React, { useState } from 'react';

import { useFixedHeaderBottom } from '@/hooks/useFixedHeaderBottom';
import { useScrolledPast } from '@/hooks/useScrolledPast';
import { cn } from '@/lib/utils';

import {
  EDITOR_CONTENT_SCROLL_MARGIN_CLASSES,
  PROFILE_EDIT_SHELL_CLASSES,
} from './editorLayout';
import { EditPageHeader, EditSaveBar } from './EditPageHeader';
import { ProfileEditChapterNav } from './ProfileEditChapterNav';
import {
  editorScrollMarginStyle,
  useEditorScrollMargins,
  useKeepFocusClearOfChrome,
} from './useEditorScrollMargins';

export interface ProfileEditLayoutProps {
  isMentor: boolean;
  isSaving: boolean;
  /** 取消: the same handler for the page header and the bottom save bar. */
  onBack: () => void;
  submitDisabled?: boolean;
  /** The editor form (it must use `EDIT_PROFILE_FORM_ID` as its id). */
  children: React.ReactNode;
}

/**
 * Frame of the single-page profile editor (Design Hub `mentee-edit`, #1007):
 * page header, 1160px shell with the chapter nav, and the bottom save bar
 * that slides in once the header has scrolled out of view. Shared by
 * `edit/container.tsx` and the `ProfileEditPage` story.
 */
export function ProfileEditLayout({
  isMentor,
  isSaving,
  onBack,
  submitDisabled,
  children,
}: ProfileEditLayoutProps) {
  // Site header + announcement banner bottom, read once here for the save
  // bar trigger and the scroll margins (one shared <html> observer).
  const headerBottom = useFixedHeaderBottom();
  const [pageHeader, setPageHeader] = useState<HTMLElement | null>(null);
  const isSaveBarVisible = useScrolledPast(pageHeader, headerBottom);
  const [chapterNav, setChapterNav] = useState<HTMLElement | null>(null);
  const [saveBar, setSaveBar] = useState<HTMLElement | null>(null);
  const [content, setContent] = useState<HTMLElement | null>(null);
  // Keeps keyboard focus out from under the sticky nav and save bar.
  const scrollMargins = useEditorScrollMargins({
    headerBottom,
    chapterNav,
    saveBar,
    saveBarVisible: isSaveBarVisible,
  });
  useKeepFocusClearOfChrome(content, scrollMargins);

  return (
    <div>
      <EditPageHeader
        ref={setPageHeader}
        isSaving={isSaving}
        onBack={onBack}
        isMentor={isMentor}
        submitDisabled={submitDisabled}
      />

      <div
        data-testid="profile-edit-shell"
        className={PROFILE_EDIT_SHELL_CLASSES}
      >
        <ProfileEditChapterNav
          ref={setChapterNav}
          isMentor={isMentor}
          scrollMarginTopPx={scrollMargins.top}
          className="mb-6 lg:mb-0"
        />
        <div
          ref={setContent}
          data-testid="profile-edit-content"
          className={cn('min-w-0 flex-1', EDITOR_CONTENT_SCROLL_MARGIN_CLASSES)}
          style={editorScrollMarginStyle(scrollMargins)}
        >
          {children}
        </div>
      </div>

      {/* Last child of the page: sticky to the viewport bottom while the
          editor scrolls, then parked after the last field. */}
      <EditSaveBar
        ref={setSaveBar}
        visible={isSaveBarVisible}
        isSaving={isSaving}
        onBack={onBack}
        isMentor={isMentor}
        submitDisabled={submitDisabled}
      />
    </div>
  );
}
