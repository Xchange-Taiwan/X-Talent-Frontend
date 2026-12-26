'use client';

import { ChevronDown, ChevronUp, MessageCircle, Star } from 'lucide-react';
import { useEffect, useId, useMemo, useRef, useState } from 'react';

import { Button } from '@/components/ui/button';
import { Skeleton } from '@/components/ui/skeleton';
import { sortFeedbackItems } from '@/lib/feedback/mentorFeedbackReadModel';
import {
  formatFeedbackDate,
  formatRatingScoreValue,
  getAuthorInitial,
  toNonNegativeInt,
} from '@/lib/mentor/mentorStats';
import { FOCUS_RING_NO_OFFSET_CLASSES } from '@/lib/ui/focusRing';
import { cn } from '@/lib/utils';
import {
  DEFAULT_FEEDBACK_PAGE_SIZE,
  type MentorFeedbackItem,
} from '@/types/feedback';

export interface MentorFeedbackSectionProps {
  items: MentorFeedbackItem[];
  totalRatingCount: number;
  ratingAverage?: number | null;
  page?: number;
  pageSize?: number;
  isLoading?: boolean;
  error?: string | null;
  onPageChange?: (page: number) => void;
  onRetry?: () => void;
}

const FALLBACK_CHARS_PER_LINE = 36;
const MAX_COLLAPSED_LINES = 3;

function estimateExceedsThreeLines(content: string): boolean {
  const lines = content.split(/\r?\n/);
  let visualLines = 0;
  for (const line of lines) {
    const charCount = Array.from(line.trimEnd()).length;
    visualLines += Math.max(1, Math.ceil(charCount / FALLBACK_CHARS_PER_LINE));
    if (visualLines > MAX_COLLAPSED_LINES) {
      return true;
    }
  }
  return false;
}

interface MentorFeedbackReviewContentProps {
  content: string;
  isExpanded: boolean;
  onToggleExpand: () => void;
}

function MentorFeedbackReviewContent({
  content,
  isExpanded,
  onToggleExpand,
}: MentorFeedbackReviewContentProps) {
  const paragraphId = useId();
  const paragraphRef = useRef<HTMLParagraphElement | null>(null);
  const [isOverflowing, setIsOverflowing] = useState<boolean>(() =>
    estimateExceedsThreeLines(content)
  );

  useEffect(() => {
    const el = paragraphRef.current;
    if (!el) return;

    const measureOverflow = () => {
      const { clientHeight, scrollHeight } = el;
      if (clientHeight <= 0 && scrollHeight <= 0) {
        setIsOverflowing(estimateExceedsThreeLines(content));
        return;
      }

      if (!isExpanded) {
        setIsOverflowing(scrollHeight - clientHeight > 1);
        return;
      }

      const computedLineHeight = Number.parseFloat(
        window.getComputedStyle(el).lineHeight
      );
      if (Number.isFinite(computedLineHeight) && computedLineHeight > 0) {
        setIsOverflowing(
          scrollHeight > Math.ceil(computedLineHeight * MAX_COLLAPSED_LINES) + 2
        );
      }
    };

    measureOverflow();

    if (typeof ResizeObserver === 'undefined') {
      return;
    }

    const observer = new ResizeObserver(() => {
      measureOverflow();
    });
    observer.observe(el);

    return () => {
      observer.disconnect();
    };
  }, [content, isExpanded]);

  return (
    <div>
      <p
        id={paragraphId}
        ref={paragraphRef}
        data-expanded={isExpanded ? 'true' : 'false'}
        className={cn(
          'text-text-secondary text-sm leading-6 break-words whitespace-pre-line',
          !isExpanded && 'line-clamp-3'
        )}
      >
        {content}
      </p>
      {isOverflowing && (
        <button
          type="button"
          aria-expanded={isExpanded}
          aria-controls={paragraphId}
          onClick={onToggleExpand}
          data-analytics-click="profile_feedback_expand_toggle"
          data-analytics-location="profile_feedback"
          data-analytics-feature="profile"
          data-analytics-param-action={isExpanded ? 'collapse' : 'expand'}
          className={cn(
            'text-brand-700 text-13 -mx-1.5 mt-1 inline-flex min-h-9 items-center gap-1.5 rounded-md px-1.5 py-1 leading-5 font-medium hover:underline',
            FOCUS_RING_NO_OFFSET_CLASSES
          )}
        >
          <span>{isExpanded ? '收合' : '查看更多'}</span>
          {isExpanded ? (
            <ChevronUp className="size-3.5 shrink-0" aria-hidden="true" />
          ) : (
            <ChevronDown className="size-3.5 shrink-0" aria-hidden="true" />
          )}
        </button>
      )}
    </div>
  );
}

