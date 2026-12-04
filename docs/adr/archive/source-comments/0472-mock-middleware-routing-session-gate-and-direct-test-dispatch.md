---
doc-type: archive
status: point-in-time
archived-from: docs/adr/0472-mock-middleware-routing-session-gate-and-direct-test-dispatch.md
source-status: accepted
source-date: 2026-11-28
source-body-sha256: 95f500286f0f55d44ce697b7fb61897f4828b3dac239cf8bef022bb99e7122b9
---

# Frontend ADR-0472: Mock middleware routing session gate and direct test dispatch

## Context

The in-process mock runs before the Vite proxy, while handler tests often dispatch below the middleware.

## Decision

The mock owns /api plus root probes, strips /api before routing, and answers missing routes with mock.ROUTE_NOT_MOCKED to expose drift. Non-public routes require a live session; /v1 routes perform their own Bearer auth. Presigned blob sinks remain cookie-less. Gateway request ids are echoed in headers and errors, SSE aborts silently after disconnect, and direct handler tests must explicitly preserve the guard ordering they bypass.

## Consequences

Dev/preview stays backend-less without masking mock drift, and tests can validate middleware-only behavior deliberately.

## Source comments

Line numbers and verbatim comments refer to the pre-cleanup tree at

`005d5f7ae46e25cffee9bc90bdc0f65b28ff82e5`.

### `mock/contract-auth.test.ts:180`

```text
/** Drives the REAL middleware — testkit's call() builds ctx directly and
   *  would bypass the gate. The fake req is an empty async-iterable so
   *  readBody() terminates on the POST legs. */
```

### `mock/contract-registry.test.ts:241`, `mock/contract-registry.test.ts:242`

```text
// Part PUTs land in the middleware sink (not reachable via callAsync) — seed
// mpuParts the way the sink would.
```

### `mock/contract-training.test.ts:231`, `mock/contract-training.test.ts:232`, `mock/contract-training.test.ts:233`, `mock/contract-training.test.ts:234`, `mock/contract-training.test.ts:235`, `mock/contract-training.test.ts:236`

```text
// The backend's chain is `resolveOrg` (which PASSES an anonymous request
// through — it also fronts webhooks and the API-key gateway) and then
// `requireUser`, so 401 is what an anonymous call gets for ANY orgId —
// including the seed org's own uuid, which is a public constant in mock
// mode. `mock/server.ts` gates sessions ABOVE the router, so the served path
// already 401s; this pins the handler, which `callAsync` dispatches directly —
```

### `mock/index.ts:1`, `mock/index.ts:2`, `mock/index.ts:3`, `mock/index.ts:4`

```text
// Vite plugin: full in-process backend mock. Enable with VITE_MOCK=true in .env
// (or the environment) — `pnpm dev` and `pnpm preview` then run with zero backend:
// auth cookie sessions, org isolation, upload flow, deployment/training state
// machines, billing, observability, and /v1/* SSE inference all work offline.
```

### `mock/router.ts:1`, `mock/router.ts:2`, `mock/router.ts:18`, `mock/router.ts:111`, `mock/router.ts:112`, `mock/router.ts:133`, `mock/router.ts:134`

```text
// Tiny method+pattern router and HTTP glue for the mock API middleware.
// Runs inside Vite's dev/preview server (Node connect), before the proxy.
/** Gateway-issued request id (/v1/* only) — echoed into error.request_id
   *  and the x-request-id header, mirroring the backend's requestIdMiddleware. */
// Backend wire.ts omits undefined keys — only fields with a value cross the
// wire, and the gateway-issued request id rides along for client reports.
// SSE writer — chunked text/event-stream with periodic flush; aborts silently
// once the client disconnects (res.closed / writableEnded).
```

### `mock/server.ts:1`, `mock/server.ts:2`, `mock/server.ts:3`, `mock/server.ts:4`, `mock/server.ts:35`, `mock/server.ts:36`, `mock/server.ts:68`, `mock/server.ts:69`, `mock/server.ts:73`, `mock/server.ts:74`, `mock/server.ts:75`, `mock/server.ts:76`, `mock/server.ts:77`, `mock/server.ts:78`, `mock/server.ts:79`, `mock/server.ts:99`, `mock/server.ts:100`, `mock/server.ts:101`, `mock/server.ts:102`, `mock/server.ts:103`, `mock/server.ts:104`, `mock/server.ts:105`, `mock/server.ts:111`, `mock/server.ts:112`, `mock/server.ts:201`, `mock/server.ts:202`, `mock/server.ts:203`

```text
// Mock API middleware — mounted inside Vite's dev/preview server before the
// proxy, so with VITE_MOCK=true /api/* (plus the root /health /ready probes)
// never reach :3000. No console page path collides with /api, so there is no
// Accept-header disambiguation here — the route registry below stays unprefixed.
// All CP API lives under /api (backend basePath); /health /ready are the
// core probes left at root.
// Strip the /api namespace — the route registry mirrors the backend's
// unprefixed module paths; /health /ready arrive already at root.
// A mock-specific code, NOT `core.NOT_FOUND`: the backend's 404 means
// "this resource does not exist", and a developer who sees one has to
// tell the two apart — was the route refused, or does the mock simply
// not have it? The mock is a hand-written stand-in, so a missing route
// is usually MOCK DRIFT (the backend added it and the mock has not
// caught up), not a backend answer. The code says so; the message says
// what to do about it.
// Session gate (frontend-contract §2 parity): every non-public route
// requires a live session — an anonymous curl used to read /models or
// /api-keys straight off the mock, where the real backend answers
// 401 auth.UNAUTHENTICATED. Routes flagged `public` opt out: /ready
// /health, /auth/*, the announcements board, and /v1/* (gateway routes
// do their own Bearer sk-* auth). The blob sinks above stay cookie-less
// by design — they are the presigned-PUT legs.
// requestIdMiddleware parity: every /v1/* response carries x-request-id,
// and gateway errors echo it back as error.request_id.
// PUT /__mock/blob-part/{uploadId}/{partNumber} — presigned part sink for the
// multipart flow. Records {partNumber, etag, size} under `${uploadId}:${n}` and
// returns the etag verbatim in the ETag response header like S3 does.
```
