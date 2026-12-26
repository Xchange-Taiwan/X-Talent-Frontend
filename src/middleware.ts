import { NextRequest, NextResponse } from 'next/server';
import { decode, getToken } from 'next-auth/jwt';

import {
  encodeSessionHint,
  safeDecodeURIComponent,
  SESSION_HINT_COOKIE,
  SESSION_HINT_COOKIE_OPTIONS,
} from '@/lib/auth/sessionHint';
import { isLiveProductionEnv } from '@/lib/env';
import { isFavoritesEnabled } from '@/lib/featureFlags';
import {
  getMaintenanceBypassToken,
  getMaintenanceMode,
} from '@/lib/globalConfig';
import {
  isLastLoginCookieEnabled,
  LAST_LOGIN_COOKIE,
  LAST_LOGIN_COOKIE_OPTIONS,
  planLastLoginCookieWrite,
} from '@/lib/lastLoginCookie';
import {
  classifyPathname,
  evaluateMiddlewareGate,
  FIND_MENTOR_HREF,
  isFavoritesPathname,
  shouldVerifyMiddlewareSession,
} from '@/lib/routes';

export async function middleware(req: NextRequest) {
  const { nextUrl } = req;
  const pathname = nextUrl.pathname;
  const route = classifyPathname(pathname);

  // -------- 0. Short-circuit Static Assets and Sentry Tunnel --------
  if (route.kind === 'bypass') {
    return NextResponse.next();
  }

  // -------- 1. Resolve Maintenance Bypass & Mode --------
  const bypassParam = nextUrl.searchParams.get('bypass');
  const bypassCookie = req.cookies.get('maintenance_bypass')?.value;

  const e2eMaintenanceCookie = !isLiveProductionEnv(process.env)
    ? req.cookies.get('__e2e_maintenance')?.value
    : undefined;
  const e2eMaintenanceOverride =
    e2eMaintenanceCookie && process.env.NEXTAUTH_SECRET
      ? await decode({
          token: e2eMaintenanceCookie,
          secret: process.env.NEXTAUTH_SECRET,
        }).catch(() => null)
      : null;

  let bypassToken: string | undefined =
    (typeof e2eMaintenanceOverride?.bypassToken === 'string'
      ? e2eMaintenanceOverride.bypassToken
      : undefined) || process.env.MAINTENANCE_BYPASS_TOKEN;
  if (!bypassToken && (bypassParam || bypassCookie)) {
    const bypassResult = await getMaintenanceBypassToken(500);
    bypassToken = bypassResult.value ?? undefined;
  }

  if (bypassToken && bypassParam === bypassToken) {
    const nextUrlClean = new URL(req.url);
    nextUrlClean.searchParams.delete('bypass');

    const response = NextResponse.redirect(nextUrlClean);
    response.cookies.set('maintenance_bypass', bypassToken, {
      httpOnly: true,
      secure: process.env.NODE_ENV === 'production',
      sameSite: 'lax',
      path: '/',
      maxAge: 7200,
    });
    return response;
  }

  const hasValidBypass = Boolean(bypassToken && bypassCookie === bypassToken);
  const isMaintenancePage = route.kind === 'maintenance';

  let isInMaintenanceMode = false;
  const isEnvMaintenance =
    e2eMaintenanceOverride?.maintenanceMode === true ||
    process.env.NEXT_PUBLIC_MAINTENANCE_MODE === 'true' ||
    process.env.MAINTENANCE_MODE === 'true';

  if (isEnvMaintenance) {
    isInMaintenanceMode = true;
  } else {
    const result = await getMaintenanceMode(500);
    isInMaintenanceMode = result.success ? result.value : isMaintenancePage;
  }

  if (hasValidBypass) {
    isInMaintenanceMode = false;
  }

  const favoritesEnabled = isFavoritesEnabled();

  // -------- 1b. Short-circuit disabled /favorites before getToken() --------
  if (
    !isInMaintenanceMode &&
    !favoritesEnabled &&
    isFavoritesPathname(pathname)
  ) {
    return NextResponse.redirect(new URL(FIND_MENTOR_HREF, nextUrl));
  }

  // -------- 2. Short-circuit /api/auth/* & maintenance before getToken() --------
  const needsSessionCheck = shouldVerifyMiddlewareSession(
    route,
    isInMaintenanceMode
  );

  const token = needsSessionCheck
    ? await getToken({
        req,
        secret: process.env.NEXTAUTH_SECRET,
      })
    : null;

  const hasRefreshError = token?.error === 'RefreshTokenError';
  const isLoggedIn = Boolean(token) && !hasRefreshError;

  const rawCurrentHint = req.cookies.get(SESSION_HINT_COOKIE)?.value;
  const currentHint =
    rawCurrentHint !== undefined
      ? safeDecodeURIComponent(rawCurrentHint)
      : undefined;

  // -------- 3. Delegate Gate Decision --------
  const decision = evaluateMiddlewareGate({
    pathname,
    search: nextUrl.search,
    method: req.method,
    isInMaintenanceMode,
    isFavoritesEnabled: favoritesEnabled,
    session: isLoggedIn
      ? {
          isAuthenticated: true,
          userId:
            token?.id !== undefined && token?.id !== null
              ? String(token.id)
              : undefined,
          onBoarding:
            typeof token?.onBoarding === 'boolean'
              ? token.onBoarding
              : undefined,
          isMentor: Boolean(token?.isMentor),
        }
      : null,
  });

  if (decision.action === 'maintenance_api_503') {
    return NextResponse.json(
      { error: 'Service Unavailable (Maintenance Mode)' },
      { status: 503, headers: { 'X-Maintenance-Mode': '1' } }
    );
  }

  if (decision.action === 'redirect') {
    const redirectUrl = new URL(decision.destination, nextUrl);
    const response = NextResponse.redirect(redirectUrl);

    if (hasRefreshError) {
      scrubBrokenSessionCookies(response);
    }

    if (!isLoggedIn && currentHint !== undefined) {
      response.cookies.delete(SESSION_HINT_COOKIE);
    }

    syncLastLoginCookie(req, response, isLoggedIn ? token?.id : undefined);

    return response;
  }

  // -------- 4. Preserve ADR-0001 Session-Hint Cookie Sync --------
  const response = NextResponse.next();

  if (hasRefreshError) {
    scrubBrokenSessionCookies(response);
  }

  if (decision.syncSessionHint) {
    if (isLoggedIn) {
      const nextHint = encodeSessionHint({
        isMentor: Boolean(token?.isMentor),
        userId: typeof token?.id === 'string' ? token.id : undefined,
        avatar:
          typeof token?.avatar === 'string' && token.avatar
            ? token.avatar
            : typeof token?.picture === 'string' && token.picture
              ? token.picture
              : undefined,
      });
      if (currentHint !== nextHint) {
        response.cookies.set(
          SESSION_HINT_COOKIE,
          nextHint,
          SESSION_HINT_COOKIE_OPTIONS
        );
      }
    } else if (currentHint !== undefined) {
      response.cookies.delete(SESSION_HINT_COOKIE);
    }
  } else if (hasRefreshError && currentHint !== undefined) {
    response.cookies.delete(SESSION_HINT_COOKIE);
  }

  syncLastLoginCookie(req, response, isLoggedIn ? token?.id : undefined);

  return response;
}

