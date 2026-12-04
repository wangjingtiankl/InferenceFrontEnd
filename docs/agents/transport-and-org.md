---
doc-type: guide
status: living
owner: src/lib/
last-verified: 2026-12-04
verified-against: 4826d178902f72e7adf5748340186991140c628a
verified-worktree: true
watch-paths:
  - src/lib/api.ts
  - src/lib/transport.ts
  - src/lib/upload.ts
  - src/lib/request-policy.ts
  - src/lib/session.ts
  - src/lib/resources/**
  - src/stores/org.ts
  - mock/server.ts
  - mock/handlers/util.ts
trigger: changing transport, envelopes, org guards, uploads, SSE, polling, or session teardown
---

# Transport, org scoping, errors

## Envelope

`peelEnvelope` (`src/lib/transport.ts`) is the only `apiFetch` transform. It removes literal `data` layers, max four deep, stopping on missing key, `undefined`, `null`, or self-reference. Once a `{success,data}` layer is consumed it stops, so domain fields such as `Notification.data` survive. It never guesses among siblings; each `src/lib/resources/*` module digs its named `*Wire` shape once. `gatewayFetch` and `presign-download.ts` bypass peeling.

## Org guard order

| Situation | Answer |
|---|---|
| No session | `401 auth.UNAUTHENTICATED` |
| Missing/malformed org uuid | `400 core.INVALID_ARGUMENT` |
| Valid uuid without membership, including unknown org | `403 org.NOT_A_MEMBER` |
| Another org's row inside a valid membership | `404`, no existence leak |

The mock mirrors this in `mock/server.ts` and `mock/handlers/util.ts`; every mock org id must be a uuid. The console separates 400 from 403 by status. `OrgRouteGate` owns page-URL `?orgId=`; `isOrgId` owns shape validation, and the org store drops stale persisted ids. Members are the sole path-scoped exception.

## Errors

`ApiError` and `GatewayApiError` share one `classifyErrorBody`. Render with `formatApiError`; remediation meaning lives in `src/lib/error-taxonomy.ts`. Parse `Retry-After` only with `parseRetryAfter`. Status wins when a code leaf carries two facts: `org.NOT_A_MEMBER` 403 is forbidden, 404 is not-found.

## Flow constraints

- Upload: worker sha256 → init → PUT → complete. Echo `requiredHeaders` verbatim; `exists:true` skips PUT. Multipart resumes through `list-parts` and preserves ETag quotes.
- Egress: per-blob presigned GET, streamed to a Blob to keep the filename.
- Inference: `gatewayFetch` + `readSSE`; filter `[DONE]` but keep named and inline error frames. Cold start holds for `Retry-After` then retries exactly once; 429 backs off.
- Polling: `useOrgQuery`/`pollWhile` until a terminal state from `src/lib/states.ts`; cadence comes from `src/lib/constants.ts`.

## Session teardown

Logout, definitive 401, and every session-establishing call invoke `teardownSession()` (`src/lib/session.ts`): clear QueryClient, org store, active-org key, and all API-key/multipart-resume keys in both storages. The auth store clears `user`.
