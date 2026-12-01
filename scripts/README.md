# scripts/

## generate-types.mjs

Reads `BFF_OPENAPI_URL` from `.env` / `.env.development.local` and generates `src/types/api.ts`.

### Setup

Add to your `.env.development.local`:

```
BFF_OPENAPI_URL=<BFF openapi.json URL>
```

### How to update types

```bash
pnpm generate:types
```

Commit the updated `src/types/api.ts` whenever the BFF schema changes.

## generate-school-list.mjs

Reads `scripts/data/moe-university-directory.json` (Ministry of Education 大專校院名錄 open data) and generates `src/components/profile/edit/educationSection/schoolData.ts` — the school list behind the education section's "學校名稱" combobox.

Only the latest academic year in the dataset is used: a school is included if and only if it appears in that year's rows, under whatever name it's listed under that year (a rename shows up automatically; a closed school drops out automatically).

The upstream feed carries ~13 academic years of history (1900+ rows), but only the latest year is ever used. To keep the repo from re-accumulating that history every time someone refreshes the data, `pnpm generate:schools` also prunes the committed `scripts/data/moe-university-directory.json` down to just the latest year's rows as a side effect — the checked-in file is always a single-year snapshot, not the full historical feed.

### How to update the school list

1. Re-download the (full, multi-year) source data over `scripts/data/moe-university-directory.json`:
   ```bash
   curl -o scripts/data/moe-university-directory.json https://stats.moe.gov.tw/files/opendata/u1_new.json
   ```
2. Regenerate and commit the result — this both rewrites `schoolData.ts` and prunes the source data file back down to the latest year:
   ```bash
   pnpm generate:schools
   ```

`pnpm generate:schools:check` fails if the committed `schoolData.ts` has drifted from the committed source data (e.g. someone hand-edited it). It does not re-check the pruning step, since `--check` is read-only by design.

## generate-tokens.mjs

Synchronizes Tailwind / CSS theme design tokens (`pnpm generate:tokens` / `pnpm generate:tokens:check`).

## check-bundle-budget.mjs

Computes real gzipped Next.js 16 App Router client chunk sizes from `.next` manifests and enforces shared-base and route-exclusive budgets (`node scripts/check-bundle-budget.mjs`).

## check-security-audit.mjs & check-staged-secrets.mjs

Fail-closed `pnpm audit --json` vulnerability gate and pre-commit / CI credential pattern scanner.

## check-ci-paths.mjs & run-related-tests.mjs

Classifies PR diff paths for CI fast-pass gating and runs `vitest related` on modified files during local `.husky/pre-push`.

## backend-dev-smoke.mjs (backend dev deploy receiver)

`.github/workflows/backend-dev-deployed.yml` runs when X-Talent-Backend `deploy-dev.yml` finishes a dev deploy and sends a `repository_dispatch` event `backend-dev-deployed` with `client_payload.backend_sha` (X-Talent-Tracker #893). It validates the SHA (7-40 hex chars), reuses `openapi-types-check.yml` (via `workflow_call`) to compare `src/types/api.ts` with the dev BFF spec, and runs this script's read-only GET smoke (`/v1/users/en_US/countries`, `/v1/users/zh_TW/tags/catalog`, `/v1/mentors?limit=1`). The smoke's API base is derived from the same `BFF_OPENAPI_URL` secret/variable that the OpenAPI check uses (`scripts/dev-bff-url.mjs`), so both checks always hit the same dev BFF. Nothing signs in or writes to dev. The backend needs the `FRONTEND_DISPATCH_TOKEN` secret: a fine-grained PAT limited to X-Talent-Frontend with **Contents: Read and write**. Run it manually with `gh workflow run backend-dev-deployed.yml -f backend_sha=<sha>`.

## verify-deployment-boundaries.mjs

Post-deploy boundary verification for Staging and Production (verifies zero `.map` files in static output, non-redirect `200` status on public routes, Google OAuth `redirect_uri` origin match, and Feature Flag summary).
