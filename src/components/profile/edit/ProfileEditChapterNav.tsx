'use client';

import React, {
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
} from 'react';

import { FOCUS_RING_NO_OFFSET_CLASSES } from '@/lib/ui/focusRing';
import { prefersReducedMotion } from '@/lib/ui/reducedMotion';
import { cn } from '@/lib/utils';

import { CHAPTER_NAV_STICKY_CLASSES } from './editorLayout';

export interface ProfileEditChapterItem {
  id: string;
  label: string;
}

/**
 * DOM ids of the profile editor chapters: the nav scrolls to and observes
 * these, and the editor sections render them (`ProfileEditBasicInfo`,
 * `ProfileEditChapters`). Targets must be in the DOM on mount: the nav looks
 * them up once, so a target inside a lazily loaded section is never observed.
 */
export const PROFILE_EDIT_CHAPTER_IDS = {
  basicInfo: 'basic-info',
  about: 'about',
  mentorExpertise: 'mentor-expertise',
  menteePreferences: 'mentee-preferences',
  workExperiences: 'work_experiences',
  educations: 'educations',
  links: 'links',
} as const;

export function getProfileEditChapters(
  isMentor: boolean
): ProfileEditChapterItem[] {
  return [
    { id: PROFILE_EDIT_CHAPTER_IDS.basicInfo, label: '基本資料' },
    { id: PROFILE_EDIT_CHAPTER_IDS.about, label: '關於我' },
    isMentor
      ? { id: PROFILE_EDIT_CHAPTER_IDS.mentorExpertise, label: '服務與專長' }
      : { id: PROFILE_EDIT_CHAPTER_IDS.menteePreferences, label: '交流偏好' },
    { id: PROFILE_EDIT_CHAPTER_IDS.workExperiences, label: '工作經驗' },
    { id: PROFILE_EDIT_CHAPTER_IDS.educations, label: '教育經歷' },
    { id: PROFILE_EDIT_CHAPTER_IDS.links, label: '個人連結' },
  ];
}

export interface ProfileEditChapterNavProps {
  isMentor: boolean;
  activeChapterId?: string;
  onSelectChapter?: (chapterId: string) => void;
  /**
   * The editor's top scroll margin in px (ProfileEditLayout's
   * `useEditorScrollMargins().top`): where a chapter jump lands a chapter.
   * The active-chapter area starts 8px below it. Defaults to 0.
   */
  scrollMarginTopPx?: number;
  className?: string;
}

/** The active-chapter area starts this far under the scroll padding. */
const ACTIVE_AREA_OFFSET_PX = 8;

/** Room for the 2px focus ring of an item scrolled to the strip edge. */
const STRIP_RING_GUTTER_PX = 2;

/**
 * scrollLeft that brings an item of the horizontal (390px) chapter strip
 * fully into view with room for its 2px focus ring, or null when it already
 * is. An item flush with the strip edge counts as cut off: the overflow clips
 * its ring. Rects are viewport coordinates of the item and the scrolling list.
 */
export function computeChapterStripScrollLeft({
  itemLeft,
  itemRight,
  listLeft,
  listRight,
  scrollLeft,
}: {
  itemLeft: number;
  itemRight: number;
  listLeft: number;
  listRight: number;
  scrollLeft: number;
}): number | null {
  // Rounded away from the item: the browser snaps scrollLeft to device
  // pixels, which could otherwise clip a fraction of the ring at 90% zoom.
  if (itemLeft < listLeft + STRIP_RING_GUTTER_PX) {
    return Math.max(
      0,
      Math.floor(scrollLeft - (listLeft - itemLeft) - STRIP_RING_GUTTER_PX)
    );
  }
  if (itemRight > listRight - STRIP_RING_GUTTER_PX) {
    return Math.ceil(
      scrollLeft + (itemRight - listRight) + STRIP_RING_GUTTER_PX
    );
  }
  return null;
}

/**
 * 390px: scrolls the horizontal chapter strip `list` so `item` (with its
 * focus ring) is fully visible. Scrolls the list only, never the page;
 * instantly when the user prefers reduced motion. On desktop the column does
 * not scroll, so it is a no-op there.
 */
export function scrollItemIntoStrip(
  list: HTMLElement | null,
  item: HTMLElement | null
): void {
  if (!list || !item || typeof list.scrollTo !== 'function') return;
  const listRect = list.getBoundingClientRect();
  const itemRect = item.getBoundingClientRect();
  const left = computeChapterStripScrollLeft({
    itemLeft: itemRect.left,
    itemRight: itemRect.right,
    listLeft: listRect.left,
    listRight: listRect.right,
    scrollLeft: list.scrollLeft,
  });
  if (left === null) return;
  list.scrollTo({
    left,
    behavior: prefersReducedMotion() ? 'auto' : 'smooth',
  });
}

export const ProfileEditChapterNav = React.forwardRef<
  HTMLElement,
  ProfileEditChapterNavProps
