// Last-login analytics cookie (`xt_luid`).
//
// Records the internal user id of the most recent authenticated user on this
// browser so that GA4 events can carry it as the `last_login_user_id` event
// parameter — including events fired while logged out, as a guest, or during
// the initial session-loading window. GA4's reserved `user_id` is NOT derived
// from this cookie: it comes from the session (config + event param while
// authenticated) and is cleared to `null` on logout.
//
// Written ONLY by middleware via `Set-Cookie` (server-set cookies are not
// subject to Safari ITP's 7-day cap on script-written cookies). Read by the
// client analytics layer, so it is intentionally NOT httpOnly. Never trust it
// for authorization: the value is unsigned and client-writable.
//
// Lifecycle:
// - kept on logout / refresh-token expiry; overwritten when another user logs in
// - renewed when older than RENEW_AFTER_SECONDS, until ABSOLUTE_MAX_AGE_SECONDS
//   after the first issue for the same user, after which it simply expires
// - cleared on account deletion, and by middleware when the kill switch is off
//
// Format: `v1.<userId>.<firstIssuedAtSec>.<issuedAtSec>`

export const LAST_LOGIN_COOKIE = 'xt_luid';

const COOKIE_VERSION = 'v1';
const DAY_SECONDS = 60 * 60 * 24;

/** Browser lifetime of a freshly (re)issued cookie. */
export const LAST_LOGIN_COOKIE_MAX_AGE_SECONDS = 90 * DAY_SECONDS;
/** Re-issue (renew) the cookie once it is older than this. */
export const LAST_LOGIN_COOKIE_RENEW_AFTER_SECONDS = 30 * DAY_SECONDS;
/** Hard cap measured from the first issue for the same user; never renewed past it. */
export const LAST_LOGIN_COOKIE_ABSOLUTE_MAX_AGE_SECONDS = 365 * DAY_SECONDS;

/** Clock-skew allowance before a future `issuedAt` is treated as invalid. */
const FUTURE_SKEW_TOLERANCE_SECONDS = 5 * 60;

const SAFE_USER_ID_PATTERN = /^[A-Za-z0-9_-]{1,64}$/;

export interface LastLoginCookieValue {
  userId: string;
  firstIssuedAt: number;
  issuedAt: number;
}

export interface LastLoginCookieWrite {
  value: string;
  maxAge: number;
}

export const LAST_LOGIN_COOKIE_OPTIONS = {
  httpOnly: false,
  secure: process.env.NODE_ENV === 'production',
  sameSite: 'lax' as const,
  path: '/',
};

/**
 * Server-side kill switch. Enabled unless `ANALYTICS_LAST_LOGIN_COOKIE_ENABLED`
 * is explicitly `'false'` / `'0'` / `'off'`. When disabled, middleware stops
 * writing the cookie and deletes any existing one, so the client stops sending
 * `last_login_user_id` without a code change.
 */
export function isLastLoginCookieEnabled(
  env: Record<string, string | undefined> = process.env
): boolean {
  const raw = env.ANALYTICS_LAST_LOGIN_COOKIE_ENABLED?.trim().toLowerCase();
  return !(raw === 'false' || raw === '0' || raw === 'off');
}

function toSafeUserId(raw: unknown): string | null {
  if (typeof raw === 'number') {
    return Number.isSafeInteger(raw) && raw > 0 ? String(raw) : null;
  }
  if (typeof raw !== 'string') return null;
  const trimmed = raw.trim();
  return SAFE_USER_ID_PATTERN.test(trimmed) ? trimmed : null;
}

function toEpochSeconds(raw: string | undefined): number | null {
  if (!raw || !/^\d{1,12}$/.test(raw)) return null;
  const value = Number(raw);
  return Number.isSafeInteger(value) && value > 0 ? value : null;
}

export function encodeLastLoginCookie(value: LastLoginCookieValue): string {
  return [
    COOKIE_VERSION,
    value.userId,
    String(value.firstIssuedAt),
    String(value.issuedAt),
  ].join('.');
}

