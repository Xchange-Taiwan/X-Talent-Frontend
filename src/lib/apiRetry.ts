import { ApiError } from '@/lib/apiClient';

export const READ_RETRY_DELAY_MS = 300;

/** 4xx means the request itself is wrong, so sending it again cannot help. */
export function isRetryableReadError(error: unknown): boolean {
  return !(
    error instanceof ApiError &&
    error.status >= 400 &&
    error.status < 500
  );
}

export function waitBeforeReadRetry(): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, READ_RETRY_DELAY_MS));
}
