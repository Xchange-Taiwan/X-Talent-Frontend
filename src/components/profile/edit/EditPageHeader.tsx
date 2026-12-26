import { Loader2 } from 'lucide-react';
import React from 'react';

import { Button } from '@/components/ui/button';
import { cn } from '@/lib/utils';

import { EDIT_PROFILE_FORM_ID } from './editorLayout';

export interface EditPageActionProps {
  isSaving: boolean;
  onBack: () => void;
  isMentor?: boolean;
  submitDisabled?: boolean;
}

/**
 * First-time mentor creation renders the multi-step wizard instead of this
 * page, so the editor only has the Mentor / Mentee edit titles.
 */
export function getEditPageTitle({
  isMentor = false,
}: Pick<EditPageActionProps, 'isMentor'>): string {
  return isMentor ? '編輯導師資料' : '編輯個人資訊';
}

const SUBMIT_LABEL = '儲存變更';

/*
 * 儲存 is the shared primary Button as is (Design Hub v25, #1010): light teal,
 * white text, 16px radius, single no-offset focus ring, busy state keeps the
 * normal fill.
 * Design Hub v25 `.mp-edit-actions`: both buttons are the shared 44px /
 * 14px / 400 at every width with a 76px minimum (`--ds-action-min-width`);
 * 取消 is the shared ghost in #474D57 with 16px padding, 儲存變更 keeps the
 * shared 20px padding (96px wide).
 */
const CANCEL_BUTTON_CLASSES = 'text-text-secondary px-4 font-normal';
const ACTION_MIN_WIDTH_CLASS = 'min-w-[76px]';

/**
 * 取消 / 儲存 pair shared by the page header and the bottom save bar, so both
 * always call the same handlers and honour the same saving / disabled state.
 */
function EditPageActions({
  isSaving,
  onBack,
  submitDisabled = false,
  placement,
  tabIndex,
}: EditPageActionProps & {
  placement: 'header' | 'savebar';
  tabIndex?: number;
}) {
  const inHeader = placement === 'header';
  // Same ids from both spots; the location tells header from bottom bar
  // (X-Tracker #1038). Click counts only; saves are profile_update_submitted.
  const analyticsLocation = inHeader
    ? 'profile_edit_header'
    : 'profile_edit_save_bar';
  return (
    <div
      className={cn(
        'flex items-center',
        inHeader
          ? 'shrink-0 gap-1 sm:gap-3'
          : 'w-full gap-3 md:w-auto md:shrink-0'
      )}
    >
      <Button
        type="button"
        variant="ghost"
        tabIndex={tabIndex}
        className={cn(
          CANCEL_BUTTON_CLASSES,
          inHeader
            ? ACTION_MIN_WIDTH_CLASS
            : 'w-24 shrink-0 md:w-auto md:min-w-[76px]'
        )}
        onClick={onBack}
        disabled={isSaving}
        data-analytics-click="profile_edit_cancel_click"
        data-analytics-feature="profile"
        data-analytics-location={analyticsLocation}
      >
        取消
      </Button>

      <Button
        type="submit"
        variant="default"
        tabIndex={tabIndex}
        className={cn(
          'whitespace-nowrap',
          inHeader
            ? ACTION_MIN_WIDTH_CLASS
            : 'min-w-0 flex-1 md:min-w-[76px] md:flex-none'
        )}
        form={EDIT_PROFILE_FORM_ID}
        loading={isSaving}
        disabled={submitDisabled}
        data-analytics-click="profile_edit_save_click"
        data-analytics-feature="profile"
        data-analytics-location={analyticsLocation}
      >
        {isSaving ? (
          <>
            <Loader2 className="mr-2 size-4 animate-spin" aria-hidden="true" />
            儲存中...
          </>
        ) : (
          SUBMIT_LABEL
        )}
      </Button>
    </div>
  );
}

export type EditPageHeaderProps = EditPageActionProps;

/**
 * Page header of the profile editor (#1007): not sticky, title only (24px,
 * 20px on mobile). Once it scrolls out of view the page shows `EditSaveBar`
 * at the bottom instead; forward the ref to `useScrolledPast` for that.
 */
export const EditPageHeader = React.forwardRef<
  HTMLElement,
  EditPageHeaderProps
>(function EditPageHeader(props, ref) {
  return (
    <header
      ref={ref}
      data-testid="edit-page-header"
      className="border-background-border bg-background-white border-b"
    >
      <div className="mx-auto flex max-w-[1160px] flex-wrap items-center justify-between gap-3 p-5 sm:flex-nowrap sm:gap-6 sm:px-6 sm:py-7 lg:px-8">
        <h1 className="text-text-primary min-w-0 text-xl leading-[1.4] font-semibold sm:text-2xl">
          {getEditPageTitle(props)}
        </h1>
        <EditPageActions {...props} placement="header" />
      </div>
    </header>
  );
});

export interface EditSaveBarProps extends EditPageActionProps {
  /** Slide the bar in (true once the page header has scrolled out of view). */
  visible: boolean;
  className?: string;
}

/**
 * Bottom save bar of the profile editor (#1007). Render it as the last child
 * of the page container: it is `sticky bottom-0`, so it rides the bottom of
 * the viewport while the editor scrolls, then settles in its own slot after
 * the last field (never covering it) and above the site footer. Hidden, it
 * collapses to zero height and leaves the tab order. The editor measures it
 * through the forwarded ref to keep focus clear of it (scroll margins).
 */
export const EditSaveBar = React.forwardRef<HTMLDivElement, EditSaveBarProps>(
  function EditSaveBar({ visible, className, ...actionProps }, ref) {
    return (
      <div
        ref={ref}
        data-testid="edit-save-bar"
        data-visible={visible ? 'true' : 'false'}
        aria-hidden={visible ? undefined : true}
        className={cn(
          'border-background-border bg-background-white shadow-save-bar sticky bottom-0 z-30 border-t pb-[env(safe-area-inset-bottom)] transition-[translate,opacity] duration-200 ease-out motion-reduce:transition-none',
          visible
            ? 'max-h-32 translate-y-0 opacity-100'
            : 'pointer-events-none max-h-0 translate-y-full overflow-hidden opacity-0',
          className
        )}
      >
        <div className="mx-auto flex h-16 max-w-[1160px] items-center justify-between gap-4 px-5 sm:px-6 md:h-[68px] lg:px-8">
          <span className="text-text-tertiary text-13 hidden md:inline">
            {getEditPageTitle(actionProps)}
          </span>
          <EditPageActions
            {...actionProps}
            placement="savebar"
            tabIndex={visible ? undefined : -1}
          />
        </div>
      </div>
    );
  }
);