/** Parses a raw cookie value; returns null for any malformed or unknown-version value. */
export function decodeLastLoginCookie(
  raw: string | null | undefined
): LastLoginCookieValue | null {
  if (!raw) return null;
  const parts = raw.trim().split('.');
  if (parts.length !== 4 || parts[0] !== COOKIE_VERSION) return null;

  const userId = toSafeUserId(parts[1]);
  const firstIssuedAt = toEpochSeconds(parts[2]);
  const issuedAt = toEpochSeconds(parts[3]);
  if (!userId || firstIssuedAt === null || issuedAt === null) return null;
  if (issuedAt < firstIssuedAt) return null;

  return { userId, firstIssuedAt, issuedAt };
}

/**
 * Decides whether middleware must (re)issue the cookie for the authenticated
 * `rawUserId`. Returns the value and max-age to write, or null when the current
 * cookie is still fresh (or the absolute cap has been reached).
 */
export function planLastLoginCookieWrite(
  rawUserId: unknown,
  currentRaw: string | null | undefined,
  nowSeconds: number
): LastLoginCookieWrite | null {
  const userId = toSafeUserId(rawUserId);
  if (!userId) return null;

  const decoded = decodeLastLoginCookie(currentRaw);
  // A value issued in the future is tampered (or the clock jumped): treat it
  // as absent so it is replaced instead of looking "fresh" forever.
  const current =
    decoded && decoded.issuedAt <= nowSeconds + FUTURE_SKEW_TOLERANCE_SECONDS
      ? decoded
      : null;
  const isSameUser = current?.userId === userId;
  const firstIssuedAt =
    isSameUser && current ? current.firstIssuedAt : nowSeconds;
  const ageSinceFirstIssue = nowSeconds - firstIssuedAt;

  if (isSameUser && current) {
    const isFresh =
      nowSeconds - current.issuedAt < LAST_LOGIN_COOKIE_RENEW_AFTER_SECONDS;
    const capReached =
      ageSinceFirstIssue >= LAST_LOGIN_COOKIE_ABSOLUTE_MAX_AGE_SECONDS;
    if (isFresh || capReached) return null;
  }

  const maxAge = Math.min(
    LAST_LOGIN_COOKIE_MAX_AGE_SECONDS,
    LAST_LOGIN_COOKIE_ABSOLUTE_MAX_AGE_SECONDS - ageSinceFirstIssue
  );
  if (maxAge <= 0) return null;

  return {
    value: encodeLastLoginCookie({
      userId,
      firstIssuedAt,
      issuedAt: nowSeconds,
    }),
    maxAge,
  };
}

/** Reads the last-login user id from `document.cookie` (client only). */
export function readLastLoginUserIdFromDocument(): string | null {
  if (typeof document === 'undefined') return null;
  let cookieString: string;
  try {
    cookieString = document.cookie ?? '';
  } catch {
    return null;
  }
  const prefix = `${LAST_LOGIN_COOKIE}=`;
  for (const part of cookieString.split(';')) {
    const trimmed = part.trim();
    if (trimmed.startsWith(prefix)) {
      let raw = trimmed.slice(prefix.length);
      try {
        raw = decodeURIComponent(raw);
      } catch {
        // keep raw value; decode below validates the format anyway
      }
      return decodeLastLoginCookie(raw)?.userId ?? null;
    }
  }
  return null;
}

/** Expires the cookie from the client (used on account deletion). */
export function clearLastLoginCookieInDocument(): void {
  if (typeof document === 'undefined') return;
  try {
    const secure = LAST_LOGIN_COOKIE_OPTIONS.secure ? '; Secure' : '';
    document.cookie = `${LAST_LOGIN_COOKIE}=; Path=/; Max-Age=0; SameSite=Lax${secure}`;
  } catch {
    // best-effort
  }
}
