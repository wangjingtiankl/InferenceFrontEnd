---
doc-type: archive
status: point-in-time
archived-from: docs/adr/0096-control-plane-and-gateway-transport-contracts.md
source-status: accepted
source-date: 2026-11-28
source-body-sha256: 56c80a9794f784989fbb9ec2317ea2d92bbc4a91a986defdc023ed7b63cbc52d
---

# Frontend ADR-0096: Control-plane and gateway transport contracts

## Context

The console talks to a cookie-authenticated control plane and a bearer-token gateway with different envelopes, errors, retries, and streaming behavior.

## Decision

Own URL joining, auth refresh, typed error normalization, and SSE parsing centrally. Peel only deterministic data envelopes, stop at the success-envelope boundary, preserve domain fields and sibling payloads, and leave endpoint-specific wrapper digging to resource modules.

## Consequences

Call sites cannot double-prefix /api, leak cookies to arbitrary origins, silently lose payload siblings, or invent wire shapes. Cold-start and rate-limit policy remains above the transport, and the resource boundary is mechanically enforced.

## Source comments

Line numbers and verbatim comments refer to the pre-cleanup tree at

`005d5f7ae46e25cffee9bc90bdc0f65b28ff82e5`.

### `src/lib/api.ts:5`, `src/lib/api.ts:6`, `src/lib/api.ts:7`, `src/lib/api.ts:8`, `src/lib/api.ts:11`, `src/lib/api.ts:12`, `src/lib/api.ts:13`, `src/lib/api.ts:21`, `src/lib/api.ts:44`, `src/lib/api.ts:64`, `src/lib/api.ts:78`, `src/lib/api.ts:79`, `src/lib/api.ts:80`, `src/lib/api.ts:81`, `src/lib/api.ts:85`, `src/lib/api.ts:86`, `src/lib/api.ts:87`, `src/lib/api.ts:88`, `src/lib/api.ts:102`, `src/lib/api.ts:115`, `src/lib/api.ts:133`, `src/lib/api.ts:150`, `src/lib/api.ts:151`, `src/lib/api.ts:152`, `src/lib/api.ts:159`, `src/lib/api.ts:172`, `src/lib/api.ts:173`, `src/lib/api.ts:174`, `src/lib/api.ts:175`, `src/lib/api.ts:192`, `src/lib/api.ts:193`, `src/lib/api.ts:194`, `src/lib/api.ts:218`, `src/lib/api.ts:227`, `src/lib/api.ts:228`, `src/lib/api.ts:233`, `src/lib/api.ts:258`, `src/lib/api.ts:259`, `src/lib/api.ts:263`, `src/lib/api.ts:264`, `src/lib/api.ts:265`, `src/lib/api.ts:266`, `src/lib/api.ts:267`, `src/lib/api.ts:268`, `src/lib/api.ts:290`, `src/lib/api.ts:315`, `src/lib/api.ts:321`, `src/lib/api.ts:322`, `src/lib/api.ts:323`, `src/lib/api.ts:324`, `src/lib/api.ts:325`, `src/lib/api.ts:326`, `src/lib/api.ts:327`, `src/lib/api.ts:328`, `src/lib/api.ts:338`, `src/lib/api.ts:346`, `src/lib/api.ts:397`, `src/lib/api.ts:398`, `src/lib/api.ts:399`, `src/lib/api.ts:417`, `src/lib/api.ts:419`, `src/lib/api.ts:420`, `src/lib/api.ts:421`, `src/lib/api.ts:422`, `src/lib/api.ts:423`

