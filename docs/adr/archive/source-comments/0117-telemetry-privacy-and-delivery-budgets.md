---
doc-type: archive
status: point-in-time
archived-from: docs/adr/0117-telemetry-privacy-and-delivery-budgets.md
source-status: accepted
source-date: 2026-11-28
source-body-sha256: 6fd97bc65b5721de000db1e00a3e61f263f1410a8555c7e6707c4396126fc3f1
---

# Frontend ADR-0117: Telemetry privacy and delivery budgets

## Context

Client reporting transports errors, anonymous funnel steps, and anonymous console page views through an unauthenticated ingest endpoint.

## Decision

Never let reporting throw; strip credentials, query strings, body-derived error text, and invalid org ids; keep separate bounded budgets and dedupe windows; use the appVersion wire key; and mount global capture once with beacon/keepalive fallbacks.

## Consequences

Telemetry cannot leak session or tenant data, error storms cannot suppress ordinary page views, public traffic remains anonymous, unload delivery is best-effort, and reports can be tied to a deploy without destabilizing the UI.

## Source comments

Line numbers and verbatim comments refer to the pre-cleanup tree at

`005d5f7ae46e25cffee9bc90bdc0f65b28ff82e5`.

### `src/lib/report.test.ts:33`, `src/lib/report.test.ts:34`, `src/lib/report.test.ts:35`, `src/lib/report.test.ts:36`, `src/lib/report.test.ts:49`, `src/lib/report.test.ts:50`, `src/lib/report.test.ts:79`, `src/lib/report.test.ts:80`, `src/lib/report.test.ts:81`, `src/lib/report.test.ts:85`, `src/lib/report.test.ts:86`, `src/lib/report.test.ts:280`, `src/lib/report.test.ts:288`, `src/lib/report.test.ts:289`, `src/lib/report.test.ts:319`, `src/lib/report.test.ts:320`, `src/lib/report.test.ts:321`, `src/lib/report.test.ts:339`, `src/lib/report.test.ts:340`, `src/lib/report.test.ts:365`, `src/lib/report.test.ts:370`, `src/lib/report.test.ts:396`, `src/lib/report.test.ts:397`, `src/lib/report.test.ts:400`, `src/lib/report.test.ts:401`, `src/lib/report.test.ts:415`, `src/lib/report.test.ts:418`, `src/lib/report.test.ts:419`, `src/lib/report.test.ts:424`, `src/lib/report.test.ts:451`, `src/lib/report.test.ts:454`, `src/lib/report.test.ts:489`, `src/lib/report.test.ts:490`, `src/lib/report.test.ts:494`

```text
// Whole-payload string content, field by field — the token guard forbids
// raw JSON serialization in src/, and the leak assertion must cover EVERY field
// (message, stack, one level of `extra`, and any future one), not just the
// fields we know carry text today.
// Pin non-mock mode: the ambient local .env may set VITE_MOCK=true for
// mock-backend dev, which would no-op the whole module under test.
// The wire name is appVersion (analytics_client_events.app_version); the
// ingest schema has no buildId key and zod drops unknown fields, so the
// wrong name stored nothing at all — silently, for every report.
// keepalive + no credentials — the beacon survives unload and never
// rides the session cookie.
// display contract (round-1 fix): the raw body stays the user-visible message
// code + status + label only — no body-derived text anywhere in the
// payload (message AND stack: V8 stacks repeat the message on line 1)
// A visitor may well have a stale org in storage (logged in, opened the
// landing page): the funnel measures anonymous traffic, so bolting that
// self-reported tenant onto a marketing beacon must stay deliberate.
// StrictMode double-invokes the mount effect in dev; a dev artifact must
// not land as a second real view.
// A crash loop that saturates the per-window error cap…
// …still lands: a page view is ordinary traffic, not a defect storm.
// The console's route-switch beacon. A client-side navigation produces no HTTP
// request, so without it the backend knows the console's errors but not its pages.
// A console session always has a tenant in storage: the page view still must
// not carry it — the page view measures pages, not tenants.
// The query can carry an orgId and worse — it must not appear anywhere.
// Not an error event: no identity, no error fields — and exactly these six
// fields, so a new one has to be added deliberately.
// A blank or relative path is not sent — the backend 400s a pathless one.
// A crash loop saturates the per-window error cap…
// …a page view is ordinary traffic, not a defect storm.
// The beacon is only as good as where it is mounted: inside the console gate, so
// the public surfaces never produce a page view (the anonymous funnel is their side).
// a doc comment mentioning <Protected> is not the element
```

