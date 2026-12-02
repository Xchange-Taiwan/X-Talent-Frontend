/**
 * Whether the user asked the OS / browser to reduce motion. Shared by
 * smooth scrolling (scrollBelowHeader) and animated UI (e.g. the feedback
 * queue motion) so every motion decision reads the same preference.
 */
export function prefersReducedMotion(): boolean {
  if (typeof window === 'undefined' || typeof window.matchMedia !== 'function')
    return false;
  return window.matchMedia('(prefers-reduced-motion: reduce)').matches;
}
