// @vitest-environment node
import { spawnSync } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import {
  DEFAULT_DEV_API_URL,
  formatSmokeSummary,
  main,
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
  it('renders per-endpoint results and links, leaving the SHA to the summary job', () => {
    const md = formatSmokeSummary({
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

    expect(md).not.toMatch(/Backend SHA/);
    expect(md).toMatch(/countries.*200/);
    expect(md).toMatch(/mentors.*502.*HTTP 502/);
    expect(md).toMatch(/1\/2 passed/);
  });
});

describe('main (CLI entry point)', () => {
  let dir;
  let outputFile;
  let summaryFile;
  const log = () => {};
  const read = (file) =>
    fs.existsSync(file) ? fs.readFileSync(file, 'utf8') : null;
  const githubEnv = (extra) => ({
    GITHUB_OUTPUT: outputFile,
    GITHUB_STEP_SUMMARY: summaryFile,
    ...extra,
  });
  const okFetch = async (url) => {
    const check = SMOKE_CHECKS.find((c) => url.endsWith(c.path));
    return jsonResponse(200, VALID_BODIES[check.name]);
  };

  beforeEach(() => {
    dir = fs.mkdtempSync(path.join(os.tmpdir(), 'backend-dev-smoke-'));
    outputFile = path.join(dir, 'output');
    summaryFile = path.join(dir, 'summary');
  });

  afterEach(() => {
    fs.rmSync(dir, { recursive: true, force: true });
  });

  it('--validate-sha writes the lowercased SHA to GITHUB_OUTPUT and exits 0', async () => {
    const code = await main({
      argv: ['--validate-sha'],
      env: githubEnv({ BACKEND_SHA: 'ABCDEF1' }),
      log,
    });
    expect(code).toBe(0);
    expect(read(outputFile)).toBe('backend_sha=abcdef1\n');
  });

  it('--validate-sha writes an empty SHA for manual runs without one', async () => {
    const code = await main({
      argv: ['--validate-sha'],
      env: githubEnv({}),
      log,
    });
    expect(code).toBe(0);
    expect(read(outputFile)).toBe('backend_sha=\n');
  });

  it.each([['abcdef1\n## pwned'], ['$(whoami)']])(
    '--validate-sha rejects %j without writing GITHUB_OUTPUT',
    async (value) => {
      await expect(
        main({
          argv: ['--validate-sha'],
          env: githubEnv({ BACKEND_SHA: value }),
          log,
        })
      ).rejects.toThrow(/backend_sha/);
      expect(read(outputFile)).toBeNull();
    }
  );

  it('exits 0 and writes a passing summary when every check passes', async () => {
    const fetchImpl = vi.fn(okFetch);
    const code = await main({
      env: githubEnv({
        BFF_OPENAPI_URL: 'https://api.example.com/dev/openapi.json',
      }),
      fetchImpl,
      log,
    });
    expect(code).toBe(0);
    expect(fetchImpl.mock.calls[0][0]).toBe(
      `https://api.example.com/dev/api${SMOKE_CHECKS[0].path}`
    );
    expect(read(summaryFile)).toMatch(
      new RegExp(`${SMOKE_CHECKS.length}/${SMOKE_CHECKS.length} passed`)
    );
  });

  it('falls back to the default dev API URL when BFF_OPENAPI_URL is unset', async () => {
    const fetchImpl = vi.fn(okFetch);
    await main({ env: githubEnv({}), fetchImpl, log });
    expect(fetchImpl.mock.calls[0][0].startsWith(DEFAULT_DEV_API_URL)).toBe(
      true
    );
  });

  it('exits 1 when any check fails', async () => {
    const fetchImpl = vi
      .fn(okFetch)
      .mockResolvedValueOnce(jsonResponse(502, { detail: 'bad gateway' }));
    const code = await main({ env: githubEnv({}), fetchImpl, log });
    expect(code).toBe(1);
    expect(read(summaryFile)).toMatch(/FAIL: HTTP 502/);
  });

  it('rejects a non-https BFF_OPENAPI_URL before calling the network', async () => {
    const fetchImpl = vi.fn(okFetch);
    await expect(
      main({
        env: githubEnv({
          BFF_OPENAPI_URL: 'http://api.example.com/dev/openapi.json',
        }),
        fetchImpl,
        log,
      })
    ).rejects.toThrow(/https/);
    expect(fetchImpl).not.toHaveBeenCalled();
  });

  it('the CLI exits 1 with an ::error:: annotation on an invalid SHA', () => {
    const script = fileURLToPath(
      new URL('./backend-dev-smoke.mjs', import.meta.url)
    );
    const res = spawnSync(process.execPath, [script, '--validate-sha'], {
      env: {
        ...process.env,
        BACKEND_SHA: 'abcdef1; rm -rf /',
        GITHUB_OUTPUT: outputFile,
      },
      encoding: 'utf8',
    });
    expect(res.status).toBe(1);
    expect(res.stderr).toMatch(/::error::Invalid backend_sha/);
    expect(read(outputFile)).toBeNull();
  });
});

describe('backend-dev-deployed workflow guards', () => {
  const repoRoot = fileURLToPath(new URL('..', import.meta.url));
  const readWorkflow = (name) =>
    fs
      .readFileSync(path.join(repoRoot, '.github', 'workflows', name), 'utf8')
      .replace(/\r\n/g, '\n');
  const receiver = readWorkflow('backend-dev-deployed.yml');
  const openapi = readWorkflow('openapi-types-check.yml');

  /** Shell bodies of every `run:` step (single-line and block scalars). */
  function runBlocks(yaml) {
    const lines = yaml.split('\n');
    const blocks = [];
    lines.forEach((line, i) => {
      const m = line.match(/^(\s*)(?:- )?run:\s*(.*)$/);
      if (!m) return;
      if (!/^[|>]/.test(m[2])) {
        blocks.push(m[2]);
        return;
      }
      const indent = m[1].length;
      const body = [];
      for (let j = i + 1; j < lines.length; j += 1) {
        const next = lines[j];
        if (next.trim() !== '' && next.search(/\S/) <= indent) break;
        body.push(next);
      }
      blocks.push(body.join('\n'));
    });
    return blocks;
  }

  it('never interpolates expressions into shell steps (untrusted payload goes through env)', () => {
    const blocks = runBlocks(receiver);
    expect(blocks.length).toBeGreaterThan(0);
    for (const body of blocks) expect(body).not.toContain('${{');

    const payloadLines = receiver
      .split('\n')
      .filter(
        (l) =>
          /client_payload|inputs\.backend_sha/.test(l) &&
          !l.trim().startsWith('#')
      );
    expect(payloadLines).toEqual([
      '          BACKEND_SHA: ${{ github.event.client_payload.backend_sha || inputs.backend_sha }}',
    ]);
  });

  it('runs read-only with no persisted checkout credentials', () => {
    expect(receiver).toMatch(/^permissions:\n {2}contents: read$/m);
    const checkouts = receiver.match(/uses: actions\/checkout@/g) ?? [];
    const noCreds = receiver.match(/persist-credentials: false/g) ?? [];
    expect(checkouts.length).toBeGreaterThan(0);
    expect(noCreds.length).toBe(checkouts.length);
  });

  it('cancels whole runs per ref, with the same scope as the called OpenAPI job', () => {
    // The called workflow groups by `${{ github.workflow }}-<ref>` with
    // cancel-in-progress, which ignores the event type. If the outer group
    // split by event, a manual run and a dispatch would cancel only each
    // other's OpenAPI job and report a false failure.
    expect(receiver).toMatch(
      /^concurrency:\n {2}group: backend-dev-deployed-\$\{\{ github\.ref \}\}\n {2}cancel-in-progress: true$/m
    );
    expect(openapi).toMatch(
      /^ {2}group: \$\{\{ github\.workflow \}\}-\$\{\{ github\.event\.pull_request\.number \|\| github\.ref \}\}$/m
    );
  });

  it('points the smoke at the same BFF setting as the OpenAPI check', () => {
    const setting = '${{ secrets.BFF_OPENAPI_URL || vars.BFF_OPENAPI_URL }}';
    expect(receiver).toContain(`BFF_OPENAPI_URL: ${setting}`);
    expect(openapi).toContain(`DEV_OPENAPI_URL: ${setting}`);
  });

  it('keeps the OpenAPI check on pull_request and only skips docs-only detection when called', () => {
    expect(openapi).toMatch(/^on:\n {2}pull_request:/m);
    expect(openapi).toMatch(/^ {2}workflow_call:$/m);
    expect(openapi).toMatch(
      /id: paths\n(?:\s*#.*\n)*\s*if: github\.event_name == 'pull_request'\n/
    );
    expect(receiver).toContain(
      'uses: ./.github/workflows/openapi-types-check.yml'
    );
  });
});