### `src/lib/report.ts:1`, `src/lib/report.ts:39`, `src/lib/report.ts:40`, `src/lib/report.ts:41`, `src/lib/report.ts:44`, `src/lib/report.ts:45`, `src/lib/report.ts:58`, `src/lib/report.ts:59`, `src/lib/report.ts:60`, `src/lib/report.ts:64`, `src/lib/report.ts:65`, `src/lib/report.ts:66`, `src/lib/report.ts:67`, `src/lib/report.ts:68`, `src/lib/report.ts:78`, `src/lib/report.ts:79`, `src/lib/report.ts:80`, `src/lib/report.ts:83`, `src/lib/report.ts:98`, `src/lib/report.ts:99`, `src/lib/report.ts:100`, `src/lib/report.ts:111`, `src/lib/report.ts:116`, `src/lib/report.ts:127`, `src/lib/report.ts:130`, `src/lib/report.ts:134`, `src/lib/report.ts:135`, `src/lib/report.ts:144`, `src/lib/report.ts:145`, `src/lib/report.ts:146`, `src/lib/report.ts:162`, `src/lib/report.ts:163`, `src/lib/report.ts:169`, `src/lib/report.ts:173`, `src/lib/report.ts:182`, `src/lib/report.ts:183`, `src/lib/report.ts:184`, `src/lib/report.ts:185`, `src/lib/report.ts:219`, `src/lib/report.ts:223`, `src/lib/report.ts:255`, `src/lib/report.ts:259`, `src/lib/report.ts:283`, `src/lib/report.ts:284`, `src/lib/report.ts:286`, `src/lib/report.ts:296`, `src/lib/report.ts:301`, `src/lib/report.ts:305`, `src/lib/report.ts:343`