function buildPageNumbers(
  currentPage: number,
  totalPages: number
): Array<number | 'ellipsis-start' | 'ellipsis-end'> {
  if (totalPages <= 7) {
    return Array.from({ length: totalPages }, (_, idx) => idx + 1);
  }

  const pages: Array<number | 'ellipsis-start' | 'ellipsis-end'> = [1];
  const start = Math.max(2, currentPage - 1);
  const end = Math.min(totalPages - 1, currentPage + 1);

  if (start > 2) {
    pages.push('ellipsis-start');
  }

  for (let p = start; p <= end; p += 1) {
    pages.push(p);
  }

  if (end < totalPages - 1) {
    pages.push('ellipsis-end');
  }

  pages.push(totalPages);
  return pages;
}

export function MentorFeedbackSkeleton() {
  return (
    <div
      data-testid="mentor-feedback-skeleton"
      className="animate-delayed-fade-in flex flex-col"
    >
      <div className="border-background-border border-b pb-7">
        <Skeleton className="h-10 w-24" />
      </div>

      <div className="divide-background-border divide-y">
        {Array.from({ length: 3 }).map((_, idx) => (
          <div key={idx} className="flex flex-col gap-3 py-6">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2.5">
                <Skeleton className="size-8 rounded-full" />
                <Skeleton className="h-4 w-16" />
              </div>
              <Skeleton className="h-4 w-28" />
            </div>
            <Skeleton className="h-4 w-full" />
            <Skeleton className="h-4 w-2/3" />
          </div>
        ))}
      </div>
    </div>
  );
}

