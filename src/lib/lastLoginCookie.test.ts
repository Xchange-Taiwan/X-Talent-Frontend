import { afterEach, describe, expect, it } from 'vitest';

import {
  clearLastLoginCookieInDocument,
  decodeLastLoginCookie,
  encodeLastLoginCookie,
  isLastLoginCookieEnabled,
  LAST_LOGIN_COOKIE,
  LAST_LOGIN_COOKIE_ABSOLUTE_MAX_AGE_SECONDS,
  LAST_LOGIN_COOKIE_MAX_AGE_SECONDS,
  LAST_LOGIN_COOKIE_RENEW_AFTER_SECONDS,
  planLastLoginCookieWrite,
  readLastLoginUserIdFromDocument,
} from './lastLoginCookie';

const NOW = 1_800_000_000;
const DAY = 60 * 60 * 24;

function expireCookie(): void {
  document.cookie = `${LAST_LOGIN_COOKIE}=; Path=/; Max-Age=0`;
}

describe('lastLoginCookie', () => {
  afterEach(() => {
    expireCookie();
  });

  describe('encode / decode', () => {
    it('round-trips a v1 value', () => {
      const value = { userId: '999998', firstIssuedAt: NOW, issuedAt: NOW + 5 };
      expect(encodeLastLoginCookie(value)).toBe(`v1.999998.${NOW}.${NOW + 5}`);
      expect(decodeLastLoginCookie(encodeLastLoginCookie(value))).toEqual(
        value
      );
    });

    it.each([
      [''],
      ['999998'],
      [`v2.999998.${NOW}.${NOW}`],
      [`v1..${NOW}.${NOW}`],
      [`v1.leak@example.com.${NOW}.${NOW}`],
      [`v1.999998.abc.${NOW}`],
      [`v1.999998.${NOW}.${NOW - 1}`],
      [`v1.999998.${NOW}.${NOW}.extra`],
    ])('rejects malformed value %j', (raw) => {
      expect(decodeLastLoginCookie(raw)).toBeNull();
    });
  });

  describe('planLastLoginCookieWrite', () => {
    it('issues a fresh cookie when none exists', () => {
      expect(planLastLoginCookieWrite('999998', undefined, NOW)).toEqual({
        value: `v1.999998.${NOW}.${NOW}`,
        maxAge: LAST_LOGIN_COOKIE_MAX_AGE_SECONDS,
      });
    });

    it('accepts numeric ids', () => {
      expect(planLastLoginCookieWrite(42, undefined, NOW)?.value).toBe(
        `v1.42.${NOW}.${NOW}`
      );
    });

    it('does not rewrite a fresh cookie for the same user', () => {
      const current = `v1.999998.${NOW}.${NOW}`;
      expect(planLastLoginCookieWrite('999998', current, NOW + DAY)).toBeNull();
    });

    it('renews after the renewal window, keeping firstIssuedAt', () => {
      const current = `v1.999998.${NOW}.${NOW}`;
      const later = NOW + LAST_LOGIN_COOKIE_RENEW_AFTER_SECONDS + 1;
      expect(planLastLoginCookieWrite('999998', current, later)).toEqual({
        value: `v1.999998.${NOW}.${later}`,
        maxAge: LAST_LOGIN_COOKIE_MAX_AGE_SECONDS,
      });
    });

    it('caps max-age so it never outlives the absolute limit', () => {
      const first = NOW;
      const issued =
        NOW + LAST_LOGIN_COOKIE_ABSOLUTE_MAX_AGE_SECONDS - 40 * DAY;
      const later = issued + LAST_LOGIN_COOKIE_RENEW_AFTER_SECONDS + 1;
      const write = planLastLoginCookieWrite(
        '999998',
        `v1.999998.${first}.${issued}`,
        later
      );
      expect(write?.maxAge).toBe(
        LAST_LOGIN_COOKIE_ABSOLUTE_MAX_AGE_SECONDS - (later - first)
      );
    });

    it('stops renewing once the absolute limit is reached', () => {
      const first = NOW;
      const issued = NOW + LAST_LOGIN_COOKIE_ABSOLUTE_MAX_AGE_SECONDS - DAY;
      const later = NOW + LAST_LOGIN_COOKIE_ABSOLUTE_MAX_AGE_SECONDS + DAY;
      expect(
        planLastLoginCookieWrite(
          '999998',
          `v1.999998.${first}.${issued}`,
          later
        )
      ).toBeNull();
    });

    it('overwrites with a new firstIssuedAt when another user logs in', () => {
      const current = `v1.999998.${NOW}.${NOW}`;
      expect(planLastLoginCookieWrite('123456', current, NOW + 10)).toEqual({
        value: `v1.123456.${NOW + 10}.${NOW + 10}`,
        maxAge: LAST_LOGIN_COOKIE_MAX_AGE_SECONDS,
      });
    });

    it('replaces a same-user cookie whose timestamps are in the future', () => {
      const future = NOW + 10 * DAY;
      expect(
        planLastLoginCookieWrite('999998', `v1.999998.${future}.${future}`, NOW)
      ).toEqual({
        value: `v1.999998.${NOW}.${NOW}`,
        maxAge: LAST_LOGIN_COOKIE_MAX_AGE_SECONDS,
      });
    });

    it('tolerates small clock skew without rewriting', () => {
      const current = `v1.999998.${NOW + 60}.${NOW + 60}`;
      expect(planLastLoginCookieWrite('999998', current, NOW)).toBeNull();
    });

    it('replaces a malformed cookie', () => {
      expect(planLastLoginCookieWrite('999998', 'garbage', NOW)?.value).toBe(
        `v1.999998.${NOW}.${NOW}`
      );
    });

    it.each([[null], [undefined], [''], ['leak@example.com'], [0], [-1]])(
      'refuses to write for invalid id %j',
      (id) => {
        expect(planLastLoginCookieWrite(id, undefined, NOW)).toBeNull();
      }
    );
  });

  describe('isLastLoginCookieEnabled', () => {
    it('is enabled by default and disabled only by an explicit off value', () => {
      expect(isLastLoginCookieEnabled({})).toBe(true);
      expect(
        isLastLoginCookieEnabled({
          ANALYTICS_LAST_LOGIN_COOKIE_ENABLED: 'true',
        })
      ).toBe(true);
      for (const off of ['false', 'FALSE', '0', 'off']) {
        expect(
          isLastLoginCookieEnabled({ ANALYTICS_LAST_LOGIN_COOKIE_ENABLED: off })
        ).toBe(false);
      }
    });
  });

  describe('document helpers', () => {
    it('reads the user id from document.cookie and ignores malformed values', () => {
      expect(readLastLoginUserIdFromDocument()).toBeNull();

      document.cookie = `${LAST_LOGIN_COOKIE}=v1.999998.${NOW}.${NOW}; Path=/`;
      expect(readLastLoginUserIdFromDocument()).toBe('999998');

      document.cookie = `${LAST_LOGIN_COOKIE}=not-valid; Path=/`;
      expect(readLastLoginUserIdFromDocument()).toBeNull();
    });

    it('clears the cookie', () => {
      document.cookie = `${LAST_LOGIN_COOKIE}=v1.999998.${NOW}.${NOW}; Path=/`;
      clearLastLoginCookieInDocument();
      expect(readLastLoginUserIdFromDocument()).toBeNull();
    });
  });
});