```text
/**
 * Client-side reporting — the console's half of the dogfood observability
 * loop. Reports land as `client_event` facts via
 * `POST /observability/client-events` (unauthenticated by design — a
 * login-page crash must still report, and the public acquisition surfaces
 * have no session to report with; the backend bounds abuse with a per-IP
 * rate limit + body cap + per-field length caps).
 *
 * Sources: window 'error' + 'unhandledrejection' (installed once from
 * main.tsx), ErrorBoundary.componentDidCatch, the transport layer
 * (apiFetch/gatewayFetch report network failures + 5xx responses only —
 * 4xx/503-cold-start are handled flow, not defects), and the two anonymous
 * non-error kinds: the marketing funnel (`reportFunnelStep`) and the console
 * route-switch page view (`reportPageView`).
 *
 * Rules:
 * - Never throws, never blocks — every failure is swallowed; reporting
 *   must never crash or slow the app it observes.
 * - Content discipline: message/stack are error text only, capped here AND
 *   at ingest; `path` is the SPA pathname only (never query — orgId and
 *   worse can ride it); no request bodies, response bodies, cookies,
 *   headers, or storage values are ever sent. Wire errors
 *   (ApiError/GatewayApiError) are message/stack-suppressed entirely — their
 *   message IS response text (envelope message or raw body) and their stack
 *   repeats it — they beacon the fixed `name: code (HTTP status)` label only.
 * - Client-side throttle + dedup: a crash loop cannot beacon-storm the
 *   endpoint — MAX_PER_SESSION total, MAX_PER_WINDOW per WINDOW_MS, and the
 *   same (kind + message + path) dedups inside a window.
 * - sendBeacon is the primary transport (it survives page unload — the
 *   exact moment crash reports matter most); fetch+keepalive is the
 *   fallback when sendBeacon is unavailable or refuses the payload.
 * - VITE_MOCK mode: the whole module is a no-op — a mock backend has no
 *   /observability endpoint and demo sessions produce no real signal.
 */
// Same VITE_API_BASE env read as api.ts (this module cannot import it —
// api.ts imports reportError). The transport appends '/api'; the beacon is
// a raw fetch/sendBeacon so it joins the namespace itself.
// Read lazily (not a module-level const) so tests can pin VITE_MOCK via
// vi.stubEnv — a static import would capture the ambient local .env instead.
// The funnel kind gets its own budget — see reportFunnelStep. Bounded, because
// the endpoint is unauthenticated: the backend's per-IP limiter is the real
// ceiling, this one just keeps a stuck effect from looping the beacon.
// The page-view kind gets a third budget of its own — see reportPageView.
// A route switch is ordinary traffic, so it must neither starve an error
// report nor be starved by one; the ceiling here is far above a human
// session's worth of navigations, and only exists so a stuck effect (or a
// redirect loop) cannot beacon-storm the unauthenticated endpoint.
// Wire has it (gh #248); the console emits it from the route-switch
// beacon (see reportPageView). page_view requires `path`, and the backend
// strips the query and the identity fields from it server-side.
/**
 * The closed funnel label set — hand-kept mirror of `FUNNEL_STEPS` in the
 * backend's `modules/analytics/service.ts`, which the beacon route enforces
 * (an `extra.step` off that list is a 400 before the fact queues). Adding a
 * step therefore means both repos; a label shipped only here would be
 * silently refused, and one added only there is unreachable.
 */
// Both vocabularies are hand-kept here (the generated contract is types-only,
// and this module is imported *by* api.ts so it cannot import it back), so pin
// them to the wire: tsc fails the moment the backend's enum moves.
/** `x-request-id` / `x-trace-id` off the failing response — join keys
   *  into analytics_inference_requests on the backend. */
/** Small structured fields (error name, component stack, endpoint) —
   *  never user input. */
/** step → last-sent epoch ms (the funnel's own budget, never the error one). */
/** route path → last-sent epoch ms (the page kind's own dedupe, never the error one). */
// crypto.randomUUID exists on all modern browsers + jsdom; the fallback
// keeps very old engines reporting (the backend only needs ≤64 chars).
// The backend enforces uuid shape — drop a non-uuid value client-side
// rather than send a guaranteed-400. One rule with the org store
// (src/stores/org.ts), owned by src/lib/org-id.ts.
// Blob carries the JSON content-type; sendBeacon queues delivery even
// mid-unload where a keepalive fetch can still be cancelled.
// reporting must never throw
/** The fields every report carries — so the slicing caps and the build
 *  identity live once. `orgId` is NOT here on purpose: error reports correlate
 *  by org, funnel steps stay anonymous (see {@link reportFunnelStep}). */
// Build identity (vite define → SOURCE_COMMIT at image build) — a report
// that can't be pinned to a deploy can't be read as one. Wire name is
// `appVersion` (analytics_client_events.app_version); the ingest schema has
// no `buildId`, so sending that key drops the value in silence.
// reporting must never throw
/**
 * The anonymous marketing step — the only non-error kind, and the reason the
 * public surfaces can count anything at all (a landing→calculator click is a
 * client-side navigation: it produces no HTTP request, so no access log sees
 * it). Write-only: it reads no server state and feeds nothing displayed.
 *
 * No `orgId`: a marketing funnel measures anonymous visitors, and bolting a
 * self-reported tenant onto it buys nothing while widening what the public
 * beacon can carry.
 *
 * Own budget, deliberately. The error caps are tuned for crash loops; a page
 * view is ordinary traffic and must neither starve an error report nor be
 * starved by one. The per-step collapse window exists for exactly one thing —
 * StrictMode double-invokes the mount effect in dev, and a dev artifact must
 * not land as two views. A real re-entry (back out, come back) is seconds to
 * minutes later and still counts.
 */
// reporting must never throw
/**
 * The console route switch — one anonymous page view per console route.
 *
 * A client-side navigation produces no HTTP request, so no access log sees
 * it: without this, the backend knows how many errors the console raised but
 * not how many pages it showed. The path is the route-level pathname (query
 * stripped here AND server-side), so `/deployments?org=…` is one view of
 * `/deployments`, not one view per query string.
 *
 * Anonymous like the funnel: no `orgId`, no user id, no message/stack — a
 * page view is not a defect and must not be shaped like one. The backend
 * refuses a `page_view` without `path`, so a blank/relative path is dropped
 * client-side rather than sent as a guaranteed 400.
 *
 * Own budget and own dedupe map (never the error ones): ordinary traffic
 * must neither starve an error report nor be starved by one. The per-path
 * collapse window exists for the same reason as the funnel's — StrictMode
 * double-invokes the mount effect in dev, and a dev artifact must not land
 * as two views. A real re-entry (back out, come back) is seconds to minutes
 * later and still counts.
 */
// Route level only: the query can carry an orgId and worse. The backend
// strips it too — this is the belt to that suspenders.
// The backend refuses a page_view without a path — don't spend the call.
// Route-level path, overriding reportBase's full location.pathname.
// reporting must never throw
/**
 * Normalize an unknown thrown value into a client event. Correlation ids
 * are picked up duck-typed — ApiError/GatewayApiError carry `requestId`,
 * `traceId`, `status` captured off the failing response.
 *
 * Wire errors (duck-typed `code: string` + `status: number` — the shape both
 * transport classes carry by construction; this module cannot import api.ts,
 * which imports it) never contribute text: their `message` is server response
 * text (envelope message, or the raw body for unrecognized payloads) and V8
 * `stack` repeats that message on its first line. They beacon the fixed
 * `name: code (HTTP status)` label instead — code + status + correlation ids,
 * zero response text, on every reporting path. Display is untouched: the
 * thrown error keeps its message; only this reporter substitutes. Non-wire
 * errors (client-side exceptions) keep message + stack.
 */
/**
 * Mount the global capture surfaces once (main.tsx). Idempotent — repeat
 * calls (HMR, tests) don't double-report.
 */
```
