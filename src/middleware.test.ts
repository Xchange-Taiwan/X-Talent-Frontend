import { fromPartial } from '@total-typescript/shoehorn';
import { get } from '@vercel/global-config';
import { NextRequest } from 'next/server';
import { decode, getToken } from 'next-auth/jwt';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

vi.mock('next-auth/jwt', () => ({
  decode: vi.fn(),
  getToken: vi.fn(),
}));

vi.mock('@vercel/global-config', () => ({
  get: vi.fn(),
}));

vi.mock('@/lib/monitoring', () => ({
  captureApiFailure: vi.fn(),
  sanitize: vi.fn((text) => text),
}));

import { SESSION_HINT_COOKIE } from '@/lib/auth/sessionHint';
import {
  LAST_LOGIN_COOKIE,
  LAST_LOGIN_COOKIE_MAX_AGE_SECONDS,
} from '@/lib/lastLoginCookie';
import { captureApiFailure } from '@/lib/monitoring';

import { middleware } from './middleware';

const mockDecode = vi.mocked(decode);
const mockGetToken = vi.mocked(getToken);
const mockGet = vi.mocked(get);
const mockCaptureApiFailure = vi.mocked(captureApiFailure);

function makeRequest(pathname: string, existingHint?: string): NextRequest {
  return new NextRequest(`https://example.com${pathname}`, {
    headers: existingHint
      ? { cookie: `${SESSION_HINT_COOKIE}=${existingHint}` }
      : undefined,
  });
}

describe('middleware session hint cookie', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('sets isMentor=1 for a logged-in mentor with no existing hint cookie', async () => {
    mockGetToken.mockResolvedValue({ isMentor: true } as never);

    const response = await middleware(makeRequest('/'));

    expect(response.cookies.get(SESSION_HINT_COOKIE)?.value).toBe('1');
  });

  it('sets isMentor=0 for a logged-in mentee with no existing hint cookie', async () => {
    mockGetToken.mockResolvedValue({ isMentor: false } as never);

    const response = await middleware(makeRequest('/'));

    expect(response.cookies.get(SESSION_HINT_COOKIE)?.value).toBe('0');
  });

  it('does not re-emit Set-Cookie when the stored hint already matches the verified token', async () => {
    mockGetToken.mockResolvedValue({ isMentor: true } as never);

    const response = await middleware(makeRequest('/', '1'));

    expect(response.cookies.get(SESSION_HINT_COOKIE)).toBeUndefined();
  });

  it('updates the hint cookie when the stored value no longer matches the verified token', async () => {
    mockGetToken.mockResolvedValue({ isMentor: true } as never);

    const response = await middleware(makeRequest('/', '0'));

    expect(response.cookies.get(SESSION_HINT_COOKIE)?.value).toBe('1');
  });

  it('includes the userId in the hint cookie when present in the token', async () => {
    mockGetToken.mockResolvedValue({ isMentor: true, id: 'user-123' } as never);

    const response = await middleware(makeRequest('/'));

    expect(response.cookies.get(SESSION_HINT_COOKIE)?.value).toBe('1|user-123');
  });

  it('does not re-emit Set-Cookie when the stored hint is the encoded form actually written by .cookies.set()', async () => {
    mockGetToken.mockResolvedValue({ isMentor: true, id: 'user-123' } as never);
    // `.cookies.set()` encodeURIComponent's the whole value on write
    // (including our own `|` separator) - this is what the browser really
    // sends back on the next request, not the raw `1|user-123` form.
    const response = await middleware(
      makeRequest('/', encodeURIComponent('1|user-123'))
    );

    expect(response.cookies.get(SESSION_HINT_COOKIE)).toBeUndefined();
  });

  it('includes the avatar URL in the hint cookie when present in the token', async () => {
    mockGetToken.mockResolvedValue({
      isMentor: true,
      avatar: 'https://example.com/avatar.png',
    } as never);

    const response = await middleware(makeRequest('/'));

    expect(response.cookies.get(SESSION_HINT_COOKIE)?.value).toBe(
      '1||https%3A%2F%2Fexample.com%2Favatar.png'
    );
  });

  it('falls back to picture URL in the hint cookie when avatar is not present in the token', async () => {
    mockGetToken.mockResolvedValue({
      isMentor: true,
      picture: 'https://example.com/picture.png',
    } as never);

    const response = await middleware(makeRequest('/'));

    expect(response.cookies.get(SESSION_HINT_COOKIE)?.value).toBe(
      '1||https%3A%2F%2Fexample.com%2Fpicture.png'
    );
  });

  it('caps the session-hint cookie to avoid large cookies when the avatar URL is extremely long', async () => {
    const longAvatar = 'https://example.com/avatar.png?' + 'a'.repeat(1200);
    mockGetToken.mockResolvedValue({
      isMentor: true,
      avatar: longAvatar,
    } as never);

    const response = await middleware(makeRequest('/'));

    // Encoded URL would exceed 1000 characters, so it should fall back to '1'
    expect(response.cookies.get(SESSION_HINT_COOKIE)?.value).toBe('1');
  });

  it('does not emit a Set-Cookie for a guest with no existing hint cookie — keeps public routes cacheable', async () => {
    mockGetToken.mockResolvedValue(null);

    const response = await middleware(makeRequest('/'));

    expect(response.cookies.get(SESSION_HINT_COOKIE)).toBeUndefined();
  });

  it('clears a stale hint cookie for a guest who previously had one', async () => {
    mockGetToken.mockResolvedValue(null);

    const response = await middleware(makeRequest('/', '1'));

    expect(response.cookies.get(SESSION_HINT_COOKIE)?.value).toBe('');
  });

  it('does not emit a Set-Cookie when redirecting an unauthenticated user with no existing hint cookie', async () => {
    mockGetToken.mockResolvedValue(null);

    const response = await middleware(makeRequest('/reservation/mentee'));

    expect(response.status).toBe(307);
    expect(response.cookies.get(SESSION_HINT_COOKIE)).toBeUndefined();
  });

  it('clears a stale hint cookie when redirecting an unauthenticated user off a protected route', async () => {
    mockGetToken.mockResolvedValue(null);

    const response = await middleware(makeRequest('/reservation/mentee', '1'));

    expect(response.status).toBe(307);
    expect(response.cookies.get(SESSION_HINT_COOKIE)?.value).toBe('');
  });

  it('clears a stale hint cookie when the token has a RefreshTokenError', async () => {
    mockGetToken.mockResolvedValue({ error: 'RefreshTokenError' } as never);

    const response = await middleware(makeRequest('/reservation/mentee', '1'));

    expect(response.status).toBe(307);
    expect(response.cookies.get(SESSION_HINT_COOKIE)?.value).toBe('');
  });

  it('does not set the hint cookie for NextAuth API routes', async () => {
    mockGetToken.mockResolvedValue({ isMentor: true } as never);

    const response = await middleware(makeRequest('/api/auth/session'));

    expect(response.cookies.get(SESSION_HINT_COOKIE)).toBeUndefined();
  });
});

