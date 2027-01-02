---
doc-type: contract
status: living
owner: src/lib/resources/
---

# Frontend contract

The backend repo's `docs/api-contract.md` is normative for the wire. This file is the single console-side contract for semantics OpenAPI cannot express: guard order, retry/stream behavior, ownership boundaries, session teardown, and product promises. Do not copy schemas, error catalogs, state graphs, or backend runbooks here.

Repo paths below are frontend paths unless explicitly marked backend. `openapi.yaml` is synced read-only; `src/types/wire-contract.ts` pins resource wire key sets against it.

## 1. URL and transport ownership

- Call sites pass unprefixed paths. `buildUrl` prepends `VITE_API_BASE + /api`, rejects absolute paths, and throws on a caller-supplied `/api` prefix. Only `/health` and `/ready` stay at root.
- Control plane uses `apiFetch`: `credentials:"include"`, HttpOnly session cookie, org scope via `{ orgId }`.
- Gateway uses `gatewayFetch`: `Authorization: Bearer sk_*`, `credentials:"omit"`, `/v1/*`, POST only. `model` is the deployment **name**, never id or version id. `gatewayFetch` and `presign-download.ts` bypass envelope peeling.
- A guarded 401 triggers exactly one single-flight `POST /auth/refresh` and one replay. Auth endpoints are exempt; FormData bodies cannot replay. `Protected` owns the final unauthenticated redirect.

## 2. Auth and session semantics

- The console signs in with phone OTP only. Login and registration are separate surfaces because every successful verify consumes the code; an unregistered login burns the code before its 404.
- `VITE_REGISTRATION_CLOSED` and `VITE_AUTH_CLOSED` are build-time statements, not permissions. The wire still answers `403 auth.REGISTRATION_CLOSED`; closing auth also withdraws login.
- API keys live in `sessionStorage` through `src/lib/storageKeys.ts`. This is an accepted residual risk bounded by strict CSP, no third-party scripts, no unsanitized HTML, explicit save, and `teardownSession()` on logout/session loss/account switch. Never move keys to `localStorage`.
- Logout, definitive 401, and every session-establishing call invoke `teardownSession()` (`src/lib/session.ts`): clear QueryClient, org store, active-org key, and all API-key/multipart-resume keys in both storages. The auth store clears `user`.
- `POST /observability/client-events` is deliberately unauthenticated. Its self-reported `orgId` is attribution only. Client failures and anonymous funnel/page beacons must still land from public pages.

## 3. Org isolation and guard order

- There is no backend current org. `OrgRouteGate` owns page-URL `?orgId=`; `isOrgId` owns shape validation and the org store drops stale persisted ids. Every org-scoped call passes `{ orgId }`, except `/orgs/{orgId}/members*` (path-scoped).
- Guard order is **session → shape → membership**: anonymous `401 auth.UNAUTHENTICATED`; missing/malformed uuid `400 core.INVALID_ARGUMENT`; valid uuid without membership, including unknown org, `403 org.NOT_A_MEMBER`. The mock mirrors this (`mock/server.ts`, `mock/handlers/util.ts`); every mock org id must be a uuid.
- Cross-org resource reads are invisible: a row owned by another org answers the same `404` as a missing row. Never infer existence from 404.
- Entity path params must be named `:modelId`, `:deploymentId`, `:versionId`, `:jobId`, etc. `resolveOrg` steals `:id`/`:orgId`; org scope belongs in the query except path-scoped org/member routes.

## 4. Envelope, errors, and retries

