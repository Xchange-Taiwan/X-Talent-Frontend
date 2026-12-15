'use client';

import CancelReservationDialog from '@/components/reservation/CancelReservationDialog';
import { JoinMeetButton } from '@/components/reservation/JoinMeetButton';
import { ReservationIdentity } from '@/components/reservation/ReservationIdentity';
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import { useProfileLinkClick } from '@/hooks/reservation/useProfileLinkClick';
import { useReservationActions } from '@/hooks/user/reservation/useReservationActions';
import { useReservationMeetLink } from '@/hooks/user/reservation/useReservationMeetLink';
import { resolveReservationViewer } from '@/lib/reservation/reservationProjection';
import type { Reservation } from '@/types/reservation';

interface ConfirmedReservationDialogProps {
  reservation: Reservation | null;
  open: boolean;
  onOpenChange: (open: boolean) => void;
  myUserId?: string;
  onMutationSuccess?: () => void | Promise<void>;
}

export function ConfirmedReservationDialog({
  reservation,
  open,
  onOpenChange,
  myUserId,
  onMutationSuccess,
}: ConfirmedReservationDialogProps) {
  // Pure data derivation - safe to call before the early-return guard below,
  // since every field comes back undefined when `reservation` is null.
  const { viewerRole, profileHref } = resolveReservationViewer({
    reservation,
    myUserId,
  });

  const { rejectOrCancel, isMutating } = useReservationActions({
    myUserId,
    variant: 'upcoming',
    // Derived from the reservation's own sender/participant role data via
    // resolveReservationViewer - not hardcoded. The 'mentor' fallback only
    // matters if that data were ever missing: this dialog only ever renders
    // on the mentor's own calendar (MentorScheduleConfig, reachable only via
    // a mentor viewing their own profile), so it can never actually change
    // which party myUserId is.
    myRole: viewerRole ?? 'mentor',
    onMutationSuccess: async () => {
      await onMutationSuccess?.();
      onOpenChange(false);
    },
  });

  const { joinMeet, isPending: isJoiningMeet } = useReservationMeetLink({
    myUserId,
  });

  const handleProfileLinkClick = useProfileLinkClick({
    disabled: isMutating || isJoiningMeet,
    onNavigate: () => onOpenChange(false),
  });

  if (!reservation) return null;

  const handleOpenChange = (next: boolean) => {
    if (isMutating || isJoiningMeet) return;
    onOpenChange(next);
  };

  return (
    <Dialog open={open} onOpenChange={handleOpenChange}>
      <DialogContent className="w-[90vw] max-w-[420px] p-0 sm:max-w-lg">
        <div className="p-4 sm:p-6">
          <DialogHeader className="mb-4">
            <DialogTitle className="text-center sm:text-left">
              已確認預約詳情
            </DialogTitle>
          </DialogHeader>

          <div data-clarity-mask="true">
            <ReservationIdentity
              reservation={reservation}
              profileHref={profileHref}
              onProfileLinkClick={handleProfileLinkClick}
              disabled={isMutating || isJoiningMeet}
              showStatusBadge
              density="compact"
              sourceRole="mentor"
            />
          </div>

          {/* Footer action buttons */}
          <div className="mt-6 flex w-full items-center gap-2 sm:justify-end">
            <CancelReservationDialog
              reservation={reservation}
              disabled={isMutating || isJoiningMeet}
              size="default"
              className="flex-1 sm:flex-none"
              sourceRole={viewerRole ?? 'mentor'}
              onConfirmCancel={async ({ reason }) =>
                rejectOrCancel(reservation, reason, 'cancel')
              }
            />
            <JoinMeetButton
              onClick={() => joinMeet(reservation.id)}
              isPending={isJoiningMeet}
              disabled={isMutating}
              sourceRole={viewerRole ?? 'mentor'}
              analyticsLocation="confirmed_reservation_dialog"
              className="flex-1 font-semibold sm:flex-none"
            />
          </div>
        </div>
      </DialogContent>
    </Dialog>
  );
}