describe('middleware maintenance mode', () => {
  const originalEnv = process.env;

  const mockConfigFailure = () => {
    const error = new Error('Network Error');
    mockGet.mockRejectedValue(error);
  };

  const mockConfigTimeout = (timeoutMs = 1000) => {
    mockGet.mockImplementation(
      () => new Promise((resolve) => setTimeout(() => resolve(true), timeoutMs))
    );
  };

  const mockConfigSyncError = () => {
    mockGet.mockImplementation(() => {
      throw new Error('Sync Connection Error');
    });
  };

  beforeEach(() => {
    vi.clearAllMocks();
    process.env = { ...originalEnv };
  });

  afterEach(() => {
    process.env = originalEnv;
  });

  it('redirects to /maintenance when Edge Config is enabled', async () => {
    process.env.GLOBAL_CONFIG = 'connection_string';
    mockGet.mockResolvedValue(true);

    const response = await middleware(makeRequest('/'));

    expect(response.status).toBe(307);
    expect(response.headers.get('location')).toContain('/maintenance');
  });

  it('still reads from the legacy EDGE_CONFIG env var when GLOBAL_CONFIG is not set', async () => {
    process.env.EDGE_CONFIG = 'connection_string';
    mockGet.mockResolvedValue(true);

    const response = await middleware(makeRequest('/'));

    expect(response.status).toBe(307);
    expect(response.headers.get('location')).toContain('/maintenance');
  });

  it('redirects to /maintenance when Edge Config is a string "true"', async () => {
    process.env.GLOBAL_CONFIG = 'connection_string';
    mockGet.mockResolvedValue('true');

    const response = await middleware(makeRequest('/'));

    expect(response.status).toBe(307);
    expect(response.headers.get('location')).toContain('/maintenance');
  });

  it('does not redirect to /maintenance when Edge Config is a string "false"', async () => {
    process.env.GLOBAL_CONFIG = 'connection_string';
    mockGet.mockResolvedValue('false');
    mockGetToken.mockResolvedValue(null);

    const response = await middleware(makeRequest('/'));

    expect(response.status).not.toBe(307);
  });

  it('does not redirect and lets /maintenance pass through under maintenance', async () => {
    process.env.GLOBAL_CONFIG = 'connection_string';
    mockGet.mockResolvedValue(true);

    const response = await middleware(makeRequest('/maintenance'));

    expect(response.status).toBe(200);
  });

  it('does not redirect static assets under maintenance', async () => {
    process.env.GLOBAL_CONFIG = 'connection_string';
    mockGet.mockResolvedValue(true);

    const response = await middleware(
      makeRequest('/_next/static/css/main.css')
    );

    expect(response.status).toBe(200);
  });

  it('returns 503 Service Unavailable for API routes under maintenance and includes X-Maintenance-Mode header', async () => {
    process.env.GLOBAL_CONFIG = 'connection_string';
    mockGet.mockResolvedValue(true);

    const response = await middleware(makeRequest('/api/mentors'));

    expect(response.status).toBe(503);
    expect(response.headers.get('X-Maintenance-Mode')).toBe('1');
    const body = await response.json();
    expect(body.error).toContain('Service Unavailable');
  });

  it('redirects /maintenance to / when maintenance mode is disabled', async () => {
    process.env.GLOBAL_CONFIG = 'connection_string';
    mockGet.mockResolvedValue(false);

    const response = await middleware(makeRequest('/maintenance'));

    expect(response.status).toBe(307);
    expect(response.headers.get('location')).toBe('https://example.com/');
  });

  it('redirects to /maintenance when local MAINTENANCE_MODE environment variable is set to true', async () => {
    delete process.env.GLOBAL_CONFIG;
    delete process.env.EDGE_CONFIG;
    process.env.MAINTENANCE_MODE = 'true';

    const response = await middleware(makeRequest('/'));

    expect(response.status).toBe(307);
    expect(response.headers.get('location')).toContain('/maintenance');
  });

  it('redirects to /maintenance when local NEXT_PUBLIC_MAINTENANCE_MODE environment variable is set to true', async () => {
    delete process.env.GLOBAL_CONFIG;
    delete process.env.EDGE_CONFIG;
    process.env.NEXT_PUBLIC_MAINTENANCE_MODE = 'true';

    const response = await middleware(makeRequest('/'));

    expect(response.status).toBe(307);
    expect(response.headers.get('location')).toContain('/maintenance');
  });

  it('does not redirect and lets Sentry tunnel pass through under maintenance', async () => {
    process.env.GLOBAL_CONFIG = 'connection_string';
    mockGet.mockResolvedValue(true);

    const response = await middleware(makeRequest('/monitoring'));

    expect(response.status).toBe(200);
  });

  it('safely falls back, allows traffic and reports failure when Edge Config read fails', async () => {
    process.env.GLOBAL_CONFIG = 'connection_string';
    mockConfigFailure();
    mockGetToken.mockResolvedValue(null);

    const response = await middleware(makeRequest('/'));

    expect(response.status).toBe(200);
    expect(mockCaptureApiFailure).toHaveBeenCalledWith(
      expect.objectContaining({
        endpoint: 'global-config:isInMaintenanceMode',
        method: 'GET',
        status: 0,
        message: 'Network Error',
      })
    );
  });

  it('safely falls back, allows traffic and reports timeout when Edge Config read times out', async () => {
    process.env.GLOBAL_CONFIG = 'connection_string';
    mockConfigTimeout();
    mockGetToken.mockResolvedValue(null);

    const response = await middleware(makeRequest('/'));

    expect(response.status).toBe(200); // Should fall back to false (allows traffic)
    expect(mockCaptureApiFailure).toHaveBeenCalledWith(
      expect.objectContaining({
        endpoint: 'global-config:isInMaintenanceMode',
        method: 'GET',
        status: 0,
        message: expect.stringContaining('Global Config read timed out'),
      })
    );
  });

  it('safely falls back, allows traffic and reports sync error when Edge Config read throws a synchronous error', async () => {
    process.env.GLOBAL_CONFIG = 'connection_string';
    mockConfigSyncError();
    mockGetToken.mockResolvedValue(null);

    const response = await middleware(makeRequest('/'));

    expect(response.status).toBe(200);
    expect(mockCaptureApiFailure).toHaveBeenCalledWith(
      expect.objectContaining({
        endpoint: 'global-config:isInMaintenanceMode',
        method: 'GET',
        status: 0,
        message: 'Sync Connection Error',
      })
    );
  });

  it('allows access to a normal page (e.g. /) without redirecting to /maintenance when Global Config read fails', async () => {
    process.env.GLOBAL_CONFIG = 'connection_string';
    mockConfigFailure();
    mockGetToken.mockResolvedValue(null);

    const response = await middleware(makeRequest('/'));

    expect(response.status).toBe(200);
  });

  it('allows access to a normal page (e.g. /) without redirecting to /maintenance when Global Config read times out', async () => {
    process.env.GLOBAL_CONFIG = 'connection_string';
    mockConfigTimeout();
    mockGetToken.mockResolvedValue(null);

    const response = await middleware(makeRequest('/'));

    expect(response.status).toBe(200);
  });

  it('does not redirect and lets /maintenance pass through when Edge Config read fails', async () => {
    process.env.GLOBAL_CONFIG = 'connection_string';
    mockConfigFailure();

    const response = await middleware(makeRequest('/maintenance'));

    expect(response.status).toBe(200);
  });

  it('does not redirect and lets /maintenance pass through when Edge Config read times out', async () => {
    process.env.GLOBAL_CONFIG = 'connection_string';
    mockConfigTimeout();

    const response = await middleware(makeRequest('/maintenance'));

    expect(response.status).toBe(200);
  });

  it('does not redirect and lets /maintenance pass through when Edge Config read throws a synchronous error', async () => {
    process.env.GLOBAL_CONFIG = 'connection_string';
    mockConfigSyncError();

    const response = await middleware(makeRequest('/maintenance'));

    expect(response.status).toBe(200);
  });

  it('redirects dynamic routes containing dots (like usernames) under maintenance', async () => {
    process.env.GLOBAL_CONFIG = 'connection_string';
    mockGet.mockResolvedValue(true);

    const response = await middleware(makeRequest('/profile/john.doe'));

    expect(response.status).toBe(307);
    expect(response.headers.get('location')).toContain('/maintenance');
  });

  it('allows local environment variable MAINTENANCE_MODE to override Edge Config (when Edge Config is false)', async () => {
    process.env.GLOBAL_CONFIG = 'connection_string';
    mockGet.mockResolvedValue(false);
    process.env.MAINTENANCE_MODE = 'true';

    const response = await middleware(makeRequest('/'));

    expect(response.status).toBe(307);
    expect(response.headers.get('location')).toContain('/maintenance');
  });

  it('allows local environment variable NEXT_PUBLIC_MAINTENANCE_MODE to override Edge Config (when Edge Config is false)', async () => {
    process.env.GLOBAL_CONFIG = 'connection_string';
    mockGet.mockResolvedValue(false);
    process.env.NEXT_PUBLIC_MAINTENANCE_MODE = 'true';

    const response = await middleware(makeRequest('/'));

    expect(response.status).toBe(307);
    expect(response.headers.get('location')).toContain('/maintenance');
  });

  it('does not redirect static assets in public root directory (e.g. /favicon.ico, /assets/logo.svg)', async () => {
    process.env.GLOBAL_CONFIG = 'connection_string';
    mockGet.mockResolvedValue(true);

    const responseFavicon = await middleware(makeRequest('/favicon.ico'));
    expect(responseFavicon.status).toBe(200);

    const responseLogo = await middleware(makeRequest('/assets/logo.svg'));
    expect(responseLogo.status).toBe(200);
  });

  it('does not bypass maintenance or authentication checks for API endpoints with static file extensions (e.g., /api/users/avatar.jpg)', async () => {
    process.env.GLOBAL_CONFIG = 'connection_string';
    mockGet.mockResolvedValue(true);

    const response = await middleware(makeRequest('/api/users/avatar.jpg'));

    // Should return 503 since it is an API route under maintenance, and NOT bypassed as an asset
    expect(response.status).toBe(503);
    expect(response.headers.get('X-Maintenance-Mode')).toBe('1');
    const body = await response.json();
    expect(body.error).toContain('Service Unavailable');
  });

  it('does not bypass maintenance or authentication checks for dynamic routes with static file extensions (e.g., /profile/john.js)', async () => {
    process.env.GLOBAL_CONFIG = 'connection_string';
    mockGet.mockResolvedValue(true);

    const response = await middleware(makeRequest('/profile/john.js'));

    // Should redirect to /maintenance since it is a dynamic route under maintenance, and NOT bypassed as an asset
    expect(response.status).toBe(307);
    expect(response.headers.get('location')).toContain('/maintenance');
  });

  it('does not bypass maintenance or authentication checks for /profile/<name>.svg files after removing profile SVG bypass (e.g., /profile/graphic-design.svg)', async () => {
    process.env.GLOBAL_CONFIG = 'connection_string';
    mockGet.mockResolvedValue(true);

    const response = await middleware(
      makeRequest('/profile/graphic-design.svg')
    );

    // Should redirect to /maintenance since it is under maintenance, and NOT bypassed as an asset
    expect(response.status).toBe(307);
    expect(response.headers.get('location')).toContain('/maintenance');
  });

  it('redirects and sets bypass cookie when correct bypass query param is provided', async () => {
    process.env.MAINTENANCE_BYPASS_TOKEN = 'test-secret-bypass';
    process.env.MAINTENANCE_MODE = 'true';

    const req = new NextRequest(
      'https://example.com/some-page?bypass=test-secret-bypass'
    );
    const response = await middleware(req);

    // Should redirect to clean URL without the query param
    expect(response.status).toBe(307);
    expect(response.headers.get('location')).toBe(
      'https://example.com/some-page'
    );

    // Cookie should be set with correct value and options
    const cookie = response.cookies.get('maintenance_bypass');
    expect(cookie).toBeDefined();
    expect(cookie?.value).toBe('test-secret-bypass');

    // Verify detailed cookie properties
    expect(cookie?.httpOnly).toBe(true);
    expect(cookie?.sameSite).toBe('lax');
    expect(cookie?.path).toBe('/');
    expect(cookie?.maxAge).toBe(7200);
  });

  it('redirects and correctly preserves other query parameters (including multi-value/array params) when cleaning up bypass parameter', async () => {
    process.env.MAINTENANCE_BYPASS_TOKEN = 'test-secret-bypass';
    process.env.MAINTENANCE_MODE = 'true';

    const req = new NextRequest(
      'https://example.com/some-page?bypass=test-secret-bypass&foo=bar&category=A&category=B'
    );
    const response = await middleware(req);

    // Should redirect to clean URL, preserving other parameters (including duplicate/array parameters)
    expect(response.status).toBe(307);
    expect(response.headers.get('location')).toBe(
      'https://example.com/some-page?foo=bar&category=A&category=B'
    );
  });

  it('does not bypass maintenance when bypass token is empty/not configured', async () => {
    delete process.env.MAINTENANCE_BYPASS_TOKEN;
    process.env.MAINTENANCE_MODE = 'true';

    const req = new NextRequest(
      'https://example.com/some-page?bypass=something'
    );
    const response = await middleware(req);

    // Should redirect to /maintenance since token is not configured
    expect(response.status).toBe(307);
    expect(response.headers.get('location')).toContain('/maintenance');
  });

  it('does not bypass maintenance when incorrect query token is provided', async () => {
    process.env.MAINTENANCE_BYPASS_TOKEN = 'test-secret-bypass';
    process.env.MAINTENANCE_MODE = 'true';

    const req = new NextRequest(
      'https://example.com/some-page?bypass=wrong-token'
    );
    const response = await middleware(req);

    // Should redirect to /maintenance since token is incorrect
    expect(response.status).toBe(307);
    expect(response.headers.get('location')).toContain('/maintenance');
  });

  it('bypasses maintenance check and proceeds to session/auth checks when a valid bypass cookie is present', async () => {
    process.env.MAINTENANCE_BYPASS_TOKEN = 'test-secret-bypass';
    process.env.MAINTENANCE_MODE = 'true';
    mockGetToken.mockResolvedValue(null); // Not logged in

    const req = new NextRequest('https://example.com/reservation/mentee', {
      headers: {
        cookie: 'maintenance_bypass=test-secret-bypass',
      },
    });
    const response = await middleware(req);

    // Should bypass maintenance check, but still run session/auth checks
    // Since /reservation/mentee is a protected route and user is not logged in, it should redirect to signin
    expect(response.status).toBe(307);
    expect(response.headers.get('location')).toContain('/auth/signin');
  });

  it('bypasses maintenance check and allows API routes when a valid bypass cookie is present', async () => {
    process.env.MAINTENANCE_BYPASS_TOKEN = 'test-secret-bypass';
    process.env.MAINTENANCE_MODE = 'true';
    mockGetToken.mockResolvedValue({} as never); // Logged in

    const req = new NextRequest('https://example.com/api/mentors', {
      headers: {
        cookie: 'maintenance_bypass=test-secret-bypass',
      },
    });
    const response = await middleware(req);

    // Should bypass maintenance check and proceed to normal API handler (returns 200/next)
    expect(response.status).toBe(200);
  });

  it('bypasses maintenance check and allows API routes when a valid bypass cookie is present even when Edge Config read times out', async () => {
    process.env.MAINTENANCE_BYPASS_TOKEN = 'test-secret-bypass';
    process.env.GLOBAL_CONFIG = 'connection_string';
    mockGetToken.mockResolvedValue({} as never); // Logged in
    mockConfigTimeout();

    const req = new NextRequest('https://example.com/api/mentors', {
      headers: {
        cookie: 'maintenance_bypass=test-secret-bypass',
      },
    });
    const response = await middleware(req);

    expect(response.status).toBe(200);
  });

  it('bypasses maintenance check and allows API routes when a valid bypass cookie is present even when Edge Config read fails', async () => {
    process.env.MAINTENANCE_BYPASS_TOKEN = 'test-secret-bypass';
    process.env.GLOBAL_CONFIG = 'connection_string';
    mockGetToken.mockResolvedValue({} as never); // Logged in
    mockConfigFailure();

    const req = new NextRequest('https://example.com/api/mentors', {
      headers: {
        cookie: 'maintenance_bypass=test-secret-bypass',
      },
    });
    const response = await middleware(req);

    expect(response.status).toBe(200);
  });

  it('does not bypass maintenance check when bypass cookie is incorrect', async () => {
    process.env.MAINTENANCE_BYPASS_TOKEN = 'test-secret-bypass';
    process.env.MAINTENANCE_MODE = 'true';

    const req = new NextRequest('https://example.com/some-page', {
      headers: {
        cookie: 'maintenance_bypass=wrong-cookie-value',
      },
    });
    const response = await middleware(req);

    // Should redirect to /maintenance
    expect(response.status).toBe(307);
    expect(response.headers.get('location')).toContain('/maintenance');
  });

  describe('bypass token rotated via Global Config (no env var override)', () => {
    const mockGetByKey = (values: Record<string, unknown>) => {
      mockGet.mockImplementation((key: string) =>
        Promise.resolve(values[key] ?? null)
      );
    };

    it('redirects and sets bypass cookie when the query param matches the Global Config token', async () => {
      delete process.env.MAINTENANCE_BYPASS_TOKEN;
      process.env.GLOBAL_CONFIG = 'connection_string';
      mockGetByKey({
        isInMaintenanceMode: true,
        maintenanceBypassToken: 'rotated-token',
      });

      const req = new NextRequest(
        'https://example.com/some-page?bypass=rotated-token'
      );
      const response = await middleware(req);

      expect(response.status).toBe(307);
      expect(response.headers.get('location')).toBe(
        'https://example.com/some-page'
      );
      expect(response.cookies.get('maintenance_bypass')?.value).toBe(
        'rotated-token'
      );
    });

    it('bypasses maintenance when the cookie matches the Global Config token', async () => {
      delete process.env.MAINTENANCE_BYPASS_TOKEN;
      process.env.GLOBAL_CONFIG = 'connection_string';
      mockGetByKey({
        isInMaintenanceMode: true,
        maintenanceBypassToken: 'rotated-token',
      });
      mockGetToken.mockResolvedValue({} as never);

      const req = new NextRequest('https://example.com/api/mentors', {
        headers: { cookie: 'maintenance_bypass=rotated-token' },
      });
      const response = await middleware(req);

      expect(response.status).toBe(200);
    });

    it('does not bypass when the cookie no longer matches after the Global Config token was rotated', async () => {
      delete process.env.MAINTENANCE_BYPASS_TOKEN;
      process.env.GLOBAL_CONFIG = 'connection_string';
      mockGetByKey({
        isInMaintenanceMode: true,
        maintenanceBypassToken: 'new-rotated-token',
      });

      const req = new NextRequest('https://example.com/some-page', {
        headers: { cookie: 'maintenance_bypass=old-token' },
      });
      const response = await middleware(req);

      expect(response.status).toBe(307);
      expect(response.headers.get('location')).toContain('/maintenance');
    });

    it('fails closed (no bypass) when the Global Config bypass token read fails', async () => {
      delete process.env.MAINTENANCE_BYPASS_TOKEN;
      process.env.GLOBAL_CONFIG = 'connection_string';
      mockGet.mockImplementation((key: string) => {
        if (key === 'isInMaintenanceMode') return Promise.resolve(true);
        if (key === 'maintenanceBypassToken')
          return Promise.reject(new Error('Network error'));
        return Promise.resolve(null);
      });

      const req = new NextRequest('https://example.com/some-page', {
        headers: { cookie: 'maintenance_bypass=rotated-token' },
      });
      const response = await middleware(req);

      expect(response.status).toBe(307);
      expect(response.headers.get('location')).toContain('/maintenance');
    });

    it('does not call Global Config for the bypass token when no bypass param or cookie is present', async () => {
      delete process.env.MAINTENANCE_BYPASS_TOKEN;
      process.env.GLOBAL_CONFIG = 'connection_string';
      mockGetByKey({ isInMaintenanceMode: true });

      await middleware(makeRequest('/some-page'));

      expect(mockGet).not.toHaveBeenCalledWith('maintenanceBypassToken');
    });
  });

  it('allows traffic to normal pages and redirects /maintenance to / when Global/Edge Config is not configured', async () => {
    delete process.env.GLOBAL_CONFIG;
    delete process.env.EDGE_CONFIG;
    mockGetToken.mockResolvedValue(null);

    // Access normal page should be allowed (returns 200)
    const responseNormal = await middleware(makeRequest('/'));
    expect(responseNormal.status).toBe(200);

    // Access maintenance page should redirect to / (returns 307)
    const responseMaintenance = await middleware(makeRequest('/maintenance'));
    expect(responseMaintenance.status).toBe(307);
    expect(responseMaintenance.headers.get('location')).toBe(
      'https://example.com/'
    );
  });

  it('honors a signed __e2e_maintenance cookie for maintenance mode and bypass token when NEXTAUTH_SECRET is set', async () => {
    process.env.NEXTAUTH_SECRET = 'test-secret';
    mockDecode.mockResolvedValue({
      maintenanceMode: true,
      bypassToken: 'e2e-bypass-token',
    } as never);

    const blockedReq = new NextRequest('https://example.com/about', {
      headers: { cookie: '__e2e_maintenance=signed-jwe' },
    });
    const blockedRes = await middleware(blockedReq);
    expect(blockedRes.status).toBe(307);
    expect(blockedRes.headers.get('location')).toContain('/maintenance');

    const bypassReq = new NextRequest(
      'https://example.com/about?bypass=e2e-bypass-token',
      {
        headers: { cookie: '__e2e_maintenance=signed-jwe' },
      }
    );
    const bypassRes = await middleware(bypassReq);
    expect(bypassRes.status).toBe(307);
    expect(bypassRes.headers.get('location')).toBe('https://example.com/about');
    expect(bypassRes.cookies.get('maintenance_bypass')?.value).toBe(
      'e2e-bypass-token'
    );
  });

  it('ignores __e2e_maintenance cookie overrides when NEXT_PUBLIC_SENTRY_ENV is production while allowing staging', async () => {
    const prevSentryEnv = process.env.NEXT_PUBLIC_SENTRY_ENV;
    process.env.NEXTAUTH_SECRET = 'test-secret';
    try {
      mockDecode.mockResolvedValue({
        maintenanceMode: true,
        bypassToken: 'e2e-bypass-token',
      } as never);

      process.env.NEXT_PUBLIC_SENTRY_ENV = 'production';
      const req1 = new NextRequest('https://example.com/about', {
        headers: { cookie: '__e2e_maintenance=signed-jwe' },
      });
      const res1 = await middleware(req1);
      expect(res1.status).toBe(200);
      expect(mockDecode).not.toHaveBeenCalled();
    } finally {
      if (prevSentryEnv === undefined) {
        delete process.env.NEXT_PUBLIC_SENTRY_ENV;
      } else {
        process.env.NEXT_PUBLIC_SENTRY_ENV = prevSentryEnv;
      }
    }
  });
});

