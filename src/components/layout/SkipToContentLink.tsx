import { Button } from '@/components/ui/button';

/**
 * 「跳至主要內容」 skip link (first focusable element on every page). Colour,
 * radius and the single no-offset brand-700 focus ring come from the shared
 * primary Button (#1010); only the sr-only / on-focus positioning lives here.
 */
export function SkipToContentLink() {
  return (
    <Button
      asChild
      className="sr-only focus:not-sr-only focus:fixed focus:top-4 focus:left-4 focus:z-[100] focus:shadow-lg"
    >
      <a href="#main-content">跳至主要內容</a>
    </Button>
  );
}
