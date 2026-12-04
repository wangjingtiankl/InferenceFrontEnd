---
doc-type: archive
status: point-in-time
archived-from: docs/adr/0310-reserved-deployment-detail-preserves-lifecycle-and-money-semantics.md
source-status: accepted
source-date: 2026-11-28
source-body-sha256: 7242d4213df39047d0a00364dfae41d22cd90e99cd7012690e6c2dac6e6c491a
---

# Frontend ADR-0310: Reserved deployment detail preserves lifecycle and money semantics

## Context

The detail route coordinates org guarding, deployment and timeline reads, reserved renewal, terminal release, durable failure facts, and server-provided endpoint links. Tests pin the refusal, release, and hard-delete fallback contracts.

## Decision

All hooks run before the org guard can block rendering. Only a detail 404 opens the durable failure fallback; auth and server failures keep their own meaning. Renewal is compare-and-swap on the observed reservedUntil and a no-measurement refusal is a non-retryable verdict while the endpoint keeps serving. Release is terminal and tier 3, with reversal copy determined by the row state rather than a console-computed amount. Promise and price views omit machines, and endpoint URLs allow only http(s).

## Consequences

Stale renewal views must refetch on 409 instead of double-extending, failed rows must not offer release, no undo may be implied, durable failure explanations must survive row deletion, unsafe URL schemes must degrade to inert text, and lifecycle and polling-status displays must remain distinct.

## Source comments

Line numbers and verbatim comments refer to the pre-cleanup tree at

`005d5f7ae46e25cffee9bc90bdc0f65b28ff82e5`.

### `src/pages/deployment-detail-failure.test.tsx:1`, `src/pages/deployment-detail-failure.test.tsx:2`, `src/pages/deployment-detail-failure.test.tsx:3`

```text
// gh #303 — a deployment row can be hard-deleted while its durable failure
// fact survives. The detail route must fall back to GET /deployments/:id/failure
// on 404, so the console can still explain why that deployment failed.
```

### `src/pages/deployment-detail-release.test.tsx:6`, `src/pages/deployment-detail-release.test.tsx:7`, `src/pages/deployment-detail-release.test.tsx:8`, `src/pages/deployment-detail-release.test.tsx:9`, `src/pages/deployment-detail-release.test.tsx:10`, `src/pages/deployment-detail-release.test.tsx:28`, `src/pages/deployment-detail-release.test.tsx:34`, `src/pages/deployment-detail-release.test.tsx:123`

```text
// What the page owes: the control exists, it is TIER 3 (a typed RELEASE — an
// undo the platform cannot perform would be a lie), and the money sentence
// follows ADR-0065 on the row's own state: a window deleted before delivery
// reverses, one whose endpoint served does not, and a metered row is told
// nothing about windows it never bought.
// Keys are marked («key») so an assertion names the copy the console picked.
// The key factory stays real — the page builds its query keys with it.
/** React tracks the input value itself — type through the native setter. */
```

### `src/pages/deployment-detail-renew.test.tsx:1`, `src/pages/deployment-detail-renew.test.tsx:2`, `src/pages/deployment-detail-renew.test.tsx:3`, `src/pages/deployment-detail-renew.test.tsx:7`, `src/pages/deployment-detail-renew.test.tsx:8`, `src/pages/deployment-detail-renew.test.tsx:10`, `src/pages/deployment-detail-renew.test.tsx:11`, `src/pages/deployment-detail-renew.test.tsx:12`, `src/pages/deployment-detail-renew.test.tsx:53`, `src/pages/deployment-detail-renew.test.tsx:54`, `src/pages/deployment-detail-renew.test.tsx:55`, `src/pages/deployment-detail-renew.test.tsx:56`, `src/pages/deployment-detail-renew.test.tsx:57`, `src/pages/deployment-detail-renew.test.tsx:66`, `src/pages/deployment-detail-renew.test.tsx:172`, `src/pages/deployment-detail-renew.test.tsx:173`, `src/pages/deployment-detail-renew.test.tsx:174`, `src/pages/deployment-detail-renew.test.tsx:175`, `src/pages/deployment-detail-renew.test.tsx:177`, `src/pages/deployment-detail-renew.test.tsx:180`, `src/pages/deployment-detail-renew.test.tsx:181`

```text
// A refused renewal is a VERDICT, not a fault (ADR-0052 ticket #56): the
// platform refused to extend an endpoint whose promised configuration has no
// current measurement, and the endpoint KEEPS SERVING until its window ends.
// worth retrying. It must render the curated sentence instead: the endpoint
// is fine, the renewal is not available right now.
// Rendered through the console's own providers with the resource fetchers
// stubbed at the network seam and i18n marking keys, so the assertion
// targets the copy the console picked for the refusal.
// The real module stays real (the locale store calls initReactI18next);
// only the hook is stubbed to mark keys («key»), so an assertion names the
// copy the console picked for a given key. The mark is not the key itself,
// so the taxonomy reads it as a resolved translation — the same convention
// src/lib/error-taxonomy.test.ts uses.
// The key factory stays real — the page builds its query keys with it.
// The curated copy for that code. The sentence itself belongs to the
// locales (both carry it — src/lib/error-taxonomy.test.ts guards the key);
// what the console owes here is picking this key for this code instead
// of a generic failure message.
// The wire code is a diagnostic, not the tenant's copy.
// The endpoint itself is untouched: it is still serving until its window
// ends, so the detail page keeps showing it.
```