```text
// Backend serves every module route under the /api namespace
// (createServer({ basePath: '/api' })) — the join happens here, once, so
// call-site literals stay unprefixed (apiFetch('/models') → /api/models).
// VITE_API_BASE is the API origin/base only ('' = same-origin via proxy).
// /health and /ready are core probes mounted at ROOT — the only endpoints
// outside the /api namespace (vite/nginx proxy them bare). Callers pass them
// unprefixed and they stay unprefixed on the wire.
/** Correlation ids echoed off the failing response — `x-request-id` on
   *  gateway calls, `x-trace-id` everywhere. A bug report quoting them
   *  joins the backend fact row directly. */
/** Same correlation contract as ApiError — the gateway stamps
   *  x-request-id on every response and mirrors it into error.request_id. */
/**
 * Canonical error rendering shared by query/mutation call sites:
 * ApiError → `${code}: ${message}`; any other Error (GatewayApiError included)
 * → message; anything else → the per-site fallback (each site passes its own
 * literal — there is no shared default wording). Backend messages may already
 * embed the code prefix — never show "X: X: …".
 */
// REACT-NET-001 (security spec): every caller passes a relative resource
// path — an absolute or protocol-relative one would send
// credentials:'include' to an arbitrary origin, so refuse loudly before any
// fetch instead of forwarding it.
// The /api namespace prefix is THIS join's job (API_BASE above): a caller
// passing `/api/...` would double-prefix to /api/api/... on the wire.
// `/api-keys` is the legitimate near-miss — hence the boundary-exact
// `(\/|$)`, never `\b` (the `-` in /api-keys is a word boundary too).
/**
 * THE single Retry-After parse path — header seconds to a number, null when
 * absent or non-numeric. Consumed by the error parser, gatewayFetch, and the
 * caller-layer request policy (src/lib/request-policy.ts); nothing else reads
 * the header.
 */
/**
 * Auth paths whose 401 is a flow answer (bad code, expired session probe)
 * rather than a stale cookie — they never trigger the reactive
 * /auth/refresh replay. Phone-OTP paths stay exempt because a replayed
 * login would burn a second verify attempt on the same OTP.
 */
/**
 * Single-flight POST /auth/refresh — rotates the session cookie; resolves
 * true when the backend accepted the refresh. Concurrent 401s share one
 * refresh call instead of stampeding the endpoint.
 */
// Server-side failures get one client-side report — the user's view of
// a 5xx (which page, which request id) is the half the CP access log
// can't see. 4xx/401/429/503-cold-start are handled flow, not defects.
/**
 * THE single wire-error classifier — parseErrorInner and gatewayFetch both
 * build their typed errors here, so every dialect maps to exactly one class on
 * either path (the caller-layer policy inherits the same table):
 *   {error:{type,code,…}}  gateway       → GatewayApiError
 *   {error:{code,…}}       SaasKit, no type → ApiError
 *   {code,message,…}       SaasKit flat  → ApiError
 *   unrecognized / malformed JSON, raw text → ApiError `http.${status}`
 * `text` is the response body read exactly once by the caller — JSON is probed
 * from that text in place, so an unrecognized or malformed body keeps its raw
 * message on the fallback instead of degrading to the status text.
 */
// Correlation ids ride every response — x-request-id is gateway-issued,
// x-trace-id is core-mounted; the error envelope's error.request_id is the
// same gateway id and wins over the header (envelopes minted before the
// handler ran carry only the body copy).
// `error.type` exists only in the OpenAI-shaped gateway envelope; the
// nested control-plane envelope {error:{code,message,details?}} (and its
// legacy {success:false,error:{…}} form) carries no type and maps to ApiError.
/**
 * Shared error-shape normalizer for a non-OK response: the gateway dialect
 * ({error:{type,code,…}}), the SaasKit dialects ({error:{code,…}} and flat
 * {code,message,…}), unrecognized JSON, and raw text bodies all become
 * GatewayApiError / ApiError here. Exported for the caller-layer request
 * policy (src/lib/request-policy.ts) so pages never probe envelopes
 * themselves; parseError wraps this with the 5xx client report for apiFetch.
 */
// ONE body read — the classifier probes JSON from this text, so an
// unrecognized or malformed JSON body keeps its raw message on the fallback.
/**
 * Control-plane fetch — HttpOnly cookie auth.
 * Always `credentials:"include"`, same-origin via Vite proxy.
 * Every org-scoped call must pass `orgId` via query (resolveOrg steals :id).
 * JSON responses get ONE deterministic transform: transport's `peelEnvelope`
 * strips the standard {success,data}/{data} envelope. The declared T is the
 * post-envelope wire shape — each resource fetcher digs its own keys
 * ({jobs: T[]} → .jobs), so a new backend sibling can never change a
 * fetcher's return type or be silently dropped.
 */
// Network-level failure (CP unreachable / CORS / aborted DNS) — no
// response, no status; this is the report the backend never sees.
// Reactive session renewal (frontend-contract §2.1): a 401 on a guarded
// resource gets ONE /auth/refresh attempt, then the original request is
// replayed with the rotated cookie. If refresh fails the original 401 is
// thrown — Protected's redirect to /login stays the single owner of the
// unauthenticated → /login transition. FormData bodies cannot replay
// (stream already consumed), so they surface the 401 directly.
/**
 * Gateway fetch — Bearer sk-* auth (cookie is ignored on /v1/*).
 * `model` field = deployment `name` (not id), see frontend-contract.md §7.3.
 *
 * Non-OK contract: every non-OK response is consumed here and thrown as a
 * typed ApiError / GatewayApiError from `classifyErrorBody` (same dialect
 * table as parseErrorInner — unrecognized bodies keep their raw text as
 * `message`), with the 5xx client report. Callers only ever receive `ok`
 * responses (2xx JSON or `text/event-stream` pass through untouched). Still
 * retry-free: 503 cold_start + 429 arrive as typed errors like any other
 * non-OK and are the caller-layer policy's (src/lib/request-policy.ts)
 * business per frontend-contract §4.3.
 */
// dual-auth isolation: cookie ignored on /v1/* per contract §2.2
// Non-OK is an error either way: classify through THE shared error parser —
// the same dialect table as parseErrorInner — so a SaasKit {error:{code}}
// envelope throws ApiError here exactly as on the parseError path (one class
// per dialect; the runner's ApiError handling — validation-field focus — is
// reached for both). 200 responses pass through untouched, SSE included —
// the caller branches on content-type text/event-stream. 503 cold_start +
// 429 rate-limit remain the caller-layer policy's (src/lib/request-policy.ts)
// business per §4.3 — they arrive as typed errors like any other non-OK.
/**
 * One parsed Server-Sent-Events frame. `event` is the frame's event type —
 * 'message' when the wire carries no `event:` field (the WHATWG default);
 * `data` is the `data:` payload with multi-line data fields joined by '\n';
 * `id` is the frame's `id:` value when present (NUL-containing ids ignored).
 */
/**
 * Incremental WHATWG event-stream parser. Feed decoded text chunks; each call
 * returns the frames completed by that chunk. Lines may terminate CRLF, CR, or
 * LF; a trailing partial line stays buffered until the next chunk completes
 * it. Blank line dispatches the accumulated frame; `: …` lines are comments;
 * field/value split on the first ':' with at most one leading space stripped
 * (a line with no ':' is a bare field with value ''). `retry:` and unknown
 * fields are ignored. Dispatch emits only frames with a non-empty joined data
 * payload (spec parity — event-only/id-only frames carry nothing for
 * consumers), and `data: [DONE]` stays the OpenAI sentinel: skipped, never
 * yielded. `flush === true` at stream end processes the trailing partial line
 * and dispatches any accumulated frame.
 */
// a trailing CR may be the first half of a CRLF split across chunks — hold
// it in buf until the next chunk disambiguates (flush forces it through
// as a lone CR line ending)
// readSSE yields one SSEEvent per dispatched frame — `event` is the wire event
// 503 cold_start / 429 retryAfter are transport-level: gatewayFetch throws
// typed ApiError / GatewayApiError for every non-OK response, and the
// caller-layer policy (src/lib/request-policy.ts) holds/retries and arms
// countdowns before this generator runs. Mid-stream error events
// (data: {"error":…}) surface as frame.data for the caller to parse.
```

