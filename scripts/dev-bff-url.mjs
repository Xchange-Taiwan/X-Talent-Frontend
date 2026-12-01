/**
 * Single source of truth for where CI scripts reach the dev BFF.
 *
 * The repo secret/variable `BFF_OPENAPI_URL` points at the spec, for example
 * `https://<id>.execute-api.<region>.amazonaws.com/dev/openapi.json`; the REST
 * API is served under `/api` next to it. Both the OpenAPI types check and the
 * scripts below derive their target from that one setting, so they can never
 * silently test two different backends.
 */
export const DEFAULT_DEV_API_URL =
  'https://8br2lpf3ll.execute-api.ap-northeast-1.amazonaws.com/dev/api';

/**
 * @param {unknown} openApiUrl value of `BFF_OPENAPI_URL`
 * @returns {string | null} the BFF API base URL, or null when not configured
 */
export function apiBaseUrlFromOpenApiUrl(openApiUrl) {
  const raw = String(openApiUrl ?? '').trim();
  if (raw === '') return null;
  const derived = raw.replace(/\/openapi\.json$/, '');
  return derived.endsWith('/api')
    ? derived
    : `${derived.replace(/\/+$/, '')}/api`;
}
