interface ReplaceRouter {
  replace: (href: string, options?: { scroll?: boolean }) => void;
}

/**
 * Rewrites the query of the page already on screen without a server request;
 * `useSearchParams` follows, as Next.js syncs with the native History API.
 *
 * `router.replace` right after arriving on a page, while its data is still
 * streaming in, sometimes makes Next.js reload the whole document. State kept
 * in memory is then lost: the reservation a notification pointed to was
 * neither highlighted nor expanded (#1068). Another page still needs the
 * router.
 */
export function replaceHrefInPlace(router: ReplaceRouter, href: string): void {
  const target = new URL(href, window.location.origin);
  if (target.pathname !== window.location.pathname) {
    router.replace(href, { scroll: false });
    return;
  }
  window.history.replaceState(null, '', href);
}