describe('middleware public routes', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mockGet.mockResolvedValue(false);
    delete process.env.GLOBAL_CONFIG;
    delete process.env.EDGE_CONFIG;
    delete process.env.MAINTENANCE_MODE;
    delete process.env.NEXT_PUBLIC_MAINTENANCE_MODE;
  });

  it('allows unauthenticated access to /api/announcement without redirecting', async () => {
    mockGetToken.mockResolvedValue(null);

    const response = await middleware(makeRequest('/api/announcement'));

    // Should not redirect to sign-in page (NextResponse.next() returns a 200)
    expect(response.status).toBe(200);
  });

  it.each(['/about', '/privacy', '/terms'])(
    'allows unauthenticated access to public static route %s without redirecting',
    async (routePath) => {
      mockGetToken.mockResolvedValue(null);

      const response = await middleware(makeRequest(routePath));

      expect(response.status).toBe(200);
      expect(response.headers.get('location')).toBeNull();
    }
  );

  it('redirects unauthenticated users to signin for protected api routes', async () => {
    mockGetToken.mockResolvedValue(null);

    const response = await middleware(
      makeRequest('/api/protected-route-example')
    );

    expect(response.status).toBe(307);
    expect(response.headers.get('location')).toContain('/auth/signin');
    expect(response.headers.get('location')).not.toContain('callbackUrl=');
  });

  it('preserves full pathname and query parameters in callbackUrl when redirecting unauthenticated users from History deep links (#733)', async () => {
    mockGetToken.mockResolvedValue(null);

    const response = await middleware(
      makeRequest('/reservation/mentee?tab=history&reservationId=101')
    );

    expect(response.status).toBe(307);
    const location = response.headers.get('location');
    expect(location).not.toBeNull();
    const redirectUrl = new URL(location!);
    expect(redirectUrl.pathname).toBe('/auth/signin');
    expect(redirectUrl.searchParams.get('callbackUrl')).toBe(
      '/reservation/mentee?tab=history&reservationId=101'
    );
  });

  it.each([
    '/_next/static/css/main.css',
    '/assets/logo.svg',
    '/favicon.ico',
    '/monitoring',
    '/api/auth/session',
    '/api/auth/callback/credentials',
  ])(
    'short-circuits %s before invoking getToken() (#878)',
    async (shortCircuitPath) => {
      const response = await middleware(makeRequest(shortCircuitPath));

      expect(response.status).toBe(200);
      expect(mockGetToken).not.toHaveBeenCalled();
    }
  );

  it('treats /profile/card as a protected route and redirects visitors to /auth/signin with callbackUrl (#878)', async () => {
    mockGetToken.mockResolvedValue(null);

    const response = await middleware(makeRequest('/profile/card'));

    expect(response.status).toBe(307);
    const redirectUrl = new URL(response.headers.get('location')!);
    expect(redirectUrl.pathname).toBe('/auth/signin');
    expect(redirectUrl.searchParams.get('callbackUrl')).toBe('/profile/card');
  });

  it('delegates onboarding and role gate decisions to evaluateMiddlewareGate (#878)', async () => {
    mockGetToken.mockResolvedValue(
      fromPartial({ id: '77', onBoarding: false, isMentor: false })
    );

    const signInRes = await middleware(makeRequest('/auth/signin'));
    expect(signInRes.status).toBe(307);
    expect(new URL(signInRes.headers.get('location')!).pathname).toBe(
      '/auth/onboarding'
    );

    const onboardingRes = await middleware(makeRequest('/auth/onboarding'));
    expect(onboardingRes.status).toBe(200);
    expect(onboardingRes.cookies.get(SESSION_HINT_COOKIE)?.value).toBe('0|77');

    // #969: Mentee (id=77, onBoarding=false) clicking 成為導師 (/profile/77/edit?mentor-onboarding=true) lands on edit screen (200), NOT /auth/onboarding!
    const ownBecomeMentorRes = await middleware(
      makeRequest('/profile/77/edit?mentor-onboarding=true')
    );
    expect(ownBecomeMentorRes.status).toBe(200);

    // Non-owner pageUserId (id=888 != 77) with onBoarding=false is still redirected to /auth/onboarding
    const otherBecomeMentorRes = await middleware(
      makeRequest('/profile/888/edit?mentor-onboarding=true')
    );
    expect(otherBecomeMentorRes.status).toBe(307);
    expect(
      new URL(otherBecomeMentorRes.headers.get('location')!).pathname
    ).toBe('/auth/onboarding');

    mockGetToken.mockResolvedValue(
      fromPartial({ id: '78', onBoarding: true, isMentor: false })
    );

    const menteeOnMentorRes = await middleware(
      makeRequest('/reservation/mentor')
    );
    expect(menteeOnMentorRes.status).toBe(307);
    expect(new URL(menteeOnMentorRes.headers.get('location')!).pathname).toBe(
      '/reservation/mentee'
    );

    mockGetToken.mockResolvedValue(
      fromPartial({ id: '79', onBoarding: true, isMentor: true })
    );

    const mentorRes = await middleware(makeRequest('/reservation/mentor'));
    expect(mentorRes.status).toBe(200);
    expect(mentorRes.cookies.get(SESSION_HINT_COOKIE)?.value).toBe('1|79');
  });

  it.each([
    { path: '/auth/signin', method: 'GET' },
    { path: '/auth/signin', method: 'POST' },
    { path: '/auth/signup', method: 'GET' },
    { path: '/about', method: 'GET' },
  ])(
    'scrubs next-auth.session-token, __Secure-next-auth.session-token, and session-hint on $method $path when token has RefreshTokenError (#895)',
    async ({ path, method }) => {
      mockGetToken.mockResolvedValue(
        fromPartial({
          id: '88',
          onBoarding: true,
          isMentor: true,
          error: 'RefreshTokenError',
        })
      );

      const req = new NextRequest(`https://example.com${path}`, {
        method,
        headers: {
          cookie: [
            'next-auth.session-token=stale-jwe',
            '__Secure-next-auth.session-token=stale-secure-jwe',
            `${SESSION_HINT_COOKIE}=1%7C88`,
          ].join('; '),
        },
      });

      const response = await middleware(req);

      expect(response.status).toBe(200);
      expect(response.headers.get('location')).toBeNull();

      const setCookieHeader = response.headers.get('set-cookie') ?? '';
      expect(setCookieHeader).toContain('next-auth.session-token=;');
      expect(setCookieHeader).toContain('__Secure-next-auth.session-token=;');
      // Browsers ignore any change to a `__Secure-` cookie without `Secure`,
      // so the broken session stayed on HTTPS sites (#1068).
      const secureCookie = response.headers
        .getSetCookie()
        .find((value) => value.startsWith('__Secure-next-auth.session-token='));
      expect(secureCookie).toMatch(/;\s*Secure/i);
      expect(secureCookie).toMatch(/Path=\/(;|$)/i);
      expect(secureCookie).toMatch(/Expires=Thu, 01 Jan 1970|Max-Age=0/i);
      expect(setCookieHeader).toContain(`${SESSION_HINT_COOKIE}=;`);
    }
  );
});

