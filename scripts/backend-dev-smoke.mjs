#!/usr/bin/env node
/**
 * Read-only smoke check of the dev BFF, run by
 * `.github/workflows/backend-dev-deployed.yml` after the backend announces a
 * dev deploy (`repository_dispatch` event `backend-dev-deployed`).
 *
 * Only public, side-effect-free GET endpoints are called: no sign-in, no
 * account creation, no writes. The full real-API flow patrol lives in a
 * separate workflow (X-Talent-Tracker #894).
 *
 * CLI:
 *   node scripts/backend-dev-smoke.mjs --validate-sha   # validate BACKEND_SHA only
 *   node scripts/backend-dev-smoke.mjs                  # validate + smoke
 *
 * Env: BACKEND_SHA (untrusted payload, --validate-sha only),
 *      BFF_OPENAPI_URL (same setting the OpenAPI types check uses; the API
 *      base is derived from it, see dev-bff-url.mjs),
 *      GITHUB_OUTPUT / GITHUB_STEP_SUMMARY (set by GitHub Actions).
 */
import fs from 'node:fs';
import path from 'node:path';
import { pathToFileURL } from 'node:url';

import {
  apiBaseUrlFromOpenApiUrl,
  DEFAULT_DEV_API_URL,
} from './dev-bff-url.mjs';

export { DEFAULT_DEV_API_URL };

const SHA_PATTERN = /^[0-9a-f]{7,40}$/;

/**
 * @param {unknown} value untrusted `client_payload.backend_sha`
 * @returns {string | null} lowercased SHA, or null when not provided
 */
export function normalizeBackendSha(value) {
  if (value === undefined || value === null) return null;
  const trimmed = String(value).trim().toLowerCase();
  if (trimmed === '') return null;
  if (!SHA_PATTERN.test(trimmed)) {
    throw new Error(
      'Invalid backend_sha: expected a 7-40 character hexadecimal commit SHA.'
    );
  }
  return trimmed;
}

const BASE_URL_ERROR =
  'The dev BFF URL (derived from BFF_OPENAPI_URL) must be an absolute https:// URL.';

export function normalizeApiBaseUrl(value) {
  const raw = String(value ?? '').trim();
  if (raw === '') return DEFAULT_DEV_API_URL;
  let url;
  try {
    url = new URL(raw);
  } catch {
    throw new Error(BASE_URL_ERROR);
  }
  if (url.protocol !== 'https:') {
    throw new Error(BASE_URL_ERROR);
  }
  return raw.replace(/\/+$/, '');
}

const isPlainObject = (v) =>
  v !== null && typeof v === 'object' && !Array.isArray(v);

/** Problems with the BFF `{ code: "0", msg, data }` envelope. */
function envelopeProblems(body) {
  if (!isPlainObject(body)) return ['body is not a JSON object'];
  const problems = [];
  if (String(body.code) !== '0') {
    problems.push(
      `envelope code is ${JSON.stringify(body.code)}, expected "0"`
    );
  }
  if (!isPlainObject(body.data))
    problems.push('envelope data is not an object');
  return problems;
}

function withEnvelope(validateData) {
  return (body) => {
    const problems = envelopeProblems(body);
    return problems.length > 0 ? problems : validateData(body.data);
  };
}

export const SMOKE_CHECKS = Object.freeze([
  {
    name: 'countries',
    path: '/v1/users/en_US/countries',
    validate: withEnvelope((data) => {
      const entries = Object.entries(data);
      if (entries.length === 0) return ['countries map is empty'];
      if (!entries.every(([, label]) => typeof label === 'string')) {
        return ['countries map has non-string labels'];
      }
      return [];
    }),
  },
  {
    name: 'tag-catalog',
    path: '/v1/users/zh_TW/tags/catalog',
    validate: withEnvelope((data) => {
      if (!isPlainObject(data.catalogs)) return ['data.catalogs is missing'];
      const catalogs = Object.values(data.catalogs);
      const hasGroups = catalogs.some(
        (c) =>
          isPlainObject(c) && Array.isArray(c.groups) && c.groups.length > 0
      );
      return hasGroups ? [] : ['no catalog has a non-empty groups array'];
    }),
  },
  {
    name: 'mentors',
    path: '/v1/mentors?limit=1',
    validate: withEnvelope((data) =>
      Array.isArray(data.mentors) ? [] : ['data.mentors is not an array']
    ),
  },
]);

