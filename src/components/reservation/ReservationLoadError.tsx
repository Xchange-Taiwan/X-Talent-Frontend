'use client';

import { AlertCircle } from 'lucide-react';

import { Button } from '@/components/ui/button';
import { Card, CardContent } from '@/components/ui/card';

import { reservationClickAttributes } from './reservationClickAnalytics';

/**
 * Shown in place of a reservation tab's list when its first page failed to
 * load, so a failed request is never mistaken for "目前尚無資料" (#1018).
 */
export function ReservationLoadError({ onRetry }: { onRetry: () => void }) {
  return (
    <Card className="border-dashed">
      <CardContent
        role="alert"
        className="flex flex-col items-center justify-center gap-2 p-8 text-center"
      >
        <AlertCircle
          className="text-text-tertiary mb-1 size-10"
          aria-hidden="true"
        />
        <p className="text-text-primary text-base font-medium">載入失敗</p>
        <p className="text-text-secondary max-w-md text-sm">
          暫時無法取得預約資料，請稍後再試。
        </p>
        <Button
          type="button"
          variant="outline"
          className="mt-2 rounded-full px-6"
          onClick={onRetry}
          // A click, never an error count (errors are in Sentry, #950).
          {...reservationClickAttributes(
            'reservation_load_retry',
            'reservation_list'
          )}
        >
          重試
        </Button>
      </CardContent>
    </Card>
  );
}
