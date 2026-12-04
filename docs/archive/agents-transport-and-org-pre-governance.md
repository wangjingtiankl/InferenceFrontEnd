---
doc-type: archive
status: point-in-time — pre-Phase-3 governance original
archived-from: docs/agents/transport-and-org.md
last-verified: 2026-12-04
verified-against: 4826d178902f72e7adf5748340186991140c628a
---


# Transport, org scoping, errors

## Envelope
`peelEnvelope` (`src/lib/transport.ts`) is the only transform `apiFetch` runs. It strips layers keyed by the literal `data`, max 4 deep, stopping on missing key / `undefined` / `null` / self-reference, and **stops at the envelope**: once a `{success,data}` layer is consumed nothing below is peeled (a domain field `Notification.data` survives; legacy bare `{data}` still peels). No heuristic peeling — it drops siblings (`{job,progress}` → `job`). Keyed shapes are dug once in `src/lib/resources/*` (`{jobs:T[]}` → `.jobs`). `gatewayFetch` and `presign-download.ts` bypass peeling.

## Org guard (backend) — order of checks
| Situation | Answer |
|---|---|
| No session | `401 auth.UNAUTHENTICATED` (route's `requireUser`; guard passes through) |
| `orgId` missing/not a uuid | `400 core.INVALID_ARGUMENT` |
| Valid uuid, session not a member (or unknown org) | `403 org.NOT_A_MEMBER` (fail-closed) |
| Row of another org inside your own org | `404` (no existence leak) |

- The mock mirrors this: the session gate sits above the router (`mock/server.ts`), `resolveOrg` (`mock/handlers/util.ts`) folds the same order in. **Every org id in `mock/` must be a uuid.**
- The console separates 400 and 403 by STATUS. `OrgRouteGate` validates the URL org against `GET /orgs` first, so a 403 is a stale-session case.
- `isOrgId` (`src/lib/org-id.ts`) owns the shape rule; `src/stores/org.ts` drops a stale persisted `activeOrgId`, `src/lib/report.ts` omits it from telemetry.
- Page-URL `?orgId=` is owned solely by `OrgRouteGate`. The `members` resource is the exception to query injection: orgId rides the path.

## Errors
- `ApiError` vs `GatewayApiError`, classified by one `classifyErrorBody`. Display with `formatApiError(e, fallback)`; no inline ternaries. `Retry-After` parsed only by `parseRetryAfter`.
- Meaning lives in `src/lib/error-taxonomy.ts`: one `ErrorKind` per failure (`quota`/`cold-start`/`rate-limit`/`auth`/`forbidden`/`not-found`/`validation`/`unknown`). STATUS, not code, picks the kind when a leaf carries two facts: `org.NOT_A_MEMBER` 403 = caller not in org (`forbidden`), 404 = target user not in org (`not-found`).

## Key flows
- Upload (`src/lib/upload.ts`): worker sha256 → init → PUT → complete; ≥`MULTIPART_THRESHOLD` → multipart with localStorage resume → `POST /models/:id/versions {blobs,lineageType:'fine_tune',parentVersionId}`.
- Egress: per-blob presigned GET (`presign-download.ts`), streamed to a Blob to keep the filename.
- Inference: `gatewayFetch` + `readSSE` (`[DONE]` filtered); 503 cold start = hold then **exactly one** retry; 429 honours `Retry-After` (`src/lib/request-policy.ts`).
- Polling: `useOrgQuery` `pollWhile` until a terminal state from `src/lib/states.ts`.

## Session teardown
Logout, a definitive 401 and every session-establishing call call `teardownSession()` (`src/lib/session.ts`): clears QueryClient, org store, `togence:active-org`, and every `togence:api-key:*` / `togence:mpu:*` key in both storages. The caller clears `useAuth.user`.