### `src/lib/resource-boundary.test.ts:1`, `src/lib/resource-boundary.test.ts:2`, `src/lib/resource-boundary.test.ts:4`, `src/lib/resource-boundary.test.ts:5`, `src/lib/resource-boundary.test.ts:6`, `src/lib/resource-boundary.test.ts:7`, `src/lib/resource-boundary.test.ts:8`, `src/lib/resource-boundary.test.ts:9`, `src/lib/resource-boundary.test.ts:10`, `src/lib/resource-boundary.test.ts:11`, `src/lib/resource-boundary.test.ts:13`, `src/lib/resource-boundary.test.ts:14`, `src/lib/resource-boundary.test.ts:15`, `src/lib/resource-boundary.test.ts:16`, `src/lib/resource-boundary.test.ts:17`, `src/lib/resource-boundary.test.ts:19`, `src/lib/resource-boundary.test.ts:20`, `src/lib/resource-boundary.test.ts:45`, `src/lib/resource-boundary.test.ts:53`, `src/lib/resource-boundary.test.ts:83`, `src/lib/resource-boundary.test.ts:128`, `src/lib/resource-boundary.test.ts:129`, `src/lib/resource-boundary.test.ts:137`, `src/lib/resource-boundary.test.ts:138`, `src/lib/resource-boundary.test.ts:141`, `src/lib/resource-boundary.test.ts:142`, `src/lib/resource-boundary.test.ts:146`, `src/lib/resource-boundary.test.ts:147`, `src/lib/resource-boundary.test.ts:148`, `src/lib/resource-boundary.test.ts:149`

