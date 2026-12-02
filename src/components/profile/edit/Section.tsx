import { PlusIcon } from '@radix-ui/react-icons';
import React from 'react';

import { Button } from '@/components/ui/button';
import { cn } from '@/lib/utils';

import {
  EDITOR_LABEL_COLUMN_CLASSES,
  EDITOR_LABEL_TEXT_CLASSES,
  EDITOR_ROW_CLASSES,
} from './editorLayout';
import { useProfileSectionLayout } from './profileSectionLayout';
import { RequiredIndicator } from './RequiredIndicator';

/**
 * 「新增…」 button of a repeatable section (work / education). It follows
 * the section layout: a full-width dashed tile in a multi-step page, the
 * original ghost button in the profile editor.
 */
export const SectionAddButton = React.forwardRef<
  HTMLButtonElement,
  { onClick: () => void; children: React.ReactNode }
>(function SectionAddButton({ onClick, children }, ref) {
  const { addButtonClass } = useProfileSectionLayout();
  return (
    <Button
      ref={ref}
      type="button"
      variant="ghost"
      className={addButtonClass}
      onClick={onClick}
    >
      <PlusIcon className="mr-2 size-5" />
      {children}
    </Button>
  );
});

/**
 * 「請新增至少一項…」 hint for an empty required repeatable section. Hidden
 * in a multi-step page, where the section subtitle already says it.
 */
export function SectionEmptyHint({
  show,
  children,
}: {
  show: boolean;
  children: React.ReactNode;
}) {
  const { showEmptyHint } = useProfileSectionLayout();
  if (!show || !showEmptyHint) return null;
  return <p className="text-text-tertiary mb-4 text-sm">{children}</p>;
}

//--------------------------------------------------
// 🧩 Section Wrapper (Two-column default & Card variant)
//--------------------------------------------------

interface SectionProps {
  title: string | React.ReactNode;
  children: React.ReactNode;
  id?: string;
  required?: boolean;
  /**
   * Shows a 「選填」 badge, in multi-step pages only. The profile editor
   * marks only required fields (red *) and leaves the rest unmarked
   * (#1009 Q12).
   */
  optional?: boolean;
  /**
   * Where the red * sits. Defaults to the section layout: before the title
   * in the profile editor, after it in a multi-step page. Pass it only to
   * override the layout (e.g. the editor's 姓名).
   */
  requiredPosition?: 'prefix' | 'suffix';
  noBorderTop?: boolean;
  variant?: 'default' | 'card' | 'inline' | 'option-a';
  subtitle?: string;
  headerAction?: React.ReactNode;
  dataTestId?: string;
  className?: string;
  /**
   * Extra classes for the title of an inline section, e.g. the profile
   * editor's 600 / 500 weights (#1007). The multi-step forms keep the default.
   */
  titleClassName?: string;
  /**
   * Extra classes for the title row of an inline section, merged over its
   * spacing, e.g. the profile editor's 12px / 16px gap above 地區 / 經驗 /
   * 產業 (#1007). Other pages keep the shared 8px.
   */
  headerClassName?: string;
}

export const Section = ({
  title,
  children,
  id,
  required = false,
  optional = false,
  requiredPosition: requiredPositionProp,
  noBorderTop = false,
  variant = 'default',
  subtitle,
  headerAction,
  dataTestId,
  className,
  titleClassName,
  headerClassName,
}: SectionProps) => {
  const layout = useProfileSectionLayout();
  const requiredPosition = requiredPositionProp ?? layout.requiredPosition;
  const renderTitleContent = () => (
    <>
      {requiredPosition === 'prefix' && <RequiredIndicator show={required} />}
      {title}
      {requiredPosition === 'suffix' && (
        <RequiredIndicator show={required} position="suffix" />
      )}
      {!required && optional && layout.showOptionalBadge && (
        <span className="text-text-tertiary ml-2 text-xs font-normal">
          選填
        </span>
      )}
    </>
  );

  if (variant === 'inline') {
    return (
      <div
        id={id}
        data-testid={dataTestId}
        className={cn('min-w-0', className)}
      >
        {/*
          Stacked (multi-step) layout follows #984 v25: 12px from label to
          field on mobile, 16px on desktop. The default layout is unchanged.
        */}
        <div
          className={cn(
            'flex items-center justify-between gap-2',
            subtitle
              ? layout.inlineHeaderWithSubtitleClass
              : layout.inlineHeaderClass,
            headerClassName
          )}
        >
          <p
            className={cn(
              'text-text-primary text-sm font-bold',
              titleClassName
            )}
          >
            {renderTitleContent()}
          </p>
          {headerAction}
        </div>
        {subtitle && (
          <p
            className={cn(
              'text-text-tertiary text-xs',
              layout.inlineSubtitleClass
            )}
          >
            {subtitle}
          </p>
        )}
        {children}
      </div>
    );
  }

  if (variant === 'card') {
    return (
      <section
        id={id}
        data-testid={dataTestId}
        className={cn(
          'border-background-border bg-background-white rounded-2xl border p-6 shadow-sm',
          className
        )}
      >
        <div className="mb-5 flex items-start justify-between gap-4">
          <div>
            <h2 className="text-text-primary text-xl font-bold">
              {renderTitleContent()}
            </h2>
            {subtitle && (
              <p className="text-text-tertiary mt-1 text-sm">{subtitle}</p>
            )}
          </div>
          {headerAction}
        </div>
        {children}
      </section>
    );
  }

  if (variant === 'option-a' && layout.stacked) {
    const hideTitle =
      typeof title === 'string' &&
      Boolean(layout.hiddenTitles?.includes(title));
    const showHeader = !hideTitle || Boolean(subtitle);
    return (
      <div
        id={id}
        data-testid={dataTestId}
        data-layout="stacked"
        className={cn('flex flex-col gap-3 sm:gap-4', className)}
      >
        {showHeader && (
          <div>
            {!hideTitle && (
              <p className="text-text-primary text-sm font-bold">
                {renderTitleContent()}
              </p>
            )}
            {subtitle && (
              <p
                className={cn(
                  'text-text-tertiary text-xs leading-relaxed',
                  !hideTitle && 'mt-1.5'
                )}
              >
                {subtitle}
              </p>
            )}
          </div>
        )}
        <div className="min-w-0">
          {children}
          {headerAction && (
            <div className="mt-1.5 flex justify-end">{headerAction}</div>
          )}
        </div>
      </div>
    );
  }

  if (variant === 'option-a') {
    return (
      <div
        id={id}
        data-testid={dataTestId}
        className={cn(
          EDITOR_ROW_CLASSES,
          !noBorderTop && 'border-background-border border-t pt-8',
          className
        )}
      >
        <div className={EDITOR_LABEL_COLUMN_CLASSES}>
          <p className={EDITOR_LABEL_TEXT_CLASSES}>{renderTitleContent()}</p>
          {subtitle && (
            <p className="text-text-tertiary mt-1.5 text-xs leading-relaxed">
              {subtitle}
            </p>
          )}
        </div>
        <div className="min-w-0 flex-1">
          {children}
          {headerAction && (
            <div className="mt-1.5 flex justify-end">{headerAction}</div>
          )}
        </div>
      </div>
    );
  }

  return (
    <div
      id={id}
      data-testid={dataTestId}
      className={cn(
        'border-background-border flex flex-col border-t-2 border-solid pt-10 lg:flex-row',
        className
      )}
    >
      <div className="max-w-80 grow">
        <p className="mb-4 text-xl font-bold">{renderTitleContent()}</p>
      </div>
      <div className="grow">{children}</div>
    </div>
  );
};
