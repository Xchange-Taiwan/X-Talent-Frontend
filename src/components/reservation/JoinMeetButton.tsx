'use client';

import { Button, type ButtonProps } from '@/components/ui/button';
import { cn } from '@/lib/utils';

interface JoinMeetButtonProps {
  onClick: () => void;
  isPending: boolean;
  disabled?: boolean;
  size?: ButtonProps['size'];
  className?: string;
  sourceRole?: 'mentor' | 'mentee';
  analyticsLocation?: string;
}

/**
 * Shared by ReservationCard (upcoming tab) and ConfirmedReservationDialog
 * (mentor calendar). The meet-link fetch itself (useReservationMeetLink)
 * stays owned by each caller since ConfirmedReservationDialog also needs
 * `isPending` to disable its neighboring Cancel button.
 *
 * Brand colour and the busy state (`loading` keeps the normal fill while the
 * meet link loads) come from Button's shared `default` variant (#1010) -
 * callers should only pass layout/spacing classes here.
 */
export function JoinMeetButton({
  onClick,
  isPending,
  disabled = false,
  size,
  className,
  sourceRole,
  analyticsLocation = 'reservation_card',
}: JoinMeetButtonProps) {
  return (
    <Button
      onClick={onClick}
      loading={isPending}
      disabled={disabled}
      size={size}
      aria-label="加入 Google Meet"
      data-analytics-click="reservation_join_meet"
      data-analytics-event="reservation_join_meet_click"
      data-analytics-feature="reservation"
      data-analytics-location={analyticsLocation}
      {...(sourceRole
        ? { 'data-analytics-param-source-role': sourceRole }
        : {})}
      className={cn(className)}
    >
      {isPending ? (
        '載入中...'
      ) : (
        <>
          <span className="hidden sm:inline">加入 Google Meet</span>
          <span className="sm:hidden">加入會議</span>
        </>
      )}
    </Button>
  );
}
