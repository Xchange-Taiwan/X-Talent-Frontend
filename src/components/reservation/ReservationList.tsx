'use client';

import { CalendarX2 } from 'lucide-react';
import Link from 'next/link';
import * as React from 'react';

import AcceptReservationDialog from '@/components/reservation/AcceptReservationDialog';
import CancelReservationDialog from '@/components/reservation/CancelReservationDialog';
import { HistoryStatusBadge } from '@/components/reservation/HistoryStatusBadge';
import MeetingFeedbackDialog from '@/components/reservation/MeetingFeedbackDialog';
import RejectReservationDialog from '@/components/reservation/RejectReservationDialog';
import ReservationConversationDialog from '@/components/reservation/ReservationConversationDialog';
import {
  ReservationFeedbackBlock,
  ReservationFeedbackBottomToggle,
  ReservationFeedbackHeaderToggle,
} from '@/components/reservation/ReservationFeedbackBlock';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent } from '@/components/ui/card';
import { useProfileLinkClick } from '@/hooks/reservation/useProfileLinkClick';
import { useReservationActions } from '@/hooks/user/reservation/useReservationActions';
import { trackEvent } from '@/lib/analytics';
import { isFeedbackEnabled } from '@/lib/featureFlags';
import {
  canOpenHistoryConversation,
  resolveFeedbackInitialStep,
} from '@/lib/reservation/reservationLifecyclePolicy';
import {
  isReservationViewerProjected,
  resolveReservationViewer,
} from '@/lib/reservation/reservationProjection';
import { resolveHistoryFeedbackState } from '@/lib/reservation/resolveHistoryFeedbackState';
import type { Reservation } from '@/types/reservation';

import {
  ReservationCard,
  type ReservationCardVariant,
} from './ReservationCard';
import { reservationClickAttributes } from './reservationClickAnalytics';

type Variant = 'upcoming' | 'pending-mentee' | 'pending-mentor' | 'history';
type SourceRole = 'mentor' | 'mentee';

const cardVariantOf = (variant: Variant): ReservationCardVariant =>
  variant === 'upcoming'
    ? 'upcoming'
    : variant === 'history'
      ? 'history'
      : 'pending';

function resolveEmptyStateContent(
  sourceRole: SourceRole,
  variant: Variant,
  myUserId: string | undefined
): {
  description: string;
  ctaLabel?: string;
  ctaHref?: string;
} {
  if (sourceRole === 'mentee') {
    const description =
      variant === 'upcoming'
        ? '目前還沒有即將到來的預約，立即前往導師池尋找適合的導師吧！'
        : variant === 'pending-mentee'
          ? '目前還沒有等待回覆的預約，前往導師池探索並向導師提出預約申請吧！'
          : '目前還沒有歷史預約紀錄，前往導師池展開你的第一場職涯交流吧！';
    return {
      description,
      ctaLabel: '前往尋找導師',
      ctaHref: '/mentor-pool',
    };
  }

  const description =
    variant === 'upcoming'
      ? '目前還沒有即將到來的預約，前往個人頁面確認或新增可預約時段，讓學員更容易找到你！'
      : variant === 'pending-mentor'
        ? '目前還沒有待您回覆的預約申請，前往個人頁面管理可預約時段以提升預約率！'
        : '目前還沒有歷史預約紀錄，前往個人頁面設定可預約時段，開始你的導師交流之旅吧！';
  return {
    description,
    ctaLabel: myUserId ? '管理可預約時段' : undefined,
    ctaHref: myUserId ? `/profile/${myUserId}` : undefined,
  };
}

/**
 * Individual Reservation List Item holding its own independent loading, action, and collapsible feedback state.
 */