>(function ProfileEditChapterNav(
  {
    isMentor,
    activeChapterId: controlledActiveId,
    onSelectChapter,
    scrollMarginTopPx = 0,
    className,
  },
  ref
) {
  const listRef = useRef<HTMLUListElement | null>(null);
  const chapters = useMemo(() => getProfileEditChapters(isMentor), [isMentor]);
  const [internalActiveId, setInternalActiveId] = useState<string>(
    chapters[0].id
  );
  const activeId = controlledActiveId ?? internalActiveId;

  useEffect(() => {
    if (
      controlledActiveId !== undefined ||
      typeof window === 'undefined' ||
      typeof IntersectionObserver === 'undefined'
    ) {
      return;
    }

    const observer = new IntersectionObserver(
      (entries) => {
        const visible = entries
          .filter((entry) => entry.isIntersecting)
          .sort((a, b) => a.boundingClientRect.top - b.boundingClientRect.top);
        if (visible[0]?.target?.id) {
          setInternalActiveId(visible[0].target.id);
        }
      },
      {
        // A chapter jump lands its target at the editor's top scroll margin
        // (under the header, banner and 390 strip). Start the observed area
        // 8px below it, so the previous chapter, which ends 32px above,
        // no longer counts and the jumped-to chapter becomes active.
        rootMargin: `-${
          scrollMarginTopPx + ACTIVE_AREA_OFFSET_PX
        }px 0px -60% 0px`,
        threshold: 0,
      }
    );

    for (const chapter of chapters) {
      const el = document.getElementById(chapter.id);
      if (el) observer.observe(el);
    }

    return () => observer.disconnect();
  }, [chapters, controlledActiveId, scrollMarginTopPx]);

  // 390px: keep the active chapter visible in the horizontally scrolling
  // strip (see scrollItemIntoStrip).
  useEffect(() => {
    const list = listRef.current;
    scrollItemIntoStrip(
      list,
      list?.querySelector<HTMLElement>('[aria-current="location"]') ?? null
    );
  }, [activeId]);

  // Keyboard focus too: Tab onto a chapter half outside the strip left it
  // clipped, ring cut (#1007 QA). Waits a frame so the browser's own focus
  // scroll has settled before measuring.
  const handleItemFocus = useCallback(
    (event: React.FocusEvent<HTMLButtonElement>) => {
      const item = event.currentTarget;
      if (typeof window === 'undefined') return;
      window.requestAnimationFrame(() =>
        scrollItemIntoStrip(listRef.current, item)
      );
    },
    []
  );

  const handleSelect = useCallback(
    (chapterId: string) => {
      setInternalActiveId(chapterId);
      onSelectChapter?.(chapterId);
      if (typeof document !== 'undefined') {
        const target = document.getElementById(chapterId);
        target?.scrollIntoView?.({ behavior: 'smooth', block: 'start' });
      }
    },
    [onSelectChapter]
  );

  return (
    <nav
      ref={ref}
      aria-label="編輯章節導覽"
      data-testid="profile-edit-chapter-nav"
      className={cn(
        // Mobile: horizontal strip pinned under the site header (+ banner).
        // Desktop: 152px column pinned 30px below the site header (#1007).
        CHAPTER_NAV_STICKY_CLASSES,
        'border-background-border bg-background-white z-10 w-full border-b py-3 lg:w-[152px] lg:shrink-0 lg:border-b-0 lg:bg-transparent lg:py-0',
        className
      )}
    >
      <ul
        ref={listRef}
        className="-mx-0.5 flex gap-1 overflow-x-auto p-0.5 lg:m-0 lg:flex-col lg:gap-1.5 lg:overflow-visible lg:p-0"
      >
        {chapters.map((chapter) => {
          const isActive = activeId === chapter.id;
          return (
            <li key={chapter.id} className="shrink-0">
              <button
                type="button"
                aria-current={isActive ? 'location' : undefined}
                onClick={() => handleSelect(chapter.id)}
                data-analytics-click="profile_edit_chapter_nav"
                data-analytics-location="profile_edit_chapter_nav"
                data-analytics-feature="profile"
                data-analytics-param-chapter={chapter.id}
                onFocus={handleItemFocus}
                className={cn(
                  FOCUS_RING_NO_OFFSET_CLASSES,
                  'text-13 flex min-h-12 w-full cursor-pointer items-center rounded-lg px-3 py-2.5 text-left whitespace-nowrap transition-colors lg:min-h-11 lg:px-3.5 lg:text-sm',
                  isActive
                    ? 'border-brand-500 bg-brand-50 text-brand-700 border-l-[3px] pl-3 font-semibold lg:pl-3'
                    : 'text-text-secondary hover:bg-background-hover hover:text-text-primary font-normal'
                )}
              >
                {chapter.label}
              </button>
            </li>
          );
        })}
      </ul>
    </nav>
  );
});
