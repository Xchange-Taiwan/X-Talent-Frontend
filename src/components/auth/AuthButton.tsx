import { Loader2 } from 'lucide-react';

import { Button } from '@/components/ui/button';

interface AuthButtonProps {
  isSubmitting: boolean;
  children: React.ReactNode;
  /** GA `button_id`, set by the form that uses this button (X-Tracker #1035). */
  analyticsId?: string;
  /** GA `button_location`, e.g. `signin_form`. */
  analyticsLocation?: string;
}

export default function AuthButton({
  isSubmitting,
  children,
  analyticsId,
  analyticsLocation,
}: AuthButtonProps) {
  return (
    // Large primary button (#1010): 48px, 15px text, 16px radius, as in the
    // Design Hub sign-in / sign-up forms. `loading` keeps the normal fill while busy.
    <Button
      size="lg"
      className="w-full"
      type="submit"
      loading={isSubmitting}
      data-analytics-click={analyticsId}
      data-analytics-feature={analyticsId ? 'auth' : undefined}
      data-analytics-location={analyticsId ? analyticsLocation : undefined}
    >
      {isSubmitting ? (
        <>
          <Loader2 className="mr-2 size-4 animate-spin" />
          {children}
        </>
      ) : (
        children
      )}
    </Button>
  );
}
