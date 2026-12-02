import * as React from 'react';

import {
  FORM_CONTROL_FOCUS_CLASSES,
  FORM_CONTROL_SURFACE_CLASSES,
  FORM_TEXT_TRACKING_CLASSES,
  type FormTextTracking,
  resolveFormTextTracking,
} from '@/lib/ui/formControl';
import { cn } from '@/lib/utils';

/**
 * Textarea 元件屬性介面：繼承所有原生 HTML textarea 的屬性。
 */
export interface TextareaProps extends React.TextareaHTMLAttributes<HTMLTextAreaElement> {
  /**
   * 字距覆寫：預設中文內容字距 5%（0.05em）；全英文內容可傳 `normal` 保持正常字距。
   */
  tracking?: FormTextTracking;
}

/**
 * Textarea 多行輸入框元件：
 * 提供自適應寬度的多行文字輸入區域，內建流暢的 Focus 外框動畫、Disabled 禁用狀態樣式，並支援與 React Hook Form 雙向綁定。
 *
 * 外觀與 Input 共用表單欄位規格（Bonny 12/02 Q10，#1010）：16px 圓角、#76808F 框線、
 * #474D57 字色、單圈 2px 深青綠焦點框、驗證失敗紅框；高度仍由 `rows` 或呼叫端 class 決定。
 */
const Textarea = React.forwardRef<HTMLTextAreaElement, TextareaProps>(
  ({ className, tracking, ...props }, ref) => {
    const resolvedTracking = resolveFormTextTracking({
      tracking,
      inputMode: props.inputMode,
      autoComplete: props.autoComplete,
    });
    return (
      <textarea
        className={cn(
          'ring-offset-background-white block w-full bg-transparent px-3 py-2',
          FORM_CONTROL_SURFACE_CLASSES,
          FORM_CONTROL_FOCUS_CLASSES,
          FORM_TEXT_TRACKING_CLASSES[resolvedTracking],
          className
        )}
        ref={ref}
        {...props}
      />
    );
  }
);

Textarea.displayName = 'Textarea';

export { Textarea };
