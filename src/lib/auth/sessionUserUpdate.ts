import type { JWT } from 'next-auth/jwt';

import type { IdentitySnapshot } from '@/lib/identity/identityProjection';
import type { PersonalLink } from '@/lib/profile/socialLinks';

/**
 * The only JWT fields a browser `useSession().update({ user })` may change:
 * what a profile save projects onto the session. A field added to
 * `IdentitySnapshot` fails type-check here until it gets a guard below.
 */
type SessionUserUpdate = Pick<JWT, keyof IdentitySnapshot>;

type FieldGuards = {
  [K in keyof Required<SessionUserUpdate>]: (
    value: unknown
  ) => value is NonNullable<SessionUserUpdate[K]> | null;
};

const isString = (value: unknown): value is string => typeof value === 'string';
const isBoolean = (value: unknown): value is boolean =>
  typeof value === 'boolean';
const isStringOrNull = (value: unknown): value is string | null =>
  value === null || isString(value);
const isTimestamp = (value: unknown): value is number =>
  typeof value === 'number' && Number.isFinite(value);

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

function isPersonalLinks(value: unknown): value is PersonalLink[] {
  return (
    Array.isArray(value) &&
    value.every(
      (link) => isRecord(link) && isString(link.platform) && isString(link.url)
    )
  );
}

const FIELD_GUARDS: FieldGuards = {
  name: isStringOrNull,
  avatar: isStringOrNull,
  avatarUpdatedAt: isTimestamp,
  isMentor: isBoolean,
  onBoarding: isBoolean,
  jobTitle: isString,
  company: isString,
  personalLinks: isPersonalLinks,
};

/**
 * Applies a client session update to the JWT, keeping only the allowed,
 * correctly typed fields.
 *
 * The payload is fully controlled by the browser, so identity and credential
 * fields (`id`, `token`, `refreshToken`, `email`, `provider`, `error`) and
 * unknown keys never reach the JWT (X-Tracker #1042). `isMentor` / `onBoarding`
 * stay writable because onboarding completes by writing them back; they only
 * steer this app's routing and display, the backend authorises by BFF token.
 */
export function applySessionUserUpdate(token: JWT, user: unknown): JWT {
  if (!isRecord(user)) return token;
  const next: JWT = { ...token };
  for (const [key, isValid] of Object.entries(FIELD_GUARDS)) {
    if (Object.hasOwn(user, key) && isValid(user[key])) {
      next[key] = user[key];
    }
  }
  return next;
}