### `src/pages/DeploymentDetail.tsx:46`, `src/pages/DeploymentDetail.tsx:47`, `src/pages/DeploymentDetail.tsx:48`, `src/pages/DeploymentDetail.tsx:49`, `src/pages/DeploymentDetail.tsx:50`, `src/pages/DeploymentDetail.tsx:54`, `src/pages/DeploymentDetail.tsx:57`, `src/pages/DeploymentDetail.tsx:58`, `src/pages/DeploymentDetail.tsx:61`, `src/pages/DeploymentDetail.tsx:62`, `src/pages/DeploymentDetail.tsx:76`, `src/pages/DeploymentDetail.tsx:77`, `src/pages/DeploymentDetail.tsx:86`, `src/pages/DeploymentDetail.tsx:87`, `src/pages/DeploymentDetail.tsx:100`, `src/pages/DeploymentDetail.tsx:101`, `src/pages/DeploymentDetail.tsx:102`, `src/pages/DeploymentDetail.tsx:103`, `src/pages/DeploymentDetail.tsx:112`, `src/pages/DeploymentDetail.tsx:115`, `src/pages/DeploymentDetail.tsx:116`, `src/pages/DeploymentDetail.tsx:127`, `src/pages/DeploymentDetail.tsx:128`, `src/pages/DeploymentDetail.tsx:129`, `src/pages/DeploymentDetail.tsx:144`, `src/pages/DeploymentDetail.tsx:145`, `src/pages/DeploymentDetail.tsx:241`, `src/pages/DeploymentDetail.tsx:242`, `src/pages/DeploymentDetail.tsx:245`, `src/pages/DeploymentDetail.tsx:246`, `src/pages/DeploymentDetail.tsx:247`, `src/pages/DeploymentDetail.tsx:254`, `src/pages/DeploymentDetail.tsx:255`, `src/pages/DeploymentDetail.tsx:256`, `src/pages/DeploymentDetail.tsx:257`, `src/pages/DeploymentDetail.tsx:264`, `src/pages/DeploymentDetail.tsx:265`, `src/pages/DeploymentDetail.tsx:266`, `src/pages/DeploymentDetail.tsx:269`, `src/pages/DeploymentDetail.tsx:270`, `src/pages/DeploymentDetail.tsx:271`, `src/pages/DeploymentDetail.tsx:441`, `src/pages/DeploymentDetail.tsx:482`, `src/pages/DeploymentDetail.tsx:528`

```text
// Hook-order safety: useOrgGuard runs unconditionally and its node renders
// only after ALL hooks below — a deep link arriving before the org store
// rehydrates used to short-circuit past useOrgMutation, and the hook count
// grew on the next render ("Rendered more hooks than during the previous
// render", caught by RouteErrorBoundary). Same pattern as ModelDetail.
// Track B renewal state — a renew debits the wallet up front (ConfirmDialog).
// gh #79 — the release dialog. Releasing is terminal, so it sits behind a
// typed token rather than a plain confirm.
// GET /deployments/:id → { deployment } — the peeler's 'deployment' singleton
// (id-guarded) returns the row for both the mock and the real backend.
// The row may be hard-deleted while its durable analytics fact survives. Only
// a detail 404 opens this read face; auth/server failures keep their own error.
// GET /deployments/:id/timeline — event-level bring-up/failure record. Polls on
// the same cadence while the deployment is in a non-terminal state.
// The tier table of a bought package (ADR-0052): what each window costs
// and whether it can be opened right now. It names a duration, a price and
// an availability — never the machine behind it. Only a prepaid reserved
// endpoint has one (the endpoint answers 409 on anything else).
// A window the platform will not open is not offered for renewal.
// Track B renew is CAS on reservedUntil — pass the observed expiry so a
// stale view answers 409 (refetch) instead of silently double-extending.
// The taxonomy owns the copy: a renewal refused for lack of
// measurement (ADR-0052 #56) is a VERDICT, not a fault, and it says
// so — no retry, the endpoint keeps serving until its window ends.
// One prefix invalidates everything the row feeds: the detail, the
// timeline and the list it drops out of.
// gh #278 — the warming wait, resolved once by the view layer. Null off the
// warming states and when the slice has no measurement, so nothing renders.
// formatApiError-style "code: message" from the timeline failure record, when
// present — except the ADR-0045 dead-upstream-link code, which renders the
// remediation copy (fix the repo on ModelScope or re-import) instead.
// ADR-0052 / #47: the row is a purchase PROMISE — the declared spec the
// quote was solved for, not a machine. A package bought before the promise
// contract carries none and is labelled 历史包 instead of getting an
// invented promise.
// REACT-URL-001 (security spec): endpointUrl is server data that becomes a
// navigation target — only http(s) may render as a link; any other scheme
// (javascript:, data:, …) degrades to inert muted text at the same spot.
// Poll-status pill — deliberately NOT a second state display: the badge in
// the header is the deployment lifecycle, this pill only says whether the
// 5s poll loop is live. Copy + tooltip keep the two apart (#8 dogfood note).
/* gh #79 — the release path. A `failed` row has nothing left to
                  release (that is what a release turns the row into), so the
                  control is not offered there. */
/* What the renewal will debit — the tier price of the chosen
                    window, quoted by the platform (preview ≡ bill). */
/* gh #79 — tier 3: what a release takes away cannot be given back. The
          money sentence follows ADR-0065 and the row's OWN state — a reserved
          endpoint deleted before delivery has its window reversed, one that
          already served does not. The console states the platform's rule; it
          quotes no amount, because the reversal is the platform's to compute. */
```
