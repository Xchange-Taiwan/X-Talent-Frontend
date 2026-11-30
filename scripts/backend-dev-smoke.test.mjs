// @vitest-environment node
import { describe, expect, it, vi } from 'vitest';

import {
  DEFAULT_DEV_API_URL,
  formatSmokeSummary,
  markdownCell,
  normalizeApiBaseUrl,
  normalizeBackendSha,
  runSmokeChecks,
  SMOKE_CHECKS,
} from './backend-dev-smoke.mjs';

const okEnvelope = (data) => ({ code: '0', msg: 'ok', data });

const VALID_BODIES = {
  countries: okEnvelope({ TWN: 'Taiwan', CAN: 'Canada' }),
  'tag-catalog': okEnvelope({
    language: 'zh_TW',
    catalogs: {
      skill: { kind: 'skill', groups: [{ subject_group: 'x', leaves: [] }] },
    },
  }),
  mentors: okEnvelope({ mentors: [], next_id: null }),
};

const checkByName = (name) => SMOKE_CHECKS.find((c) => c.name === name);

function jsonResponse(status, body) {
  return {
    ok: status >= 200 && status < 300,
    status,
    text: async () =>
      typeof body === 'string' ? body : JSON.stringify(body ?? null),
  };
}

describe('normalizeBackendSha', () => {
  it('accepts 7-40 character hex SHAs and lowercases them', () => {
    expect(normalizeBackendSha('ABCDEF1')).toBe('abcdef1');
    const full = 'a'.repeat(40);
    expect(normalizeBackendSha(` ${full} `)).toBe(full);
  });

  it('returns null when no SHA was provided (manual run)', () => {
    expect(normalizeBackendSha('')).toBeNull();
    expect(normalizeBackendSha(undefined)).toBeNull();
    expect(normalizeBackendSha('   ')).toBeNull();
  });

  it.each([
    ['too short', 'abc123'],
    ['too long', 'a'.repeat(41)],
    ['non-hex', 'zzzzzzz'],
    ['shell injection', 'abcdef1; rm -rf /'],
    ['markdown/newline injection', 'abcdef1\n## pwned'],
    ['command substitution', '$(whoami)'],
  ])('rejects %s input', (_label, value) => {
    expect(() => normalizeBackendSha(value)).toThrow(/backend_sha/);
  });
});

describe('normalizeApiBaseUrl', () => {
  it('falls back to the dev BFF API URL', () => {
    expect(normalizeApiBaseUrl('')).toBe(DEFAULT_DEV_API_URL);
    expect(normalizeApiBaseUrl(undefined)).toBe(DEFAULT_DEV_API_URL);
  });

  it('strips trailing slashes from https URLs', () => {
    expect(normalizeApiBaseUrl('https://api.example.com/dev/api/')).toBe(
      'https://api.example.com/dev/api'
    );
  });

  it('rejects non-https or malformed URLs', () => {
    expect(() => normalizeApiBaseUrl('http://api.example.com')).toThrow(
      /https/
    );
    expect(() => normalizeApiBaseUrl('not a url')).toThrow(/https/);
  });
});

describe('SMOKE_CHECKS response-shape validation', () => {
  it('only issues side-effect-free GET requests against public endpoints', () => {
    expect(SMOKE_CHECKS.length).toBeGreaterThanOrEqual(3);
    for (const check of SMOKE_CHECKS) {
      expect(check.path.startsWith('/v1/')).toBe(true);
      expect(check.path).not.toMatch(/\{|\}/);
    }
  });

  it.each(Object.keys(VALID_BODIES))('accepts a valid %s body', (name) => {
    expect(checkByName(name).validate(VALID_BODIES[name])).toEqual([]);
  });

  it('rejects a non-success envelope', () => {
    const problems = checkByName('countries').validate({
      code: '50000',
      msg: 'boom',
      data: null,
    });
    expect(problems.join(' ')).toMatch(/code/);
  });

  it('rejects an empty countries map', () => {
    expect(checkByName('countries').validate(okEnvelope({}))).not.toEqual([]);
  });

  it('rejects a tag catalog without groups', () => {
    expect(
      checkByName('tag-catalog').validate(okEnvelope({ catalogs: {} }))
    ).not.toEqual([]);
  });

  it('rejects mentors payload without a mentors array', () => {
    expect(
      checkByName('mentors').validate(okEnvelope({ mentors: 'nope' }))
    ).not.toEqual([]);
  });

  it('rejects non-object bodies', () => {
    for (const check of SMOKE_CHECKS) {
      expect(check.validate(null)).not.toEqual([]);
      expect(check.validate([])).not.toEqual([]);
    }
  });
});

describe('runSmokeChecks', () => {
  it('passes when every endpoint returns 200 with the expected shape', async () => {
    const fetchImpl = vi.fn(async (url, init) => {
      expect(init.method).toBe('GET');
      const check = SMOKE_CHECKS.find((c) => url.endsWith(c.path));
      return jsonResponse(200, VALID_BODIES[check.name]);
    });

    const results = await runSmokeChecks({
      baseUrl: 'https://api.example.com/dev/api',
      fetchImpl,
    });

    expect(fetchImpl).toHaveBeenCalledTimes(SMOKE_CHECKS.length);
    expect(results.every((r) => r.ok)).toBe(true);
    expect(results[0].url).toBe(
      `https://api.example.com/dev/api${SMOKE_CHECKS[0].path}`
    );
  });

  it('reports non-200 status, invalid JSON, and network errors as failures', async () => {
    const fetchImpl = vi
      .fn()
      .mockResolvedValueOnce(jsonResponse(500, { detail: 'boom' }))
      .mockResolvedValueOnce(jsonResponse(200, '<html>oops</html>'))
      .mockRejectedValueOnce(new Error('ECONNRESET'));

    const results = await runSmokeChecks({
      baseUrl: 'https://api.example.com',
      fetchImpl,
      checks: SMOKE_CHECKS.slice(0, 3),
    });

    expect(results.map((r) => r.ok)).toEqual([false, false, false]);
    expect(results[0].error).toMatch(/HTTP 500/);
    expect(results[1].error).toMatch(/JSON/);
    expect(results[2].error).toMatch(/ECONNRESET/);
  });
});

describe('markdownCell', () => {
  it('escapes backslashes, pipes, and backticks and flattens newlines', () => {
    expect(markdownCell('a\\|b`c\r\nd')).toBe('a\\\\\\|b\\`c d');
    expect(markdownCell(undefined)).toBe('');
  });
});

describe('formatSmokeSummary', () => {
  it('renders the SHA, per-endpoint results, and links', () => {
    const md = formatSmokeSummary({
      backendSha: 'abcdef1',
      baseUrl: 'https://api.example.com',
      results: [
        {
          name: 'countries',
          url: 'https://api.example.com/v1/users/en_US/countries',
          status: 200,
          ok: true,
          durationMs: 12,
        },
        {
          name: 'mentors',
          url: 'https://api.example.com/v1/mentors?limit=1',
          status: 502,
          ok: false,
          error: 'HTTP 502',
          durationMs: 30,
        },
      ],
    });

    expect(md).toContain('X-Talent-Backend/commit/abcdef1');
    expect(md).toMatch(/countries.*200/);
    expect(md).toMatch(/mentors.*502.*HTTP 502/);
    expect(md).toMatch(/1\/2 passed/);
  });

  it('handles manual runs without a backend SHA', () => {
    const md = formatSmokeSummary({
      backendSha: null,
      baseUrl: 'https://api.example.com',
      results: [],
    });
    expect(md).toMatch(/not provided/);
  });
});
