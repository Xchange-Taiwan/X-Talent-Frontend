import { fromPartial } from '@total-typescript/shoehorn';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { googleCallback } from '@/actions/auth';
import {
  type MentorExperience,
  resolveMentorExperienceLinks,
} from '@/lib/auth/bffAuth';

import authOptions, {
  jwtCallback,
  REFRESH_SKEW_SECONDS,
  sessionCallback,
} from './auth.config';

// Cookie Mocking
interface CookieOptions {
  maxAge?: number;
  [key: string]: unknown;
}

interface MockCookie {
  name: string;
  value: string;
  maxAge?: number;
  [key: string]: unknown;
}

const cookieJar = new Map<string, MockCookie>();

vi.mock('next/headers', () => ({
  cookies: () =>
    Promise.resolve({
      get: (name: string) => cookieJar.get(name),
      set: (name: string, value: string, options?: CookieOptions) => {
        cookieJar.set(name, { name, value, ...options });
      },
      delete: (name: string) => {
        cookieJar.delete(name);
      },
    }),
}));

// Helper to create valid-looking JWT for decodeJwtExp
function createMockJwt(exp: number): string {
  const header = Buffer.from(
    JSON.stringify({ alg: 'HS256', typ: 'JWT' })
  ).toString('base64');
  const payload = Buffer.from(JSON.stringify({ exp }))
    .toString('base64')
    .replace(/=/g, '');
  return `${header}.${payload}.signature`;
}

