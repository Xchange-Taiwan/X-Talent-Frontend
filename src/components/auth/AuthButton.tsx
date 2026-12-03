import { Loader2 } from 'lucide-react';

import { Button } from '@/components/ui/button';

interface AuthButtonProps {
  isSubmitting: boolean;
  children: React.ReactNode;
}

export default function AuthButton({
  isSubmitting,
  children,
}: AuthButtonProps) {
  return (
    // Large primary button (#1010): 48px, 15px text, 16px radius, as in the
    // Design Hub sign-in / sign-up forms. `loading` keeps the normal fill while busy.
    <Button size="lg" className="w-full" type="submit" loading={isSubmitting}>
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
