import { PlusIcon } from '@radix-ui/react-icons';
import React from 'react';

import { useSectionLayout } from '@/components/form-layout/sectionLayout';
import { Button } from '@/components/ui/button';
import { cn } from '@/lib/utils';

import { RequiredIndicator } from './RequiredIndicator';

/**
 * 「新增」 button of a repeatable section (work / education) inside a
 * multi-step page, where it is often the page's only action: a full-width
 * dashed tile, as in the 11/30 prototype.
 */
export const STACKED_ADD_BUTTON_CLASSES =
  'border-brand-300 bg-brand-50 text-brand-700 hover:bg-brand-100 h-[52px] w-full justify-center rounded-2xl border border-dashed font-medium focus-visible:ring-offset-0';

const DEFAULT_ADD_BUTTON_CLASSES =
  'text-brand-500 rounded-full px-4 py-3 focus-visible:ring-offset-0';

/**
 * 「新增…」 button of a repeatable section (work / education). It follows
 * the section layout: a full-width dashed tile in a multi-step page, the
 * original ghost button in the profile editor.
 */
export function SectionAddButton({
  onClick,
  children,
}: {
  onClick: () => void;
  children: React.ReactNode;
}) {
  const { stacked } = useSectionLayout();
  return (
    <Button
      type="button"
      variant="ghost"
      className={
        stacked ? STACKED_ADD_BUTTON_CLASSES : DEFAULT_ADD_BUTTON_CLASSES
      }
      onClick={onClick}
    >
      <PlusIcon className="mr-2 size-5" />
      {children}
    </Button>
  );
}

/**
 * Two-column row of the profile editor (Design Hub `mentee-edit`, #1007):
 * 164px label column and 28px gap on desktop, stacked below `lg`.
 */
export const EDITOR_ROW_CLASSES =
  'flex flex-col gap-4 lg:flex-row lg:items-start lg:gap-7';
export const EDITOR_LABEL_COLUMN_CLASSES = 'lg:w-[164px] lg:shrink-0';
/** Editor row label: 14px / 600. */
export const EDITOR_LABEL_TEXT_CLASSES =
  'text-text-primary text-sm leading-[1.6] font-semibold';

/**
 * Field label inside an experience / education card and the personal-link
 * list of the profile editor: 13px / 500, ~9px above the control (#1007).
 */
export const EDITOR_FIELD_LABEL_CLASSES =
  'text-text-primary block text-13 leading-[1.6] font-medium';

/**
 * One field (label + control + message) inside an experience card. A flex
 * gap instead of `space-y`: Radix Select appends a visually hidden native
 * <select> as the last child, so `space-y` gave every select an extra 8px
 * bottom margin and made the rows uneven (#1005). The descendant rule covers
 * `SelectField`, whose own FormItem still uses `space-y`.
 */
export const EXPERIENCE_CARD_ITEM_CLASSES =
  'flex flex-col gap-2 space-y-0 [&_[role=combobox]]:mb-0';

/**
 * Work / education entry card: white surface, hairline border, soft shadow
 * (#1007).
 */
export const EXPERIENCE_CARD_CLASSES =
  'border-background-border bg-background-white mb-4 rounded-xl border p-4 shadow-experience-card sm:p-5';

/**
 * Grid holding the fields of an experience / education card. One grid with a
 * single row gap keeps the vertical rhythm even on mobile, where the old
 * per-row margins stacked to 19–35px gaps (#1005).
 */
export const EXPERIENCE_CARD_FIELDS_CLASSES =
  'grid grid-cols-1 gap-x-6 gap-y-6 md:grid-cols-2';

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
  const { stacked } = useSectionLayout();
  if (!show || stacked) return null;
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
  optional?: boolean;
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
}

export const Section = ({
  title,
  children,
  id,
  required = false,
  optional = false,
  requiredPosition = 'prefix',
  noBorderTop = false,
  variant = 'default',
  subtitle,
  headerAction,
  dataTestId,
  className,
  titleClassName,
}: SectionProps) => {
  const layout = useSectionLayout();
  const renderTitleContent = () => (
    <>
      {requiredPosition === 'prefix' && <RequiredIndicator show={required} />}
      {title}
      {requiredPosition === 'suffix' && (
        <RequiredIndicator show={required} position="suffix" />
      )}
      {!required && optional && (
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
            !layout.stacked && 'mb-2',
            layout.stacked && (subtitle ? 'mb-1' : 'mb-3 sm:mb-4')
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
              layout.stacked ? 'mb-3 sm:mb-4' : 'mb-2'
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
