'use client';

import { CalendarDays, Check } from 'lucide-react';
import { useCallback, useEffect, useRef, useState } from 'react';

import {
  MenteeWelcomeFlipCard,
  MentorWelcomeFlipCard,
} from '@/components/profile/welcome-card';
import { Button } from '@/components/ui/button';
import { UserType } from '@/hooks/user/user-data/useUserData';
import { cn } from '@/lib/utils';

interface Props {
  userData: UserType;
  isMentor?: boolean;
  onGoToMentorPool: () => void | Promise<void>;
  onBackToProfile: () => void | Promise<void>;
  onSetupSchedule?: () => void | Promise<void>;
  onEditProfile?: () => void;
}

/**
 * A busy primary CTA recovers on its own if navigation never happens (the
 * handler did nothing, or the route change was blocked): after this long.
 */
export const PENDING_CTA_TIMEOUT_MS = 8000;

/** Page frame shared by both completion pages (D-2, #1004). */
const PAGE_CLASSES =
  'mx-auto w-full max-w-[800px] px-6 pt-8 pb-20 max-[700px]:px-5 max-[700px]:pt-7';

/**
 * Check + title row: side by side on wide screens, stacked and centred
 * (check above title, 12px apart) at 700px and below.
 */
function CompletionHeading({
  title,
  isMentor = false,
  className,
}: {
  title: string;
  /** v76: the mentor check is purple like the mentor card. */
  isMentor?: boolean;
  className?: string;
}) {
  return (
    <div
      data-testid="completion-heading"
      className={cn(
        'grid grid-cols-[32px_auto] items-center justify-center gap-x-3 text-center max-[700px]:grid-cols-1 max-[700px]:justify-items-center max-[700px]:gap-3',
        className
      )}
    >
      <span
        aria-hidden="true"
        data-testid="completion-check"
        className={cn(
          'grid size-8 shrink-0 place-items-center rounded-full',
          isMentor
            ? 'bg-welcome-card-mentor-tint text-welcome-card-mentor-ink'
            : 'bg-completion-check-bg text-completion-check-icon'
        )}
      >
        <Check className="size-[18px]" strokeWidth={2} />
      </span>
      <h1 className="text-text-primary text-28 leading-9 font-bold max-[700px]:text-2xl max-[700px]:leading-8">
        {title}
      </h1>
    </div>
  );
}

export default function ProfileCardUI({
  userData,
  isMentor,
  onGoToMentorPool,
  onBackToProfile,
  onSetupSchedule,
  onEditProfile,
}: Props) {
  const resolvedIsMentor = isMentor ?? userData.is_mentor;
  // Primary CTA that is navigating away: shown busy so it cannot fire twice.
  // It is always released: right away if the handler throws or its promise
  // settles, otherwise by a timeout fallback when nothing navigates away.
  const [pendingCta, setPendingCta] = useState<'schedule' | 'mentors' | null>(
    null
  );
  const pendingTimer = useRef<ReturnType<typeof setTimeout>>();

  useEffect(() => () => clearTimeout(pendingTimer.current), []);

  const runCta = useCallback(
    (cta: 'schedule' | 'mentors', handler: () => void | Promise<void>) => {
      const release = () => {
        clearTimeout(pendingTimer.current);
        setPendingCta(null);
      };
      setPendingCta(cta);
      clearTimeout(pendingTimer.current);
      pendingTimer.current = setTimeout(release, PENDING_CTA_TIMEOUT_MS);
      try {
        const result = handler();
        if (result && typeof result.then === 'function') {
          void result.then(release, release);
        }
      } catch (error) {
        release();
        throw error;
      }
    },
    []
  );
  if (resolvedIsMentor) {
    return (
      <div data-testid="completion-page" className={PAGE_CLASSES}>
        <CompletionHeading
          title="Mentor 資料已建立完成"
          isMentor
          className="mb-7 max-[700px]:mb-6"
        />

        {/* Card wrapper adds 8px around the card; 32px (24px mobile) below. */}
        <div className="pb-8 max-[700px]:pb-6">
          <MentorWelcomeFlipCard
            userData={userData}
            onEditProfile={onEditProfile}
          />
        </div>

        <div className="border-background-border mx-auto max-w-[560px] border-t pt-4 max-[700px]:pt-3">
          <section
            aria-label="開放可預約時段"
            className="border-background-border bg-brand-50/55 grid grid-cols-[32px_minmax(0,1fr)_auto] items-center gap-3 rounded-xl border p-4 max-sm:grid-cols-[32px_minmax(0,1fr)] max-sm:items-start"
          >
            <span
              aria-hidden="true"
              className="bg-completion-task-icon-bg text-completion-task-icon grid size-8 shrink-0 place-items-center rounded-full"
            >
              <CalendarDays className="size-5" strokeWidth={1.7} />
            </span>
            <h3 className="text-text-primary text-base leading-[22px] font-bold max-sm:self-center">
              開放可預約時段
            </h3>
            <Button
              className="min-w-[112px] max-sm:col-start-2 max-sm:justify-self-start"
              loading={pendingCta === 'schedule'}
              onClick={() =>
                runCta('schedule', onSetupSchedule ?? onBackToProfile)
              }
            >
              設定時段
            </Button>
          </section>
        </div>

        <div className="mx-auto mt-6 flex max-w-[560px] justify-center">
          <Button
            variant="ghost"
            className="text-text-tertiary hover:text-text-secondary rounded-md px-4 py-2 text-sm font-medium focus-visible:ring-offset-0 max-sm:min-h-11"
            onClick={onBackToProfile}
          >
            前往導師頁
          </Button>
        </div>
      </div>
    );
  }

  return (
    <div data-testid="completion-page" className={PAGE_CLASSES}>
      <CompletionHeading title="學員資料建立完成" />
      <p className="text-text-secondary mt-3 text-center text-sm">
        接下來，找一位導師聊聊吧。
      </p>

      <div className="py-8">
        <MenteeWelcomeFlipCard
          userData={userData}
          onEditProfile={onEditProfile}
        />
      </div>

      <div className="mx-auto flex max-w-[560px] flex-wrap justify-center gap-3">
        <Button
          loading={pendingCta === 'mentors'}
          onClick={() => runCta('mentors', onGoToMentorPool)}
        >
          開始尋找導師
        </Button>
        <Button variant="outline" onClick={onBackToProfile}>
          前往個人頁
        </Button>
      </div>
    </div>
  );
}
