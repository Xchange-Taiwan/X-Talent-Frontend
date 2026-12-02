'use client';

import * as SelectPrimitive from '@radix-ui/react-select';
import { Check, ChevronDown, ChevronUp } from 'lucide-react';
import * as React from 'react';

import {
  FORM_CONTROL_FOCUS_CLASSES,
  FORM_CONTROL_HEIGHT_CLASSES,
  FORM_CONTROL_SURFACE_CLASSES,
  FORM_TEXT_TRACKING_CLASSES,
} from '@/lib/ui/formControl';
import { cn } from '@/lib/utils';

/**
 * Select 單選下拉選單根容器：負責控制下拉選單的開啟與關閉狀態、管理選中的值。
 */
const Select = SelectPrimitive.Root;

/**
 * SelectGroup 下拉選單分組：將相關的選項（SelectItem）封裝在一起，便於在視覺和語意上進行分組。
 */
const SelectGroup = SelectPrimitive.Group;

/**
 * SelectValue 下拉選單顯示值：渲染當前已被選中選項的文字內容，若尚未選中則會顯示設定的 Placeholder 佔位文字。
 */
const SelectValue = SelectPrimitive.Value;

/**
 * SelectTrigger 下拉選單觸發按鈕：使用者點擊時會展開下拉選單內容。通常內含 SelectValue。
 *
 * 與 Input 共用表單欄位規格（Bonny 12/02 Q10，#1010）：16px 圓角、#76808F 框線、#474D57 字色、
 * 手機 48px / 16px 字、桌機 44px / 14px 字、單圈 2px 深青綠焦點框、驗證失敗紅框（hover 仍紅）。
 * 選項文字是中文介面文字，字距 5%。
 * 尚未選擇時（Radix 在 trigger 加上 `data-placeholder`）placeholder 一律 text-tertiary 灰，
 * 不會被看成已選的值（#1010）。
 */
const SelectTrigger = React.forwardRef<
  React.ElementRef<typeof SelectPrimitive.Trigger>,
  React.ComponentPropsWithoutRef<typeof SelectPrimitive.Trigger>
>(({ className, children, ...props }, ref) => (
  <SelectPrimitive.Trigger
    ref={ref}
    className={cn(
      'bg-background-white ring-offset-background-white flex w-full items-center justify-between px-3 py-2 [&>span]:line-clamp-1',
      FORM_CONTROL_SURFACE_CLASSES,
      FORM_CONTROL_HEIGHT_CLASSES,
      FORM_CONTROL_FOCUS_CLASSES,
      FORM_TEXT_TRACKING_CLASSES.wide,
      'data-[placeholder]:text-text-tertiary',
      className
    )}
    {...props}
  >
    {children}
    <SelectPrimitive.Icon asChild>
      <ChevronDown className="size-4 opacity-50" />
    </SelectPrimitive.Icon>
  </SelectPrimitive.Trigger>
));
SelectTrigger.displayName = SelectPrimitive.Trigger.displayName;

/**
 * SelectScrollUpButton 向上滾動按鈕：當選單內容溢出時，提供觸控或點擊以向上滾動選單的功能。
 */
const SelectScrollUpButton = React.forwardRef<
  React.ElementRef<typeof SelectPrimitive.ScrollUpButton>,
  React.ComponentPropsWithoutRef<typeof SelectPrimitive.ScrollUpButton>
>(({ className, ...props }, ref) => (
  <SelectPrimitive.ScrollUpButton
    ref={ref}
    className={cn(
      'flex cursor-default items-center justify-center py-1',
      className
    )}
    {...props}
  >
    <ChevronUp className="size-4" />
  </SelectPrimitive.ScrollUpButton>
));
SelectScrollUpButton.displayName = SelectPrimitive.ScrollUpButton.displayName;

/**
 * SelectScrollDownButton 向下滾動按鈕：當選單內容溢出時，提供觸控或點擊以向下滾動選單的功能。
 */
const SelectScrollDownButton = React.forwardRef<
  React.ElementRef<typeof SelectPrimitive.ScrollDownButton>,
  React.ComponentPropsWithoutRef<typeof SelectPrimitive.ScrollDownButton>
>(({ className, ...props }, ref) => (
  <SelectPrimitive.ScrollDownButton
    ref={ref}
    className={cn(
      'flex cursor-default items-center justify-center py-1',
      className
    )}
    {...props}
  >
    <ChevronDown className="size-4" />
  </SelectPrimitive.ScrollDownButton>
));
SelectScrollDownButton.displayName =
  SelectPrimitive.ScrollDownButton.displayName;

