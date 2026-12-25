// Kept out of `@/lib/analytics` so the onboarding wizard can use it without
// pulling the analytics module (which many tests mock wholesale) (#1045).

let suppressedClickTrackingDepth = 0;

/**
 * Re-dispatches a click that was already tracked once (e.g. the onboarding
 * leave prompt replaying a held-back link on 離開) without counting it again:
 * the document click delegation skips clicks while the flag is set. `click()`
 * dispatches synchronously, so the flag covers exactly this replay
 * (X-Tracker #1045).
 */
export function replayClickWithoutTracking(element: HTMLElement): void {
  suppressedClickTrackingDepth += 1;
  try {
    element.click();
  } finally {
    suppressedClickTrackingDepth -= 1;
  }
}

/** True only while `replayClickWithoutTracking` is dispatching its click. */
export function isClickTrackingSuppressed(): boolean {
  return suppressedClickTrackingDepth > 0;
}