function ReservationItem({
  reservation,
  variant,
  sourceRole,
  myUserId,
  feedbackEnabled = isFeedbackEnabled(),
  isHighlighted = false,
  shouldAutoExpandFeedback = false,
  deepLinkTriggerSeq = 0,
}: {
  reservation: Reservation;
  variant: Variant;
  sourceRole: SourceRole;
  myUserId: string | undefined;
  feedbackEnabled?: boolean;
  isHighlighted?: boolean;
  shouldAutoExpandFeedback?: boolean;
  deepLinkTriggerSeq?: number;
}) {
  const [isFeedbackExpanded, setIsFeedbackExpanded] = React.useState(
    () => shouldAutoExpandFeedback
  );
  const feedbackPanelId = React.useId();
  const cardWrapperRef = React.useRef<HTMLDivElement>(null);

  React.useEffect(() => {
    if (shouldAutoExpandFeedback) {
      setIsFeedbackExpanded(true);
    }
  }, [shouldAutoExpandFeedback, deepLinkTriggerSeq]);

  React.useEffect(() => {
    if (isHighlighted && cardWrapperRef.current) {
      cardWrapperRef.current.scrollIntoView?.({
        behavior: 'smooth',
        block: 'center',
      });
    }
  }, [isHighlighted, deepLinkTriggerSeq]);

  const { accept, rejectOrCancel, submitFeedback, updateFeedback, isMutating } =
    useReservationActions({
      myUserId,
      variant,
      myRole: sourceRole,
    });

  const viewer = isReservationViewerProjected(reservation, myUserId)
    ? {
        profileHref: myUserId ? reservation.profileHref : undefined,
        cancelledByLabel: reservation.cancelledBy
          ? reservation.cancelledByLabel
          : undefined,
      }
    : resolveReservationViewer({
        reservation,
        myUserId,
      });

  const historyState =
    variant === 'history'
      ? resolveHistoryFeedbackState({
          reservation,
          sourceRole,
          cancelledByLabel: viewer.cancelledByLabel,
          includeFeedback: feedbackEnabled,
        })
      : null;

  const handleProfileLinkInvalidation = useProfileLinkClick({
    disabled: isMutating,
  });

  const handleProfileClick = (e: React.MouseEvent): void => {
    if (!isMutating) {
      trackEvent({
        name: 'reservation_profile_viewed',
        feature: 'reservation',
        metadata: { source_role: sourceRole },
      });
    }
    handleProfileLinkInvalidation(e);
  };

  const renderHistoryHeaderAction = (): React.ReactNode => {
    if (!historyState) return null;

    if (historyState.headerAction.kind === 'answer-button') {
      return (
        <MeetingFeedbackDialog
          viewerRole={sourceRole}
          initialStep={resolveFeedbackInitialStep({
            reservation,
            role: sourceRole,
          })}
          reservation={reservation}
          disabled={isMutating}
          onSubmitFeedback={(payload) => submitFeedback(reservation, payload)}
        />
      );
    }

    if (historyState.headerAction.kind === 'feedback-toggle') {
      // #1012: status badge stays top-right; the toggle moves to the card bottom.
      return (
        <HistoryStatusBadge>
          {historyState.headerAction.badgeLabel}
        </HistoryStatusBadge>
      );
    }

    if (historyState.headerAction.kind === 'unpublicized-toggle') {
      return (
        <ReservationFeedbackHeaderToggle
          action={historyState.headerAction}
          isExpanded={isFeedbackExpanded}
          panelId={feedbackPanelId}
          onToggle={() => setIsFeedbackExpanded((prev) => !prev)}
        />
      );
    }

    return (
      <HistoryStatusBadge tone={reservation.cancelledBy ? 'cancelled' : 'done'}>
        {historyState.headerAction.label}
      </HistoryStatusBadge>
    );
  };

  const renderHistoryFeedbackToggle = (): React.ReactNode => {
    if (historyState?.headerAction.kind !== 'feedback-toggle') return null;
    return (
      <ReservationFeedbackBottomToggle
        action={historyState.headerAction}
        isExpanded={isFeedbackExpanded}
        panelId={feedbackPanelId}
        onToggle={() => setIsFeedbackExpanded((prev) => !prev)}
      />
    );
  };

  const isCollapsibleFeedbackHeader =
    historyState?.headerAction.kind === 'feedback-toggle' ||
    historyState?.headerAction.kind === 'unpublicized-toggle';
  const shouldRenderFeedbackBlock = Boolean(
    historyState?.feedbackBlock &&
    (!isCollapsibleFeedbackHeader || isFeedbackExpanded)
  );

  return (
    <div
      ref={cardWrapperRef}
      id={`reservation-card-${reservation.id}`}
      data-reservation-id={reservation.id}
      data-highlighted={isHighlighted ? 'true' : undefined}
      className={
        isHighlighted
          ? 'ring-brand-500/60 rounded-xl ring-2 transition-shadow'
          : undefined
      }
    >
      <ReservationCard
        item={reservation}
        myUserId={myUserId}
        variant={cardVariantOf(variant)}
        profileHref={viewer.profileHref}
        onProfileClick={handleProfileClick}
        disabled={isMutating}
        sourceRole={sourceRole}
        headerAction={renderHistoryHeaderAction()}
        feedbackToggle={renderHistoryFeedbackToggle()}
        feedbackContent={
          historyState?.feedbackBlock && shouldRenderFeedbackBlock ? (
            <ReservationFeedbackBlock
              id={feedbackPanelId}
              model={historyState.feedbackBlock}
              editAction={
                historyState.feedbackBlock.kind !== 'mentor-record' &&
                historyState.feedbackBlock.canEdit ? (
                  <MeetingFeedbackDialog
                    mode="edit"
                    reservation={reservation}
                    disabled={isMutating}
                    onUpdateFeedback={(payload) =>
                      updateFeedback(reservation, payload)
                    }
                  />
                ) : null
              }
            />
          ) : null
        }
        actions={
          variant === 'history' ? (
            historyState?.bottomStatusLabel ? (
              <Badge variant="secondary" role="status">
                {historyState.bottomStatusLabel}
              </Badge>
            ) : null
          ) : variant === 'pending-mentor' ? (
            <div className="flex justify-end gap-2">
              <RejectReservationDialog
                reservation={reservation}
                disabled={isMutating}
                className="text-xs sm:text-sm"
                onReject={async ({ reason }) =>
                  rejectOrCancel(reservation, reason, 'reject')
                }
              />
              <AcceptReservationDialog
                reservation={reservation}
                myUserId={myUserId}
                disabled={isMutating}
                className="text-xs sm:text-sm"
                onAccept={async ({ message }) => accept(reservation, message)}
              />
            </div>
          ) : (
            <CancelReservationDialog
              reservation={reservation}
              sourceRole={sourceRole}
              disabled={isMutating}
              className="w-full text-xs sm:w-auto sm:text-sm"
              onConfirmCancel={async ({ reason }) =>
                rejectOrCancel(reservation, reason, 'cancel')
              }
            />
          )
        }
        footer={
          variant === 'history' && canOpenHistoryConversation(reservation) ? (
            <ReservationConversationDialog
              reservation={reservation}
              sourceRole={sourceRole}
            />
          ) : null
        }
      />
    </div>
  );
}

