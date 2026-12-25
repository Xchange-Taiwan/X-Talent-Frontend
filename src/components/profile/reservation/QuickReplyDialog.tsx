'use client';

import { Loader2 } from 'lucide-react';
import * as React from 'react';

import RejectReservationDialog from '@/components/reservation/RejectReservationDialog';
import { ReplyMessageField } from '@/components/reservation/ReplyMessageField';
import { reservationClickAttributes } from '@/components/reservation/reservationClickAnalytics';
import { ReservationIdentity } from '@/components/reservation/ReservationIdentity';
import { Button } from '@/components/ui/button';
import {
  Dialog,
  DialogContent,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import { useProfileLinkClick } from '@/hooks/reservation/useProfileLinkClick';
import { useReservationActions } from '@/hooks/user/reservation/useReservationActions';
import { trackEvent } from '@/lib/analytics';
import { validateReservationDecisionText } from '@/lib/reservation/executeReservationDecision';
import { resolveReservationViewer } from '@/lib/reservation/reservationProjection';
import type { Reservation } from '@/types/reservation';

interface QuickReplyDialogProps {
  reservation: Reservation | null;
  open: boolean;
  onOpenChange: (open: boolean) => void;
  myUserId?: string;
  onMutationSuccess?: () => void | Promise<void>;
}

export function QuickReplyDialog({
  reservation,
  open,
  onOpenChange,
  myUserId,
  onMutationSuccess,
}: QuickReplyDialogProps) {
  // Pure data derivation - safe to call before the early-return guard below,
  // since every field comes back undefined when `reservation` is null.
  const { viewerRole, profileHref } = resolveReservationViewer({
    reservation,
    myUserId,
  });

  const { accept, rejectOrCancel, isMutating } = useReservationActions({
    myUserId,
    variant: 'pending-mentor',
    myRole: viewerRole ?? 'mentor',
    onMutationSuccess: async () => {
      await onMutationSuccess?.();
      onOpenChange(false);
    },
  });

  const [replyOpen, setReplyOpen] = React.useState(false);
  const [reply, setReply] = React.useState('');

  const replyValidation = validateReservationDecisionText('accept', reply);
  const replyError = replyValidation.ok ? undefined : replyValidation.message;

  React.useEffect(() => {
    if (!open || !reservation?.id) return;
    setReplyOpen(false);
    setReply('');
    trackEvent({
      name: 'feature_opened',
      feature: 'reservation',
      metadata: { dialog: 'quick_reply' },
    });
  }, [open, reservation?.id]);

  const handleProfileLinkClick = useProfileLinkClick({
    disabled: isMutating,
    onNavigate: () => onOpenChange(false),
  });

  if (!reservation) return null;

  // Quick reply is mentor-only; clicks only, results come from the DB (#950).
  const clickContext = {
    sourceRole: 'mentor' as const,
    reservationId: reservation.id,
  };

  // Toasts, 409 classification, and re-entry are owned by
  // useReservationActions; success closes via onMutationSuccess above, and a
  // named failure leaves the dialog (and the draft) open.
  const handleAccept = () => {
    if (!replyValidation.ok) return;
    void accept(reservation, replyValidation.value);
  };

  // Block outside-click/Esc dismissal while a mutation is in flight: this
  // dialog is a single shared instance re-used across reservations, so an
  // early close followed by reopening a different slot would let the
  // in-flight request's completion handler close that unrelated dialog out
  // from under the user once it resolves.
  const handleOpenChange = (next: boolean) => {
    if (isMutating) return;
    onOpenChange(next);
  };

  return (
    <Dialog open={open} onOpenChange={handleOpenChange}>
      <DialogContent className="w-[90vw] max-w-[420px] p-0 sm:max-w-lg">
        <div className="min-w-0 p-6">
          <DialogHeader className="mb-4">
            <DialogTitle className="text-center sm:text-left">
              待您回復的預約申請
            </DialogTitle>
          </DialogHeader>

          <ReservationIdentity
            reservation={reservation}
            profileHref={profileHref}
            onProfileLinkClick={handleProfileLinkClick}
            disabled={isMutating}
            variant="dialog"
            sourceRole="mentor"
          />

          <div data-clarity-mask="true" className="mt-6">
            <ReplyMessageField
              open={replyOpen}
              onOpen={() => setReplyOpen(true)}
              disabled={isMutating}
              error={replyError}
              textareaProps={{
                value: reply,
                onChange: (e) => setReply(e.target.value),
              }}
              toggleAnalytics={reservationClickAttributes(
                'reservation_reply_message_open',
                'quick_reply_dialog',
                clickContext
              )}
            />
          </div>

          {/* Footer action buttons */}
          <DialogFooter className="mt-6 flex-row justify-end gap-2 sm:gap-2">
            <div className="flex w-full gap-2 sm:w-auto">
              <RejectReservationDialog
                reservation={reservation}
                disabled={isMutating}
                size="default"
                className="w-full sm:w-auto"
                onReject={async ({ reason }) =>
                  rejectOrCancel(reservation, reason, 'reject')
                }
              />
              <Button
                type="button"
                size="default"
                className="w-full sm:w-auto"
                onClick={handleAccept}
                // Busy while accepting; a reply error is plain disabled.
                loading={isMutating}
                disabled={Boolean(replyError)}
                {...reservationClickAttributes(
                  'reservation_accept_confirm',
                  'quick_reply_dialog',
                  clickContext
                )}
              >
                {isMutating && <Loader2 className="mr-2 size-4 animate-spin" />}
                接受
              </Button>
            </div>
          </DialogFooter>
        </div>
      </DialogContent>
    </Dialog>
  );
}