export function MentorFeedbackSection({
  items,
  totalRatingCount,
  ratingAverage = null,
  page,
  pageSize = DEFAULT_FEEDBACK_PAGE_SIZE,
  isLoading = false,
  error = null,
  onPageChange,
  onRetry,
}: MentorFeedbackSectionProps) {
  const [internalPage, setInternalPage] = useState(1);

  const resolvedPage = page ?? internalPage;
  const [expansionState, setExpansionState] = useState<{
    page: number;
    ids: Record<string, boolean>;
  }>({ page: resolvedPage, ids: {} });
  if (expansionState.page !== resolvedPage) {
    setExpansionState({ page: resolvedPage, ids: {} });
  }
  const expandedIds =
    expansionState.page === resolvedPage ? expansionState.ids : {};

  const handleToggleExpand = (itemId: string) => {
    setExpansionState((prev) => {
      const baseIds = prev.page === resolvedPage ? prev.ids : {};
      return {
        page: resolvedPage,
        ids: {
          ...baseIds,
          [itemId]: !baseIds[itemId],
        },
      };
    });
  };
  const safePageSize = Math.max(1, Math.floor(pageSize));
  const safeTotalCount = Math.max(
    toNonNegativeInt(totalRatingCount),
    items.length
  );
  const totalPages = Math.ceil(safeTotalCount / safePageSize);
  const formattedAverage = formatRatingScoreValue(ratingAverage);

  const displayedItems = useMemo(() => {
    if (onPageChange) {
      return items;
    }
    const sorted = sortFeedbackItems(items);
    if (sorted.length > safePageSize) {
      const start = (resolvedPage - 1) * safePageSize;
      return sorted.slice(start, start + safePageSize);
    }
    return sorted;
  }, [items, onPageChange, resolvedPage, safePageSize]);

  const handlePageChange = (nextPage: number) => {
    if (isLoading) return;
    const clamped = Math.min(Math.max(1, nextPage), Math.max(1, totalPages));
    if (clamped === resolvedPage) return;
    if (onPageChange) {
      onPageChange(clamped);
    } else {
      setInternalPage(clamped);
    }
  };

  if (isLoading && displayedItems.length === 0) {
    return <MentorFeedbackSkeleton />;
  }

  if (error) {
    return (
      <div className="flex flex-col items-center justify-center gap-3 py-16 text-center">
        <p className="text-text-secondary text-sm font-medium">{error}</p>
        {onRetry && (
          <Button
            variant="outline"
            size="sm"
            onClick={onRetry}
            data-analytics-click="profile_feedback_retry"
            data-analytics-location="profile_feedback_error"
            data-analytics-feature="profile"
          >
            重新載入
          </Button>
        )}
      </div>
    );
  }

  if (safeTotalCount === 0 && displayedItems.length === 0) {
    return (
      <div
        data-testid="mentor-feedback-empty"
        className="flex flex-col items-center justify-center gap-3 px-4 py-12 text-center"
      >
        <MessageCircle
          className="text-text-tertiary size-7 stroke-[1.75]"
          aria-hidden="true"
        />
        <p className="text-text-secondary text-base leading-6 font-bold">
          目前還沒有評價
        </p>
        <p className="text-text-tertiary text-13 leading-[22px]">
          完成會談後，學員的評價會顯示在這裡。
        </p>
      </div>
    );
  }

  const pageTokens = buildPageNumbers(resolvedPage, totalPages);
  const rangeStart = (resolvedPage - 1) * safePageSize + 1;
  const rangeEnd = Math.min(safeTotalCount, resolvedPage * safePageSize);

  return (
    <div data-testid="mentor-feedback-section">
      {formattedAverage && (
        <div
          data-testid="mentor-feedback-summary"
          className="border-background-border flex items-baseline gap-1 border-b pb-7"
        >
          <span className="text-text-primary text-32 leading-10 font-semibold">
            {formattedAverage}
          </span>
          <span className="text-text-tertiary text-sm leading-5 font-normal">
            / 10
          </span>
        </div>
      )}

      {displayedItems.length === 0 ? (
        <div
          data-testid="mentor-feedback-list-empty"
          className="flex flex-col items-center justify-center gap-3 py-14 text-center"
        >
          <MessageCircle
            className="text-text-tertiary size-8 stroke-[1.75]"
            aria-hidden="true"
          />
          <p className="text-text-secondary text-sm font-medium">
            目前暫無法顯示評價內容，請稍後再試。
          </p>
          {onRetry && (
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={onRetry}
              data-analytics-click="profile_feedback_retry"
              data-analytics-location="profile_feedback_empty"
              data-analytics-feature="profile"
            >
              重新載入
            </Button>
          )}
        </div>
      ) : (
        <>
          <ul
            aria-label="會談評價列表"
            aria-busy={isLoading}
            className={cn(
              'divide-background-border border-background-border divide-y border-b',
              isLoading && 'opacity-60 transition-opacity'
            )}
          >
            {displayedItems.map((item) => {
              const initial = getAuthorInitial(item.authorName);
              const dateText = formatFeedbackDate(item.createdAt);

              return (
                <li key={item.id} className="flex flex-col gap-3 py-6">
                  <div className="flex items-center justify-between gap-3">
                    <div className="flex min-w-0 items-center gap-2.5">
                      <span
                        aria-hidden="true"
                        className="bg-brand-50 text-brand-700 flex size-8 shrink-0 items-center justify-center rounded-full text-xs font-medium"
                      >
                        {initial}
                      </span>
                      <span className="text-text-primary text-13 truncate leading-5 font-medium">
                        {item.authorName}
                      </span>
                    </div>

                    <div className="flex shrink-0 items-center gap-3">
                      <span
                        aria-label={`評分 ${item.rating} / 10`}
                        className="text-brand-700 inline-flex items-center gap-1 text-xs font-medium tabular-nums"
                      >
                        <Star
                          className="text-brand-700 size-3.5 shrink-0"
                          aria-hidden="true"
                        />
                        <span>{item.rating} / 10</span>
                      </span>
                      {dateText && (
                        <time className="text-text-tertiary text-xs tabular-nums">
                          {dateText}
                        </time>
                      )}
                    </div>
                  </div>

                  {item.content && (
                    <MentorFeedbackReviewContent
                      content={item.content}
                      isExpanded={Boolean(expandedIds[item.id])}
                      onToggleExpand={() => handleToggleExpand(item.id)}
                    />
                  )}
                </li>
              );
            })}
          </ul>

          {totalPages > 1 && (
            <nav
              aria-label="評價分頁"
              className="flex flex-wrap items-center justify-center gap-2 py-6"
            >
              <span className="text-text-secondary mr-1 text-xs leading-[22px] tabular-nums">
                第 {rangeStart}–{rangeEnd} 則，共 {safeTotalCount} 則
              </span>

              {pageTokens.map((token) =>
                typeof token === 'number' ? (
                  <button
                    key={token}
                    type="button"
                    aria-label={`第 ${token} 頁`}
                    aria-current={token === resolvedPage ? 'page' : undefined}
                    disabled={isLoading}
                    onClick={() => handlePageChange(token)}
                    {...(token === resolvedPage
                      ? {}
                      : {
                          'data-analytics-click': 'profile_feedback_page_click',
                          'data-analytics-location': 'profile_feedback',
                          'data-analytics-feature': 'profile',
                          'data-analytics-param-page-number': String(token),
                        })}
                    className={cn(
                      'inline-flex size-8 items-center justify-center rounded-md border text-sm tabular-nums transition-colors disabled:pointer-events-none disabled:opacity-50',
                      FOCUS_RING_NO_OFFSET_CLASSES,
                      token === resolvedPage
                        ? 'bg-selected-surface border-selected-border text-brand-700 font-medium'
                        : 'border-background-border bg-background-white text-text-secondary hover:bg-background-hover'
                    )}
                  >
                    {token}
                  </button>
                ) : (
                  <span
                    key={token}
                    aria-hidden="true"
                    className="text-text-tertiary px-1 text-sm"
                  >
                    …
                  </span>
                )
              )}
            </nav>
          )}
        </>
      )}
    </div>
  );
}