describe('auth.config', () => {
  const mockFetch = vi.fn();

  beforeEach(() => {
    vi.stubGlobal('fetch', mockFetch);
    cookieJar.clear();
    vi.clearAllMocks();
  });

  afterEach(() => {
    vi.unstubAllGlobals();
  });

  describe('REFRESH_SKEW_SECONDS', () => {
    it('should be set to 300 seconds', () => {
      expect(REFRESH_SKEW_SECONDS).toBe(300);
    });
  });

  describe('resolveMentorExperienceLinks', () => {
    it('should return empty array if experiences is undefined, null, or empty', () => {
      expect(resolveMentorExperienceLinks(undefined)).toEqual([]);
      expect(resolveMentorExperienceLinks(null)).toEqual([]);
      expect(resolveMentorExperienceLinks([])).toEqual([]);
    });

    it('should filter out non-LINK experiences', () => {
      const experiences: MentorExperience[] = [
        {
          category: 'WORK',
          mentor_experiences_metadata: {
            data: [
              { platform: 'LinkedIn', url: 'https://linkedin.com/in/test' },
            ],
          },
        },
      ];
      expect(resolveMentorExperienceLinks(experiences)).toEqual([]);
    });

    it('should extract experiences with category LINK', () => {
      const experiences: MentorExperience[] = [
        {
          category: 'LINK',
          mentor_experiences_metadata: {
            data: [
              { platform: 'LinkedIn', url: 'https://linkedin.com/in/test' },
            ],
          },
        },
      ];
      expect(resolveMentorExperienceLinks(experiences)).toEqual([
        { platform: 'LinkedIn', url: 'https://linkedin.com/in/test' },
      ]);
    });

    it('should handle missing mentor_experiences_metadata or data safely', () => {
      const experiences: MentorExperience[] = [
        {
          category: 'LINK',
        },
        {
          category: 'LINK',
          mentor_experiences_metadata: {},
        },
      ];
      expect(resolveMentorExperienceLinks(experiences)).toEqual([]);
    });

    it('should filter out links with empty or falsy url using Shoehorn', () => {
      const experiences: MentorExperience[] = [
        fromPartial({
          category: 'LINK',
          mentor_experiences_metadata: {
            data: [
              { platform: 'LinkedIn', url: '' },
              { platform: 'GitHub', url: 'https://github.com/test' },
              fromPartial({ platform: 'Medium', url: undefined }),
            ],
          },
        }),
      ];
      expect(resolveMentorExperienceLinks(experiences)).toEqual([
        { platform: 'GitHub', url: 'https://github.com/test' },
      ]);
    });

    it('should filter out unsafe URLs', () => {
      const experiences: MentorExperience[] = [
        fromPartial({
          category: 'LINK',
          mentor_experiences_metadata: {
            data: [
              { platform: 'LinkedIn', url: 'https://linkedin.com/in/test' },
              { platform: 'Evil', url: 'javascript:alert(1)' },
            ],
          },
        }),
      ];
      expect(resolveMentorExperienceLinks(experiences)).toEqual([
        { platform: 'LinkedIn', url: 'https://linkedin.com/in/test' },
      ]);
    });

    it('should flatMap multiple LINK experiences', () => {
      const experiences: MentorExperience[] = [
        {
          category: 'LINK',
          mentor_experiences_metadata: {
            data: [
              { platform: 'LinkedIn', url: 'https://linkedin.com/in/test' },
            ],
          },
        },
        {
          category: 'LINK',
          mentor_experiences_metadata: {
            data: [{ platform: 'GitHub', url: 'https://github.com/test' }],
          },
        },
      ];
      expect(resolveMentorExperienceLinks(experiences)).toEqual([
        { platform: 'LinkedIn', url: 'https://linkedin.com/in/test' },
        { platform: 'GitHub', url: 'https://github.com/test' },
      ]);
    });

    it('should safely handle non-object, null, or primitive values in metadata data array', () => {
      const experiences: MentorExperience[] = [
        fromPartial({
          category: 'LINK',
          mentor_experiences_metadata: {
            data: [
              null,
              undefined,
              'not-an-object',
              123,
              { platform: 'GitHub', url: 'https://github.com/test' },
            ],
          },
        }),
      ];
      expect(resolveMentorExperienceLinks(experiences)).toEqual([
        { platform: 'GitHub', url: 'https://github.com/test' },
      ]);
    });

    it('should filter out links with missing or invalid platform property', () => {
      const experiences: MentorExperience[] = [
        fromPartial({
          category: 'LINK',
          mentor_experiences_metadata: {
            data: [
              fromPartial({ url: 'https://github.com/test' }), // missing platform
              fromPartial({ platform: 123, url: 'https://github.com/test' }), // platform not a string
              { platform: 'GitHub', url: 'https://github.com/test' }, // correct
            ],
          },
        }),
      ];
      expect(resolveMentorExperienceLinks(experiences)).toEqual([
        { platform: 'GitHub', url: 'https://github.com/test' },
      ]);
    });
  });

  describe('jwtCallback', () => {
    it('returns token with user details if user is present on initial sign in', async () => {
      const token = { name: 'existing' };
      const user = { id: 'user-1', name: 'new-user' };
      const account = {
        provider: 'google',
        providerAccountId: 'google-123',
        type: 'oauth' as const,
      };

      const result = await jwtCallback!(
        fromPartial({
          token,
          user,
          account,
          trigger: 'signIn',
        })
      );

      expect(result).toEqual({
        name: 'new-user',
        id: 'user-1',
        provider: 'google',
      });
    });

    it('returns updated token if trigger is update and session has user', async () => {
      const token = { name: 'old-name' };
      const session = { user: { name: 'new-name' } };

      const result = await jwtCallback!(
        fromPartial({
          token,
          trigger: 'update',
          session,
        })
      );

      expect(result).toEqual({
        name: 'new-name',
      });
    });

    describe('client session update allowlist (X-Tracker #1042)', () => {
      const storedToken = {
        id: '9001',
        token: 'bff-token',
        refreshToken: 'bff-refresh',
        email: 'me@example.com',
        provider: 'credentials',
        name: 'Old Name',
        avatar: 'https://cdn.example.com/old.png',
        isMentor: false,
        onBoarding: false,
        jobTitle: 'Engineer',
        company: 'Acme',
        personalLinks: [{ platform: 'linkedin', url: 'https://a.example' }],
        msg: 'kept',
      };

      const update = (user: unknown) =>
        jwtCallback!(
          fromPartial({
            token: { ...storedToken },
            trigger: 'update',
            session: { user },
          })
        );

      it.each([
        ['id', '7777'],
        ['token', 'x'],
        ['refreshToken', 'y'],
        ['email', 'other@example.com'],
        ['provider', 'custom-google-token'],
        ['error', 'RefreshTokenError'],
        ['sub', '7777'],
        ['exp', 9999999999],
        ['unknownKey', 'x'],
      ])('ignores %s sent by the browser', async (key, value) => {
        expect(await update({ [key]: value })).toEqual(storedToken);
      });

      it('applies every field a profile save sends and keeps the identity', async () => {
        const allowed = {
          name: 'New Name',
          avatar: 'https://cdn.example.com/new.png',
          avatarUpdatedAt: 1785000000,
          isMentor: true,
          onBoarding: true,
          jobTitle: '',
          company: 'New Co',
          personalLinks: [{ platform: 'github', url: 'https://b.example' }],
        };

        expect(await update({ ...allowed, id: '7777', msg: 'other' })).toEqual({
          ...storedToken,
          ...allowed,
        });
      });

      it('can clear the avatar and the links', async () => {
        expect(await update({ avatar: null, personalLinks: [] })).toEqual({
          ...storedToken,
          avatar: null,
          personalLinks: [],
        });
      });

      it('drops allowed fields with the wrong type', async () => {
        expect(
          await update({
            name: { first: 'x' },
            avatar: 1,
            avatarUpdatedAt: 'now',
            isMentor: 'true',
            onBoarding: 1,
            jobTitle: null,
            company: [],
            personalLinks: [{ platform: 'github' }],
          })
        ).toEqual(storedToken);
      });

      it.each([['a string'], [['a', 'b']], [42]])(
        'leaves the token alone when user is %j',
        async (user) => {
          expect(await update(user)).toEqual(storedToken);
        }
      );
    });

    it('triggers refresh if token is expiring within skew window', async () => {
      const expiringTime = Math.floor(Date.now() / 1000) + 100; // 100s < REFRESH_SKEW_SECONDS (300)
      const mockToken = createMockJwt(expiringTime);

      mockFetch.mockResolvedValueOnce(
        fromPartial<Response>({
          ok: true,
          status: 200,
          headers: new Headers({
            'set-cookie': 'refresh_token=new-refresh-token; Path=/; HttpOnly',
          }),
          json: async () => ({
            data: { auth: { token: 'new-token' } },
          }),
        })
      );

      const token = {
        token: mockToken,
        refreshToken: 'old-refresh-token',
      };

      const result = await jwtCallback!(
        fromPartial({
          token,
        })
      );

      expect(mockFetch).toHaveBeenCalledTimes(1);
      const [calledUrl, calledInit] = mockFetch.mock.calls[0] as [
        string,
        RequestInit,
      ];
      expect(calledUrl).toContain('/v1/auth/token');
      const params = new URLSearchParams(String(calledInit.body));
      expect(params.get('grant_type')).toBe('refresh_token');
      expect(params.get('refresh_token')).toBe('old-refresh-token');
      expect(result).toEqual({
        token: 'new-token',
        refreshToken: 'new-refresh-token',
        error: undefined,
      });
    });

    it('does not trigger refresh if token is outside skew window', async () => {
      const expiringTime = Math.floor(Date.now() / 1000) + 1000; // 1000s > REFRESH_SKEW_SECONDS (300)
      const mockToken = createMockJwt(expiringTime);

      const token = {
        token: mockToken,
        refreshToken: 'old-refresh-token',
      };

      const result = await jwtCallback!(
        fromPartial({
          token,
        })
      );

      expect(mockFetch).not.toHaveBeenCalled();
      expect(result).toEqual(token);
    });

    it('handles refresh token failure and sets RefreshTokenError', async () => {
      const expiringTime = Math.floor(Date.now() / 1000) + 100; // 100s < REFRESH_SKEW_SECONDS (300)
      const mockToken = createMockJwt(expiringTime);

      mockFetch.mockResolvedValueOnce(
        fromPartial<Response>({
          ok: false,
          status: 401,
        })
      );

      const token = {
        token: mockToken,
        refreshToken: 'old-refresh-token-fail',
      };

      const result = await jwtCallback!(
        fromPartial({
          token,
        })
      );

      expect(result).toEqual({
        token: mockToken,
        refreshToken: 'old-refresh-token-fail',
        error: 'RefreshTokenError',
      });
    });

    it('deduplicates concurrent refresh requests using singleFlight so /v1/auth/token is called only once', async () => {
      const expiringTime = Math.floor(Date.now() / 1000) + 100; // expiring soon
      const mockToken = createMockJwt(expiringTime);

      // Introduce a brief delay to simulate overlapping concurrent executions
      mockFetch.mockImplementation(async () => {
        await new Promise((resolve) => setTimeout(resolve, 50));
        return fromPartial<Response>({
          ok: true,
          status: 200,
          headers: new Headers({
            'set-cookie': 'refresh_token=new-refresh-token; Path=/; HttpOnly',
          }),
          json: async () => ({
            data: { auth: { token: 'new-token' } },
          }),
        });
      });

      const token = {
        token: mockToken,
        refreshToken: 'old-refresh-token-concurrent',
      };

      // Concurrent invocation of the jwtCallback
      const [res1, res2] = await Promise.all([
        jwtCallback!(fromPartial({ token })),
        jwtCallback!(fromPartial({ token })),
      ]);

      // Assert that the BFF /v1/auth/token endpoint was invoked exactly once
      expect(mockFetch).toHaveBeenCalledTimes(1);

      // Verify that both concurrent calls returned the same deduplicated token payload
      expect(res1).toEqual({
        token: 'new-token',
        refreshToken: 'new-refresh-token',
        error: undefined,
      });
      expect(res2).toEqual({
        token: 'new-token',
        refreshToken: 'new-refresh-token',
        error: undefined,
      });
    });
  });

  describe('sessionCallback', () => {
    it('sets session user attributes and accessToken from JWT token', async () => {
      const result = await sessionCallback(
        fromPartial({
          session: {
            user: {},
            expires: '',
          },
          token: {
            id: 'user-123',
            name: 'Test User',
            avatar: 'avatar.png',
            avatarUpdatedAt: 12345,
            onBoarding: true,
            isMentor: false,
            jobTitle: 'Developer',
            company: 'Xchange',
            personalLinks: [{ platform: 'web', url: 'https://test.com' }],
            token: 'jwt-access-token',
            provider: 'credentials',
            email: 'user@example.com',
            error: 'RefreshTokenError' as const,
          },
        })
      );

      expect(result.user).toEqual({
        id: 'user-123',
        name: 'Test User',
        avatar: 'avatar.png',
        avatarUpdatedAt: 12345,
        onBoarding: true,
        isMentor: false,
        jobTitle: 'Developer',
        company: 'Xchange',
        personalLinks: [{ platform: 'web', url: 'https://test.com' }],
        msg: undefined,
        provider: 'credentials',
        email: 'user@example.com',
      });

      expect(result.accessToken).toBeUndefined();
      expect(result.error).toBe('RefreshTokenError');

      const healthyResult = await sessionCallback(
        fromPartial({
          session: {
            user: {},
            expires: '2026-12-31T23:59:59.999Z',
          },
          token: {
            id: 'user-123',
            token: 'jwt-access-token',
          },
        })
      );
      expect(healthyResult.accessToken).toBe('jwt-access-token');
      expect(healthyResult.error).toBeUndefined();
    });
  });

  describe('Google OAuth Bridge Cookie Round-trip (Single-use Invariant)', () => {
    it('stores the refresh token via googleCallback, resolves it in custom-google-token provider, and deletes it for single-use security', async () => {
      // 1. Mock the BFF Google callback response
      const mockHeaders = new Headers();
      mockHeaders.set(
        'set-cookie',
        'refresh_token=mock-refresh-token; Path=/; HttpOnly'
      );

      mockFetch.mockResolvedValue({
        ok: true,
        json: async () => ({
          data: {
            auth_type: 'LOGIN',
            auth: { token: 'google-access-token', email: 'user@example.com' },
            user: { user_id: 123, experiences: [] },
          },
        }),
        headers: mockHeaders,
      });

      // 2. Invoke googleCallback (simulating OAuth redirect landing action)
      const callbackResult = await googleCallback('auth-code', 'state-string');
      expect(callbackResult).toBeDefined();

      // Verify that the bridge cookie was successfully set with the correct TTL (60s)
      const bridgeCookie = cookieJar.get('g_oauth_rt');
      expect(bridgeCookie).toBeDefined();
      expect(bridgeCookie!.value).toBe('mock-refresh-token');
      expect(bridgeCookie!.maxAge).toBe(60);

      // 3. Find custom-google-token provider
      const googleProvider = authOptions.providers.find(
        (p) =>
          p.options?.id === 'custom-google-token' ||
          p.id === 'custom-google-token'
      );
      expect(googleProvider).toBeDefined();

      // 4. Call authorize for the first time
      const authorizeResult1 = await googleProvider!.options.authorize(
        {
          token: 'google-access-token',
          email: 'user@example.com',
          user: JSON.stringify({ user_id: 123, experiences: [] }),
        },
        fromPartial({})
      );

      // Verify that the provider reads the refresh token from the bridge cookie
      expect(authorizeResult1).toBeDefined();
      expect(authorizeResult1?.refreshToken).toBe('mock-refresh-token');

      // Verify that the cookie was deleted immediately after reading it
      const cookieAfterAuthorize = cookieJar.get('g_oauth_rt');
      expect(cookieAfterAuthorize).toBeUndefined();

      // 5. Call authorize for a second time (concurrent/subsequent call)
      const authorizeResult2 = await googleProvider!.options.authorize(
        {
          token: 'google-access-token',
          email: 'user@example.com',
          user: JSON.stringify({ user_id: 123, experiences: [] }),
        },
        fromPartial({})
      );

      // Verify that a second read gets no refresh token, proving the single-use contract
      expect(authorizeResult2).toBeDefined();
      expect(authorizeResult2?.refreshToken).toBeUndefined();
    });

    it('prevents concurrent race conditions by ensuring only one concurrent authorize call retrieves the refresh token', async () => {
      // 1. Manually write the cookie in mock store
      cookieJar.set('g_oauth_rt', {
        name: 'g_oauth_rt',
        value: 'concurrent-token',
        maxAge: 60,
      });

      // Find the Google-bridge provider
      const googleProvider = authOptions.providers.find(
        (p) =>
          p.options?.id === 'custom-google-token' ||
          p.id === 'custom-google-token'
      );
      expect(googleProvider).toBeDefined();

      // 2. Concurrently execute multiple authorize calls (Promise.all)
      const [res1, res2] = await Promise.all([
        googleProvider!.options.authorize(
          {
            token: 'google-access-token',
            email: 'user@example.com',
            user: JSON.stringify({ user_id: 123, experiences: [] }),
          },
          fromPartial({})
        ),
        googleProvider!.options.authorize(
          {
            token: 'google-access-token',
            email: 'user@example.com',
            user: JSON.stringify({ user_id: 123, experiences: [] }),
          },
          fromPartial({})
        ),
      ]);

      // 3. Assert that exactly one concurrent call succeeded in retrieving the token, and the other got undefined
      const refreshTokens = [res1?.refreshToken, res2?.refreshToken];
      expect(refreshTokens).toContain('concurrent-token');
      expect(refreshTokens).toContain(undefined);

      // Verify that the cookie is completely deleted afterward
      expect(cookieJar.get('g_oauth_rt')).toBeUndefined();
    });
  });

  describe('SSR_API_URL ?? NEXT_PUBLIC_API_URL resolution & BFF user normalization (#885)', () => {
    const originalSsrUrl = process.env.SSR_API_URL;
    const originalPublicUrl = process.env.NEXT_PUBLIC_API_URL;

    afterEach(() => {
      if (originalSsrUrl === undefined) {
        delete process.env.SSR_API_URL;
      } else {
        process.env.SSR_API_URL = originalSsrUrl;
      }
      if (originalPublicUrl === undefined) {
        delete process.env.NEXT_PUBLIC_API_URL;
      } else {
        process.env.NEXT_PUBLIC_API_URL = originalPublicUrl;
      }
    });

    it('prefers SSR_API_URL over NEXT_PUBLIC_API_URL in credentials authorize and googleCallback', async () => {
      process.env.SSR_API_URL = 'http://internal-bff:8000/api';
      process.env.NEXT_PUBLIC_API_URL = 'https://public-bff.example.com/api';

      const credentialsProvider = authOptions.providers.find(
        (p) => p.id === 'credentials' && p.options?.id !== 'custom-google-token'
      );
      expect(credentialsProvider).toBeDefined();

      mockFetch.mockResolvedValueOnce(
        fromPartial<Response>({
          ok: true,
          headers: new Headers({
            'set-cookie': 'refresh_token=rt_ssr; Path=/; HttpOnly',
          }),
          json: async () => ({
            data: {
              auth: {
                user_id: 301,
                token: 'jwt_ssr',
                email: 'ssr@example.com',
              },
              user: {
                user_id: 301,
                name: 'SSR User',
                onboarding: true,
                is_mentor: false,
                experiences: [],
              },
            },
          }),
        })
      );

      const credUser = await credentialsProvider!.options.authorize(
        { email: 'ssr@example.com', password: 'Password1!' },
        fromPartial({})
      );

      expect(mockFetch).toHaveBeenCalledWith(
        'http://internal-bff:8000/api/v1/auth/login',
        expect.objectContaining({ method: 'POST' })
      );
      expect(credUser).toMatchObject({
        id: '301',
        token: 'jwt_ssr',
        refreshToken: 'rt_ssr',
        email: 'ssr@example.com',
        name: 'SSR User',
        onBoarding: true,
        isMentor: false,
        jobTitle: '',
        company: '',
        personalLinks: [],
      });

      mockFetch.mockResolvedValueOnce(
        fromPartial<Response>({
          ok: true,
          headers: new Headers(),
          json: async () => ({ code: '0', data: null }),
        })
      );

      await googleCallback('oauth_code', 'oauth_state');

      expect(mockFetch).toHaveBeenLastCalledWith(
        'http://internal-bff:8000/api/v2/oauth/google/callback',
        expect.objectContaining({ method: 'POST' })
      );
    });

    it('guards res.ok before parsing JSON and rejects HTTP-200 non-zero BFF envelopes in credentials.authorize (#895)', async () => {
      process.env.SSR_API_URL = 'http://internal-bff:8000/api';

      const credentialsProvider = authOptions.providers.find(
        (p) => p.id === 'credentials' && p.options?.id !== 'custom-google-token'
      );
      expect(credentialsProvider).toBeDefined();

      const jsonSpy = vi.fn().mockRejectedValue(new SyntaxError('HTML 502'));
      mockFetch.mockResolvedValueOnce(
        fromPartial<Response>({
          ok: false,
          status: 502,
          json: jsonSpy,
        })
      );

      const gatewayErrorResult = await credentialsProvider!.options.authorize(
        { email: 'ssr@example.com', password: 'Password1!' },
        fromPartial({})
      );
      expect(gatewayErrorResult).toBeNull();
      expect(jsonSpy).not.toHaveBeenCalled();

      mockFetch.mockResolvedValueOnce(
        fromPartial<Response>({
          ok: true,
          status: 200,
          headers: new Headers(),
          json: async () => ({
            code: '401',
            msg: '帳號或密碼錯誤',
            data: null,
          }),
        })
      );

      const nonZeroEnvelopeResult =
        await credentialsProvider!.options.authorize(
          { email: 'ssr@example.com', password: 'Password1!' },
          fromPartial({})
        );
      expect(nonZeroEnvelopeResult).toBeNull();
    });
  });
});