/** @returns {Promise<{ body: unknown } | null>} null when not valid JSON */
async function readJson(res) {
  try {
    return { body: JSON.parse(await res.text()) };
  } catch {
    return null;
  }
}

export async function runSmokeChecks({
  baseUrl,
  fetchImpl = fetch,
  checks = SMOKE_CHECKS,
  timeoutMs = 20000,
}) {
  const results = [];
  for (const check of checks) {
    const url = `${baseUrl}${check.path}`;
    const started = Date.now();
    const result = { name: check.name, url, status: null, ok: false };
    try {
      const res = await fetchImpl(url, {
        method: 'GET',
        headers: { Accept: 'application/json' },
        signal: AbortSignal.timeout(timeoutMs),
      });
      result.status = res.status;
      if (res.status !== 200) {
        result.error = `HTTP ${res.status}`;
      } else {
        const parsed = await readJson(res);
        if (!parsed) {
          result.error = 'response is not valid JSON';
        } else {
          const problems = check.validate(parsed.body);
          if (problems.length > 0) result.error = problems.join('; ');
          else result.ok = true;
        }
      }
    } catch (err) {
      result.error = err?.message || String(err);
    }
    result.durationMs = Date.now() - started;
    results.push(result);
  }
  return results;
}

/** Makes a value safe to place inside a Markdown table cell. */
export const markdownCell = (v) =>
  String(v ?? '')
    .replace(/[\r\n]+/g, ' ')
    .replace(/[\\|`]/g, (ch) => `\\${ch}`);
const cell = markdownCell;

/**
 * Smoke results only; the backend SHA is shown once, by the workflow's
 * `summary` job, which owns the overall run summary.
 */
export function formatSmokeSummary({ baseUrl, results }) {
  const passed = results.filter((r) => r.ok).length;
  const lines = [
    '## Dev BFF read-only API smoke',
    '',
    `- BFF API: \`${cell(baseUrl)}\``,
    `- Result: **${passed}/${results.length} passed**`,
    '',
    '| Check | Status | Time | Result |',
    '| --- | --- | --- | --- |',
    ...results.map(
      (r) =>
        `| [${cell(r.name)}](${r.url}) | ${r.status ?? '-'} | ${r.durationMs ?? '-'} ms | ${
          r.ok ? 'pass' : `FAIL: ${cell(r.error)}`
        } |`
    ),
    '',
  ];
  return lines.join('\n');
}

/**
 * CLI entry point. Returns the process exit code: 0 when the SHA is valid
 * (--validate-sha) or every smoke check passed, 1 when any check failed.
 * Throws on an invalid SHA or base URL (the CLI wrapper exits 1).
 */
export async function main({
  argv = [],
  env = process.env,
  fetchImpl = fetch,
  appendFile = fs.appendFileSync,
  log = console.log,
} = {}) {
  const appendGithubFile = (envKey, content) => {
    if (env[envKey]) appendFile(env[envKey], content);
  };

  if (argv.includes('--validate-sha')) {
    const backendSha = normalizeBackendSha(env.BACKEND_SHA);
    log(`backend_sha: ${backendSha ?? '(not provided)'}`);
    appendGithubFile('GITHUB_OUTPUT', `backend_sha=${backendSha ?? ''}\n`);
    return 0;
  }

  const baseUrl = normalizeApiBaseUrl(
    apiBaseUrlFromOpenApiUrl(env.BFF_OPENAPI_URL)
  );
  const results = await runSmokeChecks({ baseUrl, fetchImpl });
  for (const r of results) {
    log(
      `${r.ok ? 'PASS' : 'FAIL'} ${r.name} ${r.status ?? '-'} ${r.url}${
        r.ok ? '' : ` :: ${r.error}`
      }`
    );
  }
  appendGithubFile(
    'GITHUB_STEP_SUMMARY',
    formatSmokeSummary({ baseUrl, results })
  );
  return results.every((r) => r.ok) ? 0 : 1;
}

const isMain =
  process.argv[1] &&
  import.meta.url === pathToFileURL(path.resolve(process.argv[1])).href;

if (isMain) {
  main({ argv: process.argv.slice(2) })
    .then((code) => process.exit(code))
    .catch((err) => {
      console.error(`::error::${err?.message || err}`);
      process.exit(1);
    });
}
