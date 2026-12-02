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
 * 儲存 is the shared primary Button as is (Bonny 12/02 Q1, #1010): dark teal,
 * white text, 16px radius, single no-offset focus ring, busy state stays dark.
 * Only the editor's own size / weight (Design Hub `.mp-edit-actions`,
 * 500 weight) is set here. 取消 is the shared ghost with the same radius.
 */
const CANCEL_BUTTON_COLOR_CLASSES =
  'text-text-primary focus-visible:ring-offset-0';

/** Header buttons: 88x44 on desktop, compact 13px / 48px tall on mobile. */
const HEADER_BUTTON_SIZE_CLASSES =
  'h-12 min-w-0 px-3 text-13 sm:h-11 sm:min-w-[88px] sm:px-4 sm:text-sm';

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
          CANCEL_BUTTON_COLOR_CLASSES,
          'font-medium',
          inHeader
            ? HEADER_BUTTON_SIZE_CLASSES
            : 'h-11 w-24 shrink-0 px-4 text-sm md:w-auto md:min-w-[88px]'
        )}
        onClick={onBack}
        disabled={isSaving}
      >
        取消
      </Button>

      <Button
        type="submit"
        variant="default"
        tabIndex={tabIndex}
        className={cn(
          'font-medium whitespace-nowrap',
          inHeader
            ? HEADER_BUTTON_SIZE_CLASSES
            : 'h-11 min-w-0 flex-1 px-4 text-sm md:min-w-[88px] md:flex-none'
        )}
        form={EDIT_PROFILE_FORM_ID}
        disabled={isSaving || submitDisabled}
        aria-busy={isSaving || undefined}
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