```text
// Locks the console's WIRE boundary — the two rules that stop a page from
// inventing its own wire shape.
// ① ONE dig layer. apiFetch peels the {success,data}/{data} envelope and
//     hands the caller the payload under it; the RESOURCE layer is what
//     declares that payload's shape (and digs its key). A page that calls
//     apiFetch directly re-declares the shape at the call site — the shape
//     stops living in one place, and the wire contract
//     (src/types/wire-contract.ts) stops covering it. The three reads
//     OUTSIDE the resource layer are the framework ones: the session probe,
//     the org list, and the /health /ready probes.
// ② NO hand-written ?orgId=. The org scope rides apiFetch's `orgId` option
//     (or the PATH, for the framework's /orgs/* routes — see
//     src/lib/resources/members.ts). A literal in a URL is a scope the
//     backend's org-guard cannot see, and a page that writes one fails
//     closed with a 403 that reads like a permissions bug.
// The scan is the same shape as src/i18n/dead-keys.test.ts: walk src/, skip
// the books and the test files, and prove the walk is not idle.
/** Block + line comments removed — the rule is about CODE, not about prose.
 *  Several files EXPLAIN the ?orgId= rule in a comment, and the generated
 *  openapi.d.ts repeats it in the spec's parameter description; a rule that
 *  fired on those would be a rule nobody could keep. */
/** The files allowed to call the control-plane fetch. The resource layer is
 *  the dig layer; the other three are the framework reads (session, orgs,
 *  health probes) and carry no org-scoped product shape. */
/** The gateway fetch (Bearer sk-*) — the Playground's inference path only. */
// A literal query parameter. The org scope rides the apiFetch option
// (query) or the path (/orgs/:orgId/...) — never a hand-written URL.
// The resource layer must be the bulk of the apiFetch owners — if the
// scan stopped finding it, rule ① would pass vacuously.
// And the exemptions must still exist: a lock that forbids what the
// product needs is a lock that gets deleted.
// Rule ③ must be doing real work: several files EXPLAIN the ?orgId= rule
// in prose, and the generated contract repeats it. If the raw corpus had
// no mention at all, the rule would be scanning for a string that never
// appears — and stripping comments would be untested.
```

### `src/lib/transport.contract.test.ts:1`, `src/lib/transport.contract.test.ts:2`, `src/lib/transport.contract.test.ts:3`, `src/lib/transport.contract.test.ts:4`, `src/lib/transport.contract.test.ts:5`, `src/lib/transport.contract.test.ts:6`, `src/lib/transport.contract.test.ts:7`, `src/lib/transport.contract.test.ts:8`, `src/lib/transport.contract.test.ts:9`, `src/lib/transport.contract.test.ts:10`, `src/lib/transport.contract.test.ts:11`, `src/lib/transport.contract.test.ts:125`, `src/lib/transport.contract.test.ts:126`, `src/lib/transport.contract.test.ts:127`, `src/lib/transport.contract.test.ts:155`, `src/lib/transport.contract.test.ts:156`, `src/lib/transport.contract.test.ts:167`, `src/lib/transport.contract.test.ts:168`, `src/lib/transport.contract.test.ts:176`, `src/lib/transport.contract.test.ts:177`, `src/lib/transport.contract.test.ts:178`, `src/lib/transport.contract.test.ts:179`, `src/lib/transport.contract.test.ts:272`, `src/lib/transport.contract.test.ts:273`, `src/lib/transport.contract.test.ts:274`, `src/lib/transport.contract.test.ts:284`, `src/lib/transport.contract.test.ts:285`

```text
// Contract tests — transport adapter peels the standard {success,data}/{data}
// envelope ONLY; keyed wrappers and multi-part payloads survive intact so each
// resource fetcher digs its own documented keys (a new backend sibling can no
// longer change a return type or be silently dropped).
// The peel stops AT the envelope boundary: a `{success,data}` layer is the last
// layer peeled, so everything below it is domain payload — a domain field
// named `data` (Notification.data, the notice's `actionUrl` carrier) survives
// with its siblings. The legacy bare `{data:…}` form (no `success`) keeps
// peeling exactly as before.
// Mocks fetch for apiFetch (the exact path production takes) and asserts
// peelEnvelope / resource-module GPU canonicalization directly.
// The notification read answers {success, data:{id,title,data:{actionUrl}}}:
// `data` here is Notification.data (the notice's action carrier), NOT an
// envelope layer — peeling past {success,data} would drop id/title.
// {success,data} is the last layer peeled — below it everything is domain
// payload, so a domain field named `data` keeps its value AND its siblings.
// The legacy bare form still peels its wrapper layers, then stops at the
// {success,data} envelope — the domain `data` below it is never peeled.
// `data: null` breaks the walk — apiFetch hands back the envelope itself,
// never `null`. No mounted handler answers ok(null) today; if one ever
// does, this pin forces the decision here first (returning null would
// also need a guard in mock/testkit dig, which reads peelEnvelope(body)[key]).
// apiFetch('/api/models') would hit the wire as /api/api/models — a silent
// 404 today, so buildUrl refuses it loudly instead. The gateway path and a
// bare '/api' throw too.
// The guard is boundary-exact `(\/|$)`, never `\b`: the `-` in /api-keys is
// a word boundary too, so a \b guard would break the api-keys resource.
```

