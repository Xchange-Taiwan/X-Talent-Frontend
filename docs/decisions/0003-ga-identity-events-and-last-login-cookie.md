# ADR 0003: GA4 identity events and last-login analytics cookie

- **Status:** Accepted by the project owner (2026-11-23). Implemented on branch `feat/ga-identity-events-cookie`.
- **Scope:** GA4 event identity only. Clarity, consent UI, the privacy policy, deletion flows, a backend `analytics_id`, and the `auth.config.ts` `trigger === 'update'` trust-boundary fix are **out of scope** and tracked separately.
- **Review:** designed with two independent AI reviewers over several rounds. Where they disagreed with the owner, the owner's decision is recorded below together with the dissent.

## Context

User-level path analysis in BigQuery needs every event to be attributable. Two gaps existed:

1. Event metadata could inject or override `user_id` / `user_role`. Events fired before the session resolved were labelled `user_role: 'guest'`, so a signed-in member reloading a page was briefly counted as a guest.
2. After logout (or session expiry), nothing linked the browser back to the last member. `_ga` (`user_pseudo_id`) usually bridges this in BigQuery, but Safari ITP caps script-written cookies like `_ga` at 7 days.

## Decisions

### D1. GA4 `user_id`: config plus event parameter, composed centrally

`user_id` is set through `gtag('config' | 'set')` in `setAnalyticsUserContext`. While authenticated, `dispatchGa4Event` also attaches it to every event, as before this ADR (#866). This keeps a second path in case a hit is sent without the config-level `uid`.

- It is not attached while loading, as a guest, or after logout. Logout still sends `user_id: null` through config.
- Event metadata cannot set or override it. `sanitizeAnalyticsMetadata` and `dispatchGa4Event` drop `user_id`, `user_role`, `auth_state` and `last_login_user_id` from metadata.
- History: an earlier draft of this ADR removed the event-level copy. The owner reversed that on 2026-12-15, and the reviewer agreed. The new parameters below are additions only.

### D2. `auth_state` on every event

Values are `loading | guest | authenticated`, composed centrally in `dispatchGa4Event`.

- `loading` only exists before the first session resolution after page load. During `loading`, `user_role` is omitted rather than defaulted to `guest`.
- Same-account `useSession().update()` keeps the resolved state.
- Logout, refresh-token errors, and account switches clear it immediately.

The existing 1.5 s first-`page_view` wait is kept. No event queue was added.

### D3. Identity-boundary events

- `logout` is sent before `clearAnalyticsUser()`, so it is still authenticated.
- `session_expired` is sent after clearing, so it does not carry the old identity.

Both are best-effort and never block sign-out.

### D4. Last-login cookie `xt_luid` → event param `last_login_user_id`

The full spec is in `docs/analytics-events.md` §1.1.

- **Writing:**
  - Only middleware writes it, via a server `Set-Cookie` (avoids the ITP 7-day cap).
  - It is written when the user is authenticated with a valid `String(token.id)`.
  - It is rewritten only when the user changes or the cookie is more than 30 days old.
- **Lifetime:** 90 days per write, with an absolute cap of 365 days.
- **Cache safety:** responses carrying the cookie are marked `Cache-Control: private, no-store`.
- **Clearing:**
  - Not on logout or expiry.
  - Overwritten when a different user logs in.
  - Cleared on account deletion: once at teardown start, and again after the `revalidateAfterDelete` server action (its response can re-issue the cookie while the JWT is still valid) and before `signOut`.
- **Kill switch:** the server env var `ANALYTICS_LAST_LOGIN_COOKIE_ENABLED=false` stops writes and deletes existing cookies. A change needs a redeploy; each browser then drops the cookie on its next middleware response that runs the cookie sync. Early returns skip the sync and do not delete it (static bypass, the `?bypass=` maintenance-token redirect, the maintenance API 503, the disabled-favorites redirect). An already-open tab can still send `last_login_user_id` until then.
- **Where the value goes:** it is never fed into GA4 `user_id` and never sent to Clarity. It is not registered as a GA4 custom dimension; it is used in BigQuery only.

### D5. Owner overrides (reviewer dissent recorded)

| Decision                                | Owner's choice                                                                                                                       | Reviewers' position                                                                                                                                                                                           |
| --------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------ | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Enable the cookie in production now     | Enabled. Consent is assumed by default; another engineer is building consent.                                                        | Both reviewers advised keeping it off in production until consent ships. Events already sent to GA cannot be recalled, and the GA User-ID policy's stitching clause applies regardless of the parameter name. |
| Hash `user_id`                          | Not hashed: the raw internal id is sent. A keyed hash needs a new server secret that this team cannot provision on Vercel right now. | A reviewer recommended a keyed HMAC (or a backend random `analytics_id`), because the raw id is re-identifiable.                                                                                              |
| Mask `/profile/{id}` in `page_location` | Not masked: this is the real public URL and the architecture is correct.                                                             | Reviewers noted that, combined with the raw `user_id`, this allows re-identification.                                                                                                                         |

## Known risks (accepted)

- **Public re-identification:** `/profile/{id}` and the unauthenticated backend endpoint `GET /v1/mentors/{user_id}/{language}/profile` map the same id to a name, avatar, job title and company. Anyone with GA/BigQuery access can therefore re-identify `user_id` and `last_login_user_id`.
- **Third-party scripts:** `xt_luid` is `httpOnly: false`, so any script on the origin can read the raw id.
- **Shared devices:** `last_login_user_id` can mis-attribute another person's guest activity. In BigQuery it must stay in the lowest-confidence `cookie_attributed` tier. It applies only when the event has no `user_id` and no later, different `user_id` appears in the same session, and never to signup-flow events.
- **Not for authorization:** the cookie is unsigned and client-writable.
- **Tampering:** because the cookie is client-writable, its id is re-checked with `sanitizeAnalyticsUserId` before being sent, and a future-dated value is replaced by middleware.
- **Lag:** middleware updates the cookie on the next matched request, so the `login` event and the first events after an account switch can still carry the previous user's `last_login_user_id`. Ignore it whenever the event has `user_id`.
- **`session_expired` is a lower bound:** when middleware sees the errored token first, it scrubs the session and the client never fires the event. It also covers only refresh-token failure: a NextAuth session cookie that simply expires after inactivity has no client-observable moment and sends nothing.
- **365-day cap:** it bounds one continuous issue chain. An active user whose cookie expires at the cap gets a new chain on the next authenticated request, so it is a gap, not a permanent stop.
- **Clarity (side effect):** the Clarity `user_role` tag is no longer set on individual events while `auth_state` is `loading`; it is still set when the session resolves.

## Follow-ups (not in this change)

- Register `auth_state` as an event-scoped custom dimension in GA4 Admin.
- In a Vercel preview, verify with two browsers that the ISR route `/profile/[pageUserId]` never serves a cached `Set-Cookie: xt_luid` to another visitor.
- Ship consent and update the privacy policy (team responsibility). Revisit D5 once they exist.
- Backend `analytics_id` / hashing, Clarity logout isolation, and the `trigger === 'update'` JWT fix.
