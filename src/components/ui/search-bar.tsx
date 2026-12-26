import { Loader2, Search } from 'lucide-react';
import React, { useState } from 'react';

import { Button } from '@/components/ui/button';
import { type ButtonClickParams, trackButtonClick } from '@/lib/analytics';
import { FOCUS_CONTAINER_RING_NO_OFFSET_CLASSES } from '@/lib/ui/focusRing';
import { cn } from '@/lib/utils';

/**
 * SearchBar 元件屬性介面
 */
interface SearchBarProps {
  /**
   * 點擊搜尋按鈕或按下 Enter 鍵時觸發的搜尋非同步回呼函式。
   * @param query 使用者輸入並去除了首尾空格的搜尋關鍵字
   */
  onSearch: (query: string) => Promise<void>;

  /**
   * 預設（如桌機版螢幕寬度）顯示的搜尋輸入框提示預設文字。
   */
  placeholder?: string;

  /**
   * 手機版（窄螢幕）下顯示的自訂搜尋輸入框提示預設文字。若未傳入，將回退至 mobilePlaceholder / placeholder。
   */
  mobilePlaceholder?: string;

  /**
   * 平板版（中等螢幕）下顯示的自訂搜尋輸入框提示預設文字。若未傳入，將回退至 tabletPlaceholder / placeholder。
   */
  tabletPlaceholder?: string;

  /**
   * 搜尋框的預設初始輸入值，預設為空字串。
   */
  defaultValue?: string;

  /**
   * 選填：送出搜尋時要送的 GA 點擊（由使用端傳入識別值）。按「搜尋」鈕或在輸入框
   * 按 Enter 各記一次。在輸入框內按住 Enter 的 keydown 自動連發、輸入法選字確認的
   * Enter 不計；搜尋按鈕則依實際 click 次數記錄。只送 buttonId、feature、location，
   * 絕不帶關鍵字。不影響搜尋本身的行為。
   */
  analyticsClick?: Pick<ButtonClickParams, 'buttonId' | 'feature' | 'location'>;
}

const DEFAULT_PLACEHOLDER = '搜尋有興趣職位、公司或是想精進的領域';

/**
 * SearchBar 搜尋欄元件：
 * 支援響應式設計（針對手機、平板、桌機寬度提供不同的 Placeholder）、防重覆提交的非同步 Loading 載入狀態，
 * 以及按下 Enter 鍵快速搜尋等功能，常置於首頁或導師列表頂部。
 */
const SearchBar: React.FC<SearchBarProps> = ({
  onSearch,
  placeholder = DEFAULT_PLACEHOLDER,
  mobilePlaceholder,
  tabletPlaceholder,
  defaultValue = '',
  analyticsClick,
}) => {
  const [query, setQuery] = useState(defaultValue);
  const [isLoading, setIsLoading] = useState(false);

  const handleSearch = async () => {
    if (isLoading) return;
    setIsLoading(true);
    try {
      await onSearch(query.trim());
    } catch (error) {
      console.error('Error during search:', error);
    } finally {
      setIsLoading(false);
    }
  };

  // X-Tracker #1039: count a search intent once. Analytics only; the search
  // itself runs exactly as before.
  const trackSubmit = () => {
    // Per-click count: no in-flight guard here (the button's own disabled
    // state already blocks clicks while a slow search runs).
    if (!analyticsClick) return;
    try {
      // Explicit projection: only these three fields reach GA at runtime,
      // even if a caller passes a wider object.
      trackButtonClick({
        buttonId: analyticsClick.buttonId,
        feature: analyticsClick.feature,
        location: analyticsClick.location,
      });
    } catch {
      // Analytics must never block the search.
    }
  };

  const handleKeyDown = (event: React.KeyboardEvent<HTMLInputElement>) => {
    // Enter that confirms an input method candidate is not a search. Chrome
    // flags it with isComposing; Safari sends it after compositionend, where
    // only the legacy keyCode 229 tells it apart (X-Tracker #1046).
    if (event.nativeEvent.isComposing || event.keyCode === 229) return;
    if (event.key === 'Enter') {
      // Key auto-repeat is not a new search intent (an IME-confirm Enter has
      // already returned above).
      if (!event.repeat) trackSubmit();
      handleSearch();
    }
  };

  const handleButtonClick = () => {
    trackSubmit();
    handleSearch();
  };

  const sharedInputProps = {
    type: 'text' as const,
    value: query,
    onChange: (e: React.ChangeEvent<HTMLInputElement>) =>
      setQuery(e.target.value),
    onKeyDown: handleKeyDown,
    'aria-label': '搜尋',
  };

  const inputClass =
    'h-5 min-w-0 flex-auto truncate rounded-sm text-base outline-none';

  return (
    <div
      className={cn(
        'border-background-border bg-background-white flex w-full max-w-[846px] items-center rounded-2xl border px-3 py-1.5 transition-shadow md:px-6 md:py-4',
        // One brand-700 ring on the bar while its input has keyboard focus,
        // no white offset band (#1010), like the shared form controls.
        FOCUS_CONTAINER_RING_NO_OFFSET_CLASSES,
        'has-[input:focus-visible]:ring-brand-700'
      )}
    >
      <Search
        className="text-text-tertiary mr-2 size-6 shrink-0"
        aria-hidden="true"
      />

      <input
        {...sharedInputProps}
        placeholder={mobilePlaceholder ?? placeholder}
        className={`${inputClass} md:hidden`}
      />
      <input
        {...sharedInputProps}
        placeholder={tabletPlaceholder ?? placeholder}
        className={`${inputClass} hidden md:inline-block xl:hidden`}
      />
      <input
        {...sharedInputProps}
        placeholder={placeholder}
        className={`${inputClass} hidden xl:inline-block`}
      />

      <Button
        onClick={handleButtonClick}
        loading={isLoading}
        aria-label="搜尋"
        // Colours and the single offset-free focus ring come from the shared
        // primary Button (#1010); the round / pill shape is the search bar's.
        className="ml-2 size-10 shrink-0 cursor-pointer rounded-full border-none p-0 leading-5 md:size-auto md:rounded-[24px] md:px-6 md:py-2.5"
      >
        {isLoading ? (
          <Loader2 className="size-4 animate-spin" aria-hidden="true" />
        ) : (
          <>
            <Search className="size-5 md:hidden" aria-hidden="true" />
            <span className="hidden md:inline">搜尋</span>
          </>
        )}
      </Button>
    </div>
  );
};

export default SearchBar;