### `src/lib/transport.ts:1`, `src/lib/transport.ts:2`, `src/lib/transport.ts:3`, `src/lib/transport.ts:4`, `src/lib/transport.ts:5`, `src/lib/transport.ts:6`, `src/lib/transport.ts:7`, `src/lib/transport.ts:8`, `src/lib/transport.ts:9`, `src/lib/transport.ts:10`, `src/lib/transport.ts:11`, `src/lib/transport.ts:12`, `src/lib/transport.ts:13`, `src/lib/transport.ts:19`, `src/lib/transport.ts:20`, `src/lib/transport.ts:21`, `src/lib/transport.ts:23`, `src/lib/transport.ts:24`, `src/lib/transport.ts:25`, `src/lib/transport.ts:26`, `src/lib/transport.ts:27`, `src/lib/transport.ts:28`, `src/lib/transport.ts:29`, `src/lib/transport.ts:30`, `src/lib/transport.ts:31`, `src/lib/transport.ts:33`, `src/lib/transport.ts:34`, `src/lib/transport.ts:35`, `src/lib/transport.ts:36`, `src/lib/transport.ts:37`, `src/lib/transport.ts:38`, `src/lib/transport.ts:39`, `src/lib/transport.ts:41`, `src/lib/transport.ts:42`, `src/lib/transport.ts:50`, `src/lib/transport.ts:52`, `src/lib/transport.ts:53`

```text
// Transport adapter — peels the standard backend envelope to the data payload.
// Sole responsibility: strip `{ data: … }` / `{ success, data: … }` layers
// (the SaasKit ok() envelope, up to 4 deep defensive) and STOP at the envelope
// boundary: once a `{ success, data }` layer is consumed, everything below it
// is domain payload — a domain field named `data` (Notification.data) must
// survive. NOTHING else is peeled here — there is no collection/singleton key
// guessing: a heuristic peeler silently drops sibling fields ({job, progress}
// → job) and lets a new backend sibling flip a fetcher's return type. Instead,
// every endpoint's post-envelope wire shape is declared at the apiFetch generic
// and unwrapped explicitly in src/lib/resources/* — additive wire changes stay
// additive.
// Exported helpers are for contract tests only — resource modules and stores
// get the envelope strip for free inside apiFetch.
// Generic envelope: peels the standard { success, data } / { data } wire
// envelope down to the domain payload — and stops exactly at the envelope
// boundary.
// THE RULE:
//  - Peel while the current value is a record with a `data` key whose value is
//    not undefined, not null and not the object itself (max 4 layers deep).
//  - STOP as soon as a `success`-bearing layer has been consumed: after
//    peeling a layer whose object had a `success` property, do not peel again.
//    Everything below `{ success, data }` is DOMAIN payload.
//  - The legacy bare `{ data: … }` form (no `success` key) keeps peeling
//    exactly as before, so every historical wrapper still collapses to its
//    payload.
// THE HAZARD THIS RULE KILLS: `Notification.data` is a declared domain field
// (src/types/openapi.d.ts) carrying the notice's free-form payload — its call
// to action rides `data.actionUrl`. A notification read answers
// `{ success: true, data: { id, title, data: { actionUrl } } }`; peeling past
// the envelope silently dropped the notification's id/title and handed back
// `{ actionUrl }`. Stopping at the envelope keeps every domain field, `data`
// included — and stops a sibling field from vanishing under the fetcher.
// Deterministic: only peels when the `data` property exists and is neither
// undefined, null, nor a self-reference.
// Do not peel if data is null — treat as missing envelope
// A `{ success, data }` layer is the LAST layer to peel: everything below
// it is domain payload, and a domain field named `data` must survive.
```