/**
 * Keeps the `xt_luid` last-login analytics cookie in sync (see
 * `src/lib/lastLoginCookie.ts`). Writes only for an authenticated user and only
 * when the value must change (new user / renewal); never clears it on logout.
 * Responses that carry this `Set-Cookie` (including the kill-switch deletion)
 * are marked `Cache-Control: private, no-store` so a shared cache can never
 * hand one user's cookie to another visitor.
 * When the server-side kill switch is off, any existing cookie is deleted.
 */
function syncLastLoginCookie(
  req: NextRequest,
  response: NextResponse,
  authenticatedUserId: unknown
): void {
  const current = req.cookies.get(LAST_LOGIN_COOKIE)?.value;

  if (!isLastLoginCookieEnabled()) {
    if (current !== undefined) {
      response.cookies.delete(LAST_LOGIN_COOKIE);
      response.headers.set('Cache-Control', 'private, no-store');
    }
    return;
  }

  if (authenticatedUserId === undefined || authenticatedUserId === null) {
    return;
  }

  const write = planLastLoginCookieWrite(
    authenticatedUserId,
    current,
    Math.floor(Date.now() / 1000)
  );
  if (!write) return;

  response.cookies.set(LAST_LOGIN_COOKIE, write.value, {
    ...LAST_LOGIN_COOKIE_OPTIONS,
    maxAge: write.maxAge,
  });
  response.headers.set('Cache-Control', 'private, no-store');
}

function scrubBrokenSessionCookies(response: NextResponse): void {
  response.cookies.delete('next-auth.session-token');
  // Browsers ignore any change to a `__Secure-` cookie that lacks `Secure`,
  // deletion included, so a plain delete() left it in place on HTTPS (#1068).
  response.cookies.set('__Secure-next-auth.session-token', '', {
    path: '/',
    secure: true,
    httpOnly: true,
    sameSite: 'lax',
    expires: new Date(0),
  });
}

export const config = {
  matcher: ['/((?!.+\\.[\\w]+$|_next).*)', '/', '/(api|trpc)(.*)'],
};