describe('middleware favorites feature-flag gate (#913)', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mockGet.mockResolvedValue(false as never);
  });

  afterEach(() => {
    vi.unstubAllEnvs();
  });

  it('redirects unauthenticated and authenticated requests on /favorites and /favorites/* to FIND_MENTOR_HREF before calling getToken() when favorites flag is disabled', async () => {
    vi.stubEnv('NEXT_PUBLIC_ENABLE_FAVORITES', 'false');

    for (const targetPath of ['/favorites', '/favorites/subpath']) {
      const res = await middleware(makeRequest(targetPath));
      expect(res.status).toBe(307);
      expect(res.headers.get('location')).toBe(
        'https://example.com/mentor-pool'
      );
      expect(mockGetToken).not.toHaveBeenCalled();
      expect(mockDecode).not.toHaveBeenCalled();
    }
  });

  it('still prioritizes /maintenance redirect over disabled /favorites gate during maintenance mode', async () => {
    vi.stubEnv('NEXT_PUBLIC_ENABLE_FAVORITES', 'false');
    vi.stubEnv('MAINTENANCE_MODE', 'true');

    const res = await middleware(makeRequest('/favorites'));
    expect(res.status).toBe(307);
    expect(res.headers.get('location')).toBe('https://example.com/maintenance');
  });
});