- `peelEnvelope` in `src/lib/transport.ts` is the only `apiFetch` transform. It peels literal `data` layers at most four deep, stops on missing/null/self-reference, and stops at a consumed `{success,data}` envelope so domain fields such as `Notification.data` survive. Siblings are never heuristically selected; each resource module digs its named `*Wire` shape once.
- `ApiError` and `GatewayApiError` share `classifyErrorBody`. Control-plane errors are `{error:{code,message,details?}}`; gateway errors add OpenAI-compatible `type`, `param`, `retry_after`, and `request_id`. Status lives on the response, not in the body. `x-request-id`/`x-trace-id` are lifted onto `ApiError`.
- Display through `formatApiError`; meaning and remediation live in `src/lib/error-taxonomy.ts`. Match code leaves, never message text. Status wins when a code leaf carries two facts (`org.NOT_A_MEMBER` 403 is forbidden, 404 is not-found). Parse `Retry-After` only through `parseRetryAfter`.
- Gateway cold start is `503` plus `Retry-After`: hold, then **exactly one** retry. `429` backs off for the published interval. Mid-stream failures can arrive as `data: {"error":…}` on a 200 stream, so SSE readers branch on frame content as well as status.

## 5. Product promises the console must not invent

### Models, versions, and serverless

- Base weights enter as ModelScope hub links. Tenant writes are LoRA/QLoRA adapters and datasets; `lineageType:"fine_tune"` requires a same-org, available, detected parent. Adapters inherit the parent's detection result and `detectedAt`; label inheritance from `lineageType`/`parentVersionId` (base versions carry no label).
- Model delete is soft and irreversible: the row leaves lists/pickers, but detail and version reads still answer it. Existing deployments keep serving. The UI must not offer undo.
- Deployment release is also irreversible. Pre-delivery reserved windows reverse to balance; served windows do not. The console states the rule from row state and never quotes a refund amount.
- Serverless estimate is free and machine-free. Create is operator-only: gate on metered eligibility and fail closed while loading (`data ?? false`).

### Reserved deployment

- The options menu is a matrix, not three independent lists. It carries no price or machine fact. An empty menu is a `200` refusal packet with `reasons[]` and complete re-sendable `alternatives[]`; render it verbatim and send no quote.
- Quote is always `200`, discriminated by `sellable`. Sellable returns an opaque single-use `handle`, ladder-normalized `echo`, four duration tiers, and startup evidence. Refusal codes are `no_measurement`, `over_limit`, `no_capacity`, `cold_start_over_budget`; classify with `reservedRefusalVerdict`.
- Capacity refusal (`no_capacity` or legacy capacity-shaped `over_limit`) is not over-limit: never advise shrinking a declaration the platform already accepted. Cold-start-over-budget is not transient: never say “try again later.” Budget/sample details come from the platform.
- Purchase body is `{handle,duration,name,projectId?}` only. The handle is the idempotency key; identical replay returns the original deployment, drifted replay is `409 RESERVED_QUOTE_CONSUMED`. Purchase starts deployment; never send a second start.
- Quote `startupEstimate` carries `startupClass` (`hot|cold`) plus a measured window or derived P90, never a quote-time `estimatedReadyAt`. At/above 20 samples it may carry `p90Ms`; below that only observed min/max; no samples means `null`. Do not pool providers or invent a ready time.
- Tenant deployment, training, eval, and billing wires name no machine. No GPU type/count, band, TP/PP, VRAM, rate, markup, or measured cost may reach a request body, rendered surface, or export.

### Training and eval

- Training submit accepts `lora|qlora` only on detected bases ≤40B. Bases over 16B (up to 40B) train only as recorded 8-bit (FP8) checkpoints with LoRA: any non-FP8 large base (explicit 16/32-bit, or `quantization` null/unknown/unquantized) is blocked for both methods, strict FP8+QLoRA is blocked (use LoRA), and ≤16B keeps LoRA/QLoRA. The platform derives the machine; client cards are ignored, no GPU catalog client. Job views are explicit allow-lists, never rest-spreads.
- Resume budget is derived `job.resume={count,limit,resumedFrom}` (render `count/limit`). Verdict order is quota → non-recoverable failure → resume limit → missing checkpoint. OOM is the runner's flag, never an error-text match.
- Training cost preview is one price plus confidence/provenance, not a locked quote. A refused preview carries no price.
- Eval has one customer fee slot: `chargedCny`. Failed-but-drawn runs expose `settledLegs` and billing rows with `id:null, partiallyCharged:true` (`src/lib/evalCharge.ts`). Never show measured cost, rate, or price basis.