/**
 * SelectContent 下拉選單彈出框內容容器：包含所有可選項目（SelectItem），並支援動畫、彈出位置定位等設定。
 */
const SelectContent = React.forwardRef<
  React.ElementRef<typeof SelectPrimitive.Content>,
  React.ComponentPropsWithoutRef<typeof SelectPrimitive.Content>
>(({ className, children, position = 'popper', ...props }, ref) => (
  <SelectPrimitive.Portal>
    <SelectPrimitive.Content
      ref={ref}
      className={cn(
        'bg-background-white text-text-primary data-[side=bottom]:slide-in-from-top-2 data-[side=left]:slide-in-from-right-2 data-[side=right]:slide-in-from-left-2 data-[side=top]:slide-in-from-bottom-2 data-[state=closed]:animate-out data-[state=closed]:fade-out-0 data-[state=closed]:zoom-out-95 data-[state=open]:animate-in data-[state=open]:fade-in-0 data-[state=open]:zoom-in-95 relative z-50 min-w-32 overflow-hidden rounded-md border shadow-md',
        position === 'popper'
          ? 'max-h-[var(--radix-select-content-available-height)] data-[side=bottom]:translate-y-1 data-[side=left]:-translate-x-1 data-[side=right]:translate-x-1 data-[side=top]:-translate-y-1'
          : 'max-h-96',
        className
      )}
      position={position}
      collisionPadding={8}
      {...props}
    >
      <SelectScrollUpButton />
      <SelectPrimitive.Viewport
        className={cn(
          'p-1',
          position === 'popper' &&
            'h-[var(--radix-select-trigger-height)] w-full min-w-[var(--radix-select-trigger-width)]'
        )}
      >
        {children}
      </SelectPrimitive.Viewport>
      <SelectScrollDownButton />
    </SelectPrimitive.Content>
  </SelectPrimitive.Portal>
));
SelectContent.displayName = SelectPrimitive.Content.displayName;

/**
 * SelectLabel 下拉選單標題：在選單分組（SelectGroup）中顯示唯讀的群組描述或類別文字。
 */
const SelectLabel = React.forwardRef<
  React.ElementRef<typeof SelectPrimitive.Label>,
  React.ComponentPropsWithoutRef<typeof SelectPrimitive.Label>
>(({ className, ...props }, ref) => (
  <SelectPrimitive.Label
    ref={ref}
    className={cn('py-1.5 pr-2 pl-8 text-sm font-semibold', className)}
    {...props}
  />
));
SelectLabel.displayName = SelectPrimitive.Label.displayName;

/**
 * SelectItem 下拉選單選項：下拉選單中的具體可選項。當前被選中時會顯示勾選符號，且支援鍵盤導覽和滑鼠懸停效果。
 */
const SelectItem = React.forwardRef<
  React.ElementRef<typeof SelectPrimitive.Item>,
  React.ComponentPropsWithoutRef<typeof SelectPrimitive.Item>
>(({ className, children, ...props }, ref) => (
  <SelectPrimitive.Item
    ref={ref}
    className={cn(
      'focus:bg-background-bottom focus:text-text-primary relative flex w-full cursor-default items-center rounded-sm py-1.5 pr-2 pl-8 text-sm outline-none select-none data-[disabled]:pointer-events-none data-[disabled]:opacity-50',
      className
    )}
    {...props}
  >
    <span className="absolute left-2 flex size-3.5 items-center justify-center">
      <SelectPrimitive.ItemIndicator>
        <Check className="size-4" />
      </SelectPrimitive.ItemIndicator>
    </span>

    <SelectPrimitive.ItemText>{children}</SelectPrimitive.ItemText>
  </SelectPrimitive.Item>
));
SelectItem.displayName = SelectPrimitive.Item.displayName;

/**
 * SelectSeparator 分隔線：在下拉選單選項之間繪製一條細水平線，通常用於邏輯分組的視覺區隔。
 */
const SelectSeparator = React.forwardRef<
  React.ElementRef<typeof SelectPrimitive.Separator>,
  React.ComponentPropsWithoutRef<typeof SelectPrimitive.Separator>
>(({ className, ...props }, ref) => (
  <SelectPrimitive.Separator
    ref={ref}
    className={cn('bg-background-bottom -mx-1 my-1 h-px', className)}
    {...props}
  />
));
SelectSeparator.displayName = SelectPrimitive.Separator.displayName;

export {
  Select,
  SelectContent,
  SelectGroup,
  SelectItem,
  SelectLabel,
  SelectScrollDownButton,
  SelectScrollUpButton,
  SelectSeparator,
  SelectTrigger,
  SelectValue,
};