describe('middleware last-login analytics cookie (xt_luid)', () => {
  const ORIGINAL_FLAG = process.env.ANALYTICS_LAST_LOGIN_COOKIE_ENABLED;

  function makeCookieRequest(pathname: string, cookies: string): NextRequest {
    return new NextRequest(`https://example.com${pathname}`, {
      headers: cookies ? { cookie: cookies } : undefined,
    });
  }

  beforeEach(() => {
    vi.clearAllMocks();
    vi.useFakeTimers();
    vi.setSystemTime(new Date(1_800_000_000 * 1000));
    delete process.env.ANALYTICS_LAST_LOGIN_COOKIE_ENABLED;
  });

  afterEach(() => {
    vi.useRealTimers();
    if (ORIGINAL_FLAG === undefined) {
      delete process.env.ANALYTICS_LAST_LOGIN_COOKIE_ENABLED;
    } else {
      process.env.ANALYTICS_LAST_LOGIN_COOKIE_ENABLED = ORIGINAL_FLAG;
    }
  });

  it('writes the cookie for an authenticated user (numeric id) and marks the response private', async () => {
    mockGetToken.mockResolvedValue({ id: 999998, isMentor: false } as never);

    const response = await middleware(makeCookieRequest('/', ''));

    const cookie = response.cookies.get(LAST_LOGIN_COOKIE);
    expect(cookie?.value).toBe('v1.999998.1800000000.1800000000');
    expect(cookie?.maxAge).toBe(LAST_LOGIN_COOKIE_MAX_AGE_SECONDS);
    expect(cookie?.httpOnly).toBe(false);
    expect(cookie?.sameSite).toBe('lax');
    expect(cookie?.path).toBe('/');
    expect(cookie?.domain).toBeUndefined();
    expect(response.headers.get('Cache-Control')).toBe('private, no-store');
  });

  it('does not rewrite a fresh cookie for the same user (keeps responses cacheable)', async () => {
    mockGetToken.mockResolvedValue({ id: '999998', isMentor: false } as never);

    const response = await middleware(
      makeCookieRequest(
        '/',
        `${LAST_LOGIN_COOKIE}=v1.999998.1799990000.1799990000`
      )
    );

    expect(response.cookies.get(LAST_LOGIN_COOKIE)).toBeUndefined();
    expect(response.headers.get('Cache-Control')).not.toBe('private, no-store');
  });

  it('overwrites the cookie when a different user logs in', async () => {
    mockGetToken.mockResolvedValue({ id: '123456', isMentor: false } as never);

    const response = await middleware(
      makeCookieRequest(
        '/',
        `${LAST_LOGIN_COOKIE}=v1.999998.1799990000.1799990000`
      )
    );

    expect(response.cookies.get(LAST_LOGIN_COOKIE)?.value).toBe(
      'v1.123456.1800000000.1800000000'
    );
  });

  it('keeps the cookie for a guest (logout / expired session does not clear it)', async () => {
    mockGetToken.mockResolvedValue(null);

    const response = await middleware(
      makeCookieRequest(
        '/',
        `${LAST_LOGIN_COOKIE}=v1.999998.1799990000.1799990000`
      )
    );

    expect(response.cookies.get(LAST_LOGIN_COOKIE)).toBeUndefined();
  });

  it('keeps the cookie when the token has a RefreshTokenError and does not write a new one', async () => {
    mockGetToken.mockResolvedValue({
      id: '123456',
      error: 'RefreshTokenError',
    } as never);

    const response = await middleware(
      makeCookieRequest(
        '/reservation/mentee',
        `${LAST_LOGIN_COOKIE}=v1.999998.1799990000.1799990000`
      )
    );

    expect(response.status).toBe(307);
    expect(response.cookies.get(LAST_LOGIN_COOKIE)).toBeUndefined();
  });

  it('also writes the cookie on redirect responses for an authenticated user', async () => {
    mockGetToken.mockResolvedValue({
      id: '999998',
      isMentor: false,
      onBoarding: false,
    } as never);

    const response = await middleware(
      makeCookieRequest('/reservation/mentee', '')
    );

    expect(response.status).toBe(307);
    expect(response.cookies.get(LAST_LOGIN_COOKIE)?.value).toBe(
      'v1.999998.1800000000.1800000000'
    );
    expect(response.headers.get('Cache-Control')).toBe('private, no-store');
  });

  it('kill switch: stops writing and deletes an existing cookie', async () => {
    process.env.ANALYTICS_LAST_LOGIN_COOKIE_ENABLED = 'false';
    mockGetToken.mockResolvedValue({ id: '999998', isMentor: false } as never);

    const fresh = await middleware(makeCookieRequest('/', ''));
    expect(fresh.cookies.get(LAST_LOGIN_COOKIE)).toBeUndefined();

    const existing = await middleware(
      makeCookieRequest(
        '/',
        `${LAST_LOGIN_COOKIE}=v1.999998.1799990000.1799990000`
      )
    );
    expect(existing.cookies.get(LAST_LOGIN_COOKIE)?.value).toBe('');
    // Deletion must target the same host-only Path=/ cookie that was written.
    const setCookie = existing.headers.get('set-cookie') ?? '';
    expect(setCookie).toMatch(/xt_luid=;/);
    expect(setCookie).toMatch(/Path=\//i);
    expect(setCookie).not.toMatch(/Domain=/i);
    // A response carrying any xt_luid Set-Cookie (including the deletion)
    // must never be stored by a shared cache.
    expect(existing.headers.get('cache-control')).toBe('private, no-store');
  });

  it('kill switch also deletes the cookie on redirect responses', async () => {
    process.env.ANALYTICS_LAST_LOGIN_COOKIE_ENABLED = 'off';
    mockGetToken.mockResolvedValue({
      id: '999998',
      isMentor: false,
      onBoarding: false,
    } as never);

    const response = await middleware(
      makeCookieRequest(
        '/reservation/mentee',
        `${LAST_LOGIN_COOKIE}=v1.999998.1799990000.1799990000`
      )
    );

    expect(response.status).toBe(307);
    expect(response.cookies.get(LAST_LOGIN_COOKIE)?.value).toBe('');
    expect(response.headers.get('cache-control')).toBe('private, no-store');
  });

  it('does not throw on a tampered cookie with future timestamps', async () => {
    mockGetToken.mockResolvedValue({ id: '999998', isMentor: false } as never);

    await expect(
      middleware(
        makeCookieRequest(
          '/',
          `${LAST_LOGIN_COOKIE}=v1.999998.999999999999.999999999999`
        )
      )
    ).resolves.toBeDefined();
  });

  it('does not touch the cookie on NextAuth API routes', async () => {
    mockGetToken.mockResolvedValue({ id: '999998', isMentor: false } as never);

    const response = await middleware(
      makeCookieRequest('/api/auth/session', '')
    );

    expect(response.cookies.get(LAST_LOGIN_COOKIE)).toBeUndefined();
  });
});
