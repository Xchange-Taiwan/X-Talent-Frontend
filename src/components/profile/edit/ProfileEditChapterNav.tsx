'use client';

import React, { useCallback, useEffect, useMemo, useState } from 'react';

import { FOCUS_RING_NO_OFFSET_CLASSES } from '@/lib/ui/focusRing';
import { cn } from '@/lib/utils';

export interface ProfileEditChapterItem {
  id: string;
  label: string;
}

export function getProfileEditChapters(
  isMentor: boolean
): ProfileEditChapterItem[] {
  return [
    { id: 'basic-info', label: '基本資料' },
    { id: 'about', label: '關於我' },
    isMentor
      ? { id: 'mentor-expertise', label: '服務與專長' }
      : { id: 'mentee-preferences', label: '交流偏好' },
    { id: 'work_experiences', label: '工作經驗' },
    { id: 'educations', label: '教育經歷' },
    { id: 'links', label: '個人連結' },
  ];
}

export interface ProfileEditChapterNavProps {
  isMentor: boolean;
  activeChapterId?: string;
  onSelectChapter?: (chapterId: string) => void;
  className?: string;
}

export function ProfileEditChapterNav({
  isMentor,
  activeChapterId: controlledActiveId,
  onSelectChapter,
  className,
}: ProfileEditChapterNavProps) {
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
      { rootMargin: '-120px 0px -60% 0px', threshold: 0 }
    );

    for (const chapter of chapters) {
      const el = document.getElementById(chapter.id);
      if (el) observer.observe(el);
    }

    return () => observer.disconnect();
  }, [chapters, controlledActiveId]);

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
      aria-label="編輯章節導覽"
      data-testid="profile-edit-chapter-nav"
      className={cn(
        // Mobile: horizontal strip pinned under the site header (+ banner).
        // Desktop: 152px column pinned 30px below the site header (#1007).
        'border-background-border bg-background-white sticky top-[calc(var(--header-height,70px)_+_var(--banner-height,0px))] z-10 w-full border-b py-3 lg:top-[calc(var(--header-height,70px)_+_30px_+_var(--banner-height,0px))] lg:w-[152px] lg:shrink-0 lg:border-b-0 lg:bg-transparent lg:py-0',
        className
      )}
    >
      <ul className="-mx-0.5 flex gap-1 overflow-x-auto p-0.5 lg:m-0 lg:flex-col lg:gap-1.5 lg:overflow-visible lg:p-0">
        {chapters.map((chapter) => {
          const isActive = activeId === chapter.id;
          return (
            <li key={chapter.id} className="shrink-0">
              <button
                type="button"
                aria-current={isActive ? 'location' : undefined}
                onClick={() => handleSelect(chapter.id)}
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
}