export function ReservationList({
  items,
  variant,
  sourceRole,
  myUserId,
  hasMore = false,
  onLoadMore,
  isLoadingMore = false,
  loadMoreError = false,
  feedbackQueueItems = null,
  onFeedbackQueueClose,
  onSkipFeedbackQueueItem,
  deepLinkDialogReservation = null,
  onDeepLinkDialogClose,
  highlightedReservationId = null,
  autoExpandedReservationId = null,
  deepLinkTriggerSeq = 0,
  feedbackEnabled: feedbackEnabledProp,
}: {
  items: Reservation[];
  variant: Variant;
  sourceRole: SourceRole;
  myUserId: string | undefined;
  hasMore?: boolean;
  onLoadMore?: () => void;
  isLoadingMore?: boolean;
  /** The last load-more page failed; show a hint and let the button retry it (#1018). */
  loadMoreError?: boolean;
  feedbackQueueItems?: Reservation[] | null;
  onFeedbackQueueClose?: () => void;
  onSkipFeedbackQueueItem?: (reservation: Reservation) => void;
  deepLinkDialogReservation?: Reservation | null;
  onDeepLinkDialogClose?: () => void;
  highlightedReservationId?: string | null;
  autoExpandedReservationId?: string | null;
  deepLinkTriggerSeq?: number;
  feedbackEnabled?: boolean;
}) {
  const { submitFeedback, isMutating } = useReservationActions({
    myUserId,
    variant: 'history',
    myRole: sourceRole,
  });
  const emptyState = resolveEmptyStateContent(sourceRole, variant, myUserId);

  const feedbackEnabled = feedbackEnabledProp ?? isFeedbackEnabled();

  const hostFeedbackDialog = !feedbackEnabled
    ? null
    : variant === 'history' && deepLinkDialogReservation
      ? {
          key: `deeplink-${sourceRole}-${deepLinkDialogReservation.id}`,
          reservation: deepLinkDialogReservation,
          queue: undefined,
          initialStep: resolveFeedbackInitialStep({
            reservation: deepLinkDialogReservation,
            role: sourceRole,
          }),
          triggerLabel: '指定會談回饋視窗',
          onSkipReservation: undefined,
          onClose: onDeepLinkDialogClose,
        }
      : variant === 'history' &&
          feedbackQueueItems &&
          feedbackQueueItems.length > 0
        ? {
            key: `queue-${sourceRole}`,
            reservation: feedbackQueueItems[0],
            queue: feedbackQueueItems,
            initialStep: undefined,
            triggerLabel: '待填會談回饋佇列',
            onSkipReservation: onSkipFeedbackQueueItem,
            onClose: onFeedbackQueueClose,
          }
        : null;

  return (
    <div className="space-y-3 sm:space-y-4">
      {hostFeedbackDialog ? (
        <MeetingFeedbackDialog
          key={hostFeedbackDialog.key}
          defaultOpen
          viewerRole={sourceRole}
          initialStep={hostFeedbackDialog.initialStep}
          reservation={hostFeedbackDialog.reservation}
          queue={hostFeedbackDialog.queue}
          disabled={isMutating}
          trigger={
            <span className="sr-only">{hostFeedbackDialog.triggerLabel}</span>
          }
          onSubmitFeedback={(payload, target) =>
            submitFeedback(target, payload)
          }
          onSkipReservation={hostFeedbackDialog.onSkipReservation}
          onClose={hostFeedbackDialog.onClose}
        />
      ) : null}

      {items.map((it) => (
        <ReservationItem
          key={it.id}
          reservation={it}
          variant={variant}
          sourceRole={sourceRole}
          myUserId={myUserId}
          feedbackEnabled={feedbackEnabled}
          isHighlighted={
            feedbackEnabled &&
            variant === 'history' &&
            highlightedReservationId === it.id
          }
          shouldAutoExpandFeedback={
            feedbackEnabled &&
            variant === 'history' &&
            autoExpandedReservationId === it.id
          }
          deepLinkTriggerSeq={
            feedbackEnabled && variant === 'history' ? deepLinkTriggerSeq : 0
          }
        />
      ))}

      {items.length === 0 && (
        <Card className="border-dashed">
          <CardContent className="flex flex-col items-center justify-center gap-2 p-8 text-center">
            <CalendarX2
              className="text-text-tertiary mb-1 size-10"
              aria-hidden="true"
            />
            <p className="text-text-primary text-base font-medium">
              目前尚無資料
            </p>
            <p className="text-text-secondary max-w-md text-sm">
              {emptyState.description}
            </p>
            {emptyState.ctaLabel && emptyState.ctaHref && (
              <Button asChild className="mt-2 rounded-full px-6">
                <Link
                  href={emptyState.ctaHref}
                  {...reservationClickAttributes(
                    sourceRole === 'mentee'
                      ? 'reservation_empty_find_mentors'
                      : 'reservation_empty_manage_slots',
                    'reservation_empty_state'
                  )}
                  // The mentor CTA links to the mentor's own /profile/<id>.
                  {...(sourceRole === 'mentor'
                    ? { 'data-analytics-omit-destination': 'true' }
                    : {})}
                >
                  {emptyState.ctaLabel}
                </Link>
              </Button>
            )}
          </CardContent>
        </Card>
      )}

      {hasMore && (
        <div className="flex flex-col items-center gap-2 pt-2">
          {loadMoreError && !isLoadingMore ? (
            <p role="alert" className="text-text-secondary text-sm">
              載入失敗，請再試一次
            </p>
          ) : null}
          <Button
            variant="outline"
            size="sm"
            onClick={onLoadMore}
            disabled={isLoadingMore}
            {...reservationClickAttributes(
              'reservation_load_more',
              'reservation_list'
            )}
          >
            {isLoadingMore ? '載入中...' : loadMoreError ? '重試' : '載入更多'}
          </Button>
        </div>
      )}
    </div>
  );
}
