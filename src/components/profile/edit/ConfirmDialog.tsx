import { Button } from '@/components/ui/button';
import {
  Dialog,
  DialogClose,
  DialogContentFrame,
  DialogDescription,
  DialogOverlay,
  DialogPortal,
  DialogTitle,
  DialogTrigger,
} from '@/components/ui/dialog';

interface ConfirmDialogProps {
  title: string;
  description: string;
  onConfirm: () => void;
  trigger: React.ReactNode;
  /** GA `feature` for the cancel/confirm clicks; the mentor wizard passes `onboarding`. */
  analyticsFeature?: 'profile' | 'onboarding';
}

export function ConfirmDialog({
  title,
  description,
  onConfirm,
  trigger,
  analyticsFeature = 'profile',
}: ConfirmDialogProps) {
  return (
    <Dialog>
      <DialogTrigger asChild>{trigger}</DialogTrigger>
      <DialogPortal>
        <DialogOverlay className="bg-background-white/50 backdrop-blur-sm" />
        <DialogContentFrame className="w-[90vw] max-w-md gap-0 rounded-2xl border-none sm:rounded-2xl">
          <DialogTitle className="text-text-primary text-center text-xl font-bold">
            {title}
          </DialogTitle>
          <DialogDescription className="text-text-secondary mt-2 text-center">
            {description}
          </DialogDescription>
          <div className="mt-6 flex justify-center gap-4">
            <DialogClose asChild>
              <Button
                variant="outline"
                data-analytics-click="profile_edit_remove_cancel"
                data-analytics-location="profile_edit_confirm_dialog"
                data-analytics-feature={analyticsFeature}
              >
                取消
              </Button>
            </DialogClose>
            <DialogClose asChild>
              <Button
                variant="destructive"
                onClick={onConfirm}
                data-analytics-click="profile_edit_remove_confirm"
                data-analytics-location="profile_edit_confirm_dialog"
                data-analytics-feature={analyticsFeature}
              >
                確認
              </Button>
            </DialogClose>
          </div>
        </DialogContentFrame>
      </DialogPortal>
    </Dialog>
  );
}