### Billing and public price

- Subscriptions, checkout, and cancel routes are retired. Funding is prepaid top-up or contract transfer; auto-top-up is a mandate on the balance, not a subscription.
- Billing renders settled CNY, not card-seconds or machine quantities. Operator ledger copy lives only in `src/locales/operator.*.json`, imported by the Billing chunk.
- Public pricing, sovereignty, and `/calculator` red lines live in [docs/public-rules.md](docs/public-rules.md).

### Navigation and project chain

- Six primary entries lead `src/lib/nav.ts` (ADR-0642); training/eval/settings stay sub-navigation, deep links intact.
- Project chain data → training → eval → go-live only via `?projectId=` filters plus strict published-`projectId` checks; unattributed rows never enter delivery pickers. Version history binds per output version (`candidateVersionId`/`versionId === outputVersionId`); fees come only from `quote.priceCents` and matched `chargedCny`; non-project versions are direct-base; latest-of-each stitching is forbidden (ADR-0643).
- "Datasets used" derives from `datasetId` references by project training/eval — usage evidence, never attribution.
- `ServiceAccessPanel` consolidates deployment status/term/keys/debug/observability/renew; billing leads with `BillingSummary` (real balance/orders only).
- Generated `TrainingJob` omits the API's `projectId` — carry it into eval/deploy; org switch clears selections. Quotes are integer `priceCents` (windows ≠ missing quotes); eval `chargedCny` pairs by question index.
- Public mobile carries no console entry points; invite-only docs key shortcut is signed-in desktop only.

## 6. Flow constraints

- Upload is content-addressed: worker sha256 → init → direct PUT → complete. `exists:true` means skip PUT. Echo `requiredHeaders` verbatim because fresh writes are `overwrite:"deny"`. `complete` re-hashes; mismatch deletes the object.
- Multipart uses the server-returned `partSize`; request signed parts in batches, preserve ETag quotes, and reconcile with `list-parts` after resume. Never presign every part up front.
- Egress uses per-blob presigned GET streamed to a Blob to preserve the filename.
- Training progress is `GET /observability/training/:jobId`; detail returns `{job}` only. Polling uses `useOrgQuery`/`pollWhile` until a terminal state from `src/lib/states.ts`; cadence comes from `src/lib/constants.ts`.
- `readSSE` yields spec frames and filters `[DONE]`; named `event:` frames and inline error frames remain visible to the caller.

## 7. Console-specific rules

- **Members:** `/orgs/{orgId}/members*` is path-scoped; do not inject `?orgId=`. Mutations require owner/admin and fail with `org.NOT_OWNER`/`org.INSUFFICIENT_ROLE`; the last owner cannot be demoted or removed.
- **Invoices:** console supports the trade path only. `outTradeNo` and `orderId` are XOR on the wire; amount/number/issued date stay null until issued.
- **Notifications:** action links live in `data.actionUrl`, never `inApp.url`. Only console-relative `/…` paths are allowed; reject `//host`, backslash variants, controls, whitespace, and absolute URLs. `unreadTotal` is org-wide and unaffected by status/cursor.
- **Announcements:** org-less and shared pre/post login. Dismissal is keyed by announcement id, not a boolean. Public failure falls back to static copy; console failure uses the page error/refetch pattern. Only the first pinned row escalates to the global banner.
- **Audit:** read-only keyset ledger (`id` descending cursor). `total` includes the cursor condition, so only page one is a true total. `action` matches exactly or as `family.*`; the platform derives resource type/id.
- **Confirmation:** two tiers only — default identity+consequence modal, and typed-token tier 3 for irreversible actions. No tier 1/undo; colour variant never changes friction.

Run modes, env, proxy, security headers, and real-backend bring-up belong in `docs/deploy.md`, not here.
