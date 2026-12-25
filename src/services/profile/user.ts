import { apiClient, ApiError } from '@/lib/apiClient';
import { isRetryableReadError, waitBeforeReadRetry } from '@/lib/apiRetry';
import { captureFlowFailure } from '@/lib/monitoring';
import { normalizePositiveUserId } from '@/lib/profile/userId';
import type { MentorProfileVO } from '@/types/user';

function isAbortError(error: unknown): boolean {
  return error instanceof DOMException && error.name === 'AbortError';
}

function isUserNotFoundError(error: unknown): boolean {
  if (error instanceof ApiError) {
    if (error.status === 404) {
      return true;
    }
    if (error.code === 'USER_NOT_FOUND') {
      return true;
    }
  }
  return false;
}

export async function fetchUserById(
  userId: number | string,
  language: string,
  signal?: AbortSignal,
  silent = false
): Promise<MentorProfileVO | null> {
  const normalizedUserId = normalizePositiveUserId(userId);
  if (!normalizedUserId) {
    return null;
  }

  const maxRetries = 1;
  let attempt = 0;

  while (true) {
    try {
      const data = await apiClient.getUnwrapped<MentorProfileVO>(
        `/v1/mentors/${normalizedUserId}/${language}/profile`,
        { auth: false, signal }
      );

      return data ?? null;
    } catch (error) {
      if (isAbortError(error)) throw error;

      const errorMessage =
        error instanceof Error ? error.message : String(error);

      if (!isRetryableReadError(error)) {
        if (isUserNotFoundError(error)) {
          return null; // Return null so hook sets "User not found"
        }
        console.error('Fetch User Error (non-retryable):', errorMessage);
        throw error;
      }

      attempt++;
      if (attempt > maxRetries) {
        console.error(
          `Fetch User Error (after ${attempt} attempts):`,
          errorMessage
        );

        // Track the connection/network/server failure in monitoring
        if (!silent) {
          captureFlowFailure({
            flow: 'profile',
            step: 'fetch_user_profile',
            message: errorMessage,
            errorCode:
              error instanceof ApiError ? error.status : 'network_error',
          }).catch((monError) => {
            const monMsg =
              monError instanceof Error ? monError.message : String(monError);
            console.error('Failed to log flow failure:', monMsg);
          });
        }

        throw error; // Rethrow to trigger hook-level error handling
      }

      console.warn(
        `Fetch User failed, retrying (attempt ${attempt})...`,
        errorMessage
      );
      await waitBeforeReadRetry();
    }
  }
}
