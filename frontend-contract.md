---
doc-type: contract
status: living
owner: src/lib/resources/
last-verified: 2026-12-28
verified-against: 61adb0f6045a568972c0419d91906a064cd5fdba
verified-worktree: true
watch-paths:
  - openapi.yaml
  - src/lib/api.ts
  - src/lib/transport.ts
  - src/lib/resources/**
  - src/types/wire-contract.ts
  - src/lib/states.ts
  - src/lib/constants.ts
  - src/lib/error-taxonomy.ts
  - src/lib/session.ts
  - src/lib/upload.ts
  - src/lib/request-policy.ts
  - mock/**/*.ts
trigger: changing transport, auth, org scoping, wire shapes, lifecycle flows, or console-only API semantics
---

# Frontend contract

The backend repo's `docs/api-contract.md` is normative for the wire. This file keeps only console-side semantics that OpenAPI cannot express: guard order, retry/stream behavior, ownership boundaries, and product promises. Do not copy schemas, error catalogs, state graphs, or backend runbooks here.

Repo paths below are frontend paths unless explicitly marked backend. `openapi.yaml` is synced read-only; `src/types/wire-contract.ts` pins resource wire key sets against it.

## 1. URL and transport ownership

- Call sites pass unprefixed paths. `buildUrl` prepends `VITE_API_BASE + /api`, rejects absolute paths, and throws on a caller-supplied `/api` prefix. Only `/health` and `/ready` stay at root.
- Control plane uses `apiFetch`: `credentials:"include"`, HttpOnly session cookie, org scope via `{ orgId }`.
- Gateway uses `gatewayFetch`: `Authorization: Bearer sk-*`, `credentials:"omit"`, `/v1/*`, POST only. `model` is the deployment **name**, never id or version id.
- A guarded 401 triggers exactly one single-flight `POST /auth/refresh` and one replay. Auth endpoints are exempt; FormData bodies cannot replay. `Protected` owns the final unauthenticated redirect.

## 2. Auth and session semantics

- The console signs in with phone OTP only. Login and registration are separate surfaces because every successful verify consumes the code; an unregistered login burns the code before its 404.
- `VITE_REGISTRATION_CLOSED` and `VITE_AUTH_CLOSED` are build-time statements, not permissions. The wire still answers `403 auth.REGISTRATION_CLOSED`; closing auth also withdraws login.
- API keys live in `sessionStorage` through `src/lib/storageKeys.ts`. This is an accepted residual risk bounded by strict CSP, no third-party scripts, no unsanitized HTML, explicit save, and `teardownSession()` on logout/session loss/account switch. Never move keys to `localStorage`.
- `POST /observability/client-events` is deliberately unauthenticated. Its self-reported `orgId` is attribution only. Client failures and anonymous funnel/page beacons must still land from public pages.

## 3. Org isolation and guard order

- There is no backend current org. `OrgRouteGate` owns page-URL `?orgId=`; every org-scoped call passes `{ orgId }`. The members resource is the exception: org id is a path segment.
- Guard order is **session → shape → membership**: anonymous `401 auth.UNAUTHENTICATED`; missing/malformed uuid `400 core.INVALID_ARGUMENT`; valid uuid without membership, including unknown org, `403 org.NOT_A_MEMBER`.
- Cross-org resource reads are invisible: a row owned by another org answers the same `404` as a missing row. Never infer existence from 404.
- Entity path params must be named `:modelId`, `:deploymentId`, `:versionId`, `:jobId`, etc. `resolveOrg` steals `:id`/`:orgId`; org scope belongs in the query except path-scoped org/member routes.

## 4. Envelope, errors, and retries

- `peelEnvelope` in `src/lib/transport.ts` is the only `apiFetch` transform. It peels literal `data` layers at most four deep, stops on missing/null/self-reference, and stops at a consumed `{success,data}` envelope so domain fields such as `Notification.data` survive. Siblings are never heuristically selected; each resource module digs its named `*Wire` shape once.
- Control-plane errors are `{error:{code,message,details?}}`; gateway errors add OpenAI-compatible `type`, `param`, `retry_after`, and `request_id`. Status lives on the response, not in the body. `x-request-id`/`x-trace-id` are lifted onto `ApiError`.
- Display through `formatApiError`; meaning and remediation live in `src/lib/error-taxonomy.ts`. Match code leaves, never message text. Parse `Retry-After` only through `parseRetryAfter`.
- Gateway cold start is `503` plus `Retry-After`: hold, then **exactly one** retry. `429` backs off for the published interval. Mid-stream failures can arrive as `data: {"error":…}` on a 200 stream, so SSE readers branch on frame content as well as status.

## 5. Product promises the console must not invent

### Models and versions

- Base weights enter as ModelScope hub links. Tenant writes are LoRA/QLoRA adapters and datasets; `lineageType:"fine_tune"` requires a same-org, available, detected parent. Adapters inherit the parent's detection result and its `detectedAt`.
- Model delete is soft and irreversible: the row leaves lists/pickers, but detail and version reads still answer it. Existing deployments keep serving. The UI must not offer undo.
- Deployment release is also irreversible. Pre-delivery reserved windows reverse to balance; served windows do not. The console states the rule from row state and never quotes a refund amount.

### Reserved deployment

- The options menu is a matrix, not three independent lists. It carries no price or machine fact. An empty menu is a `200` refusal packet with `reasons[]` and complete re-sendable `alternatives[]`; render it verbatim and send no quote.
- Quote is always `200`, discriminated by `sellable`. Sellable returns an opaque single-use `handle`, ladder-normalized `echo`, four duration tiers, and startup evidence. Refusal codes are `no_measurement`, `over_limit`, `no_capacity`, `cold_start_over_budget`.
- Capacity refusal is not over-limit: never advise shrinking a declaration the platform already accepted. Cold-start-over-budget is not transient: never say “try again later.” Budget/sample details come from the platform.
- Purchase body is `{handle,duration,name,projectId?}` only. The handle is the idempotency key; identical replay returns the original deployment, drifted replay is `409 RESERVED_QUOTE_CONSUMED`. Purchase starts deployment; never send a second start.
- Quote `startupEstimate` is a measured window or derived P90, never a quote-time ETA. At/above 20 samples it may carry `p90Ms`; below that only observed min/max; no samples means `null`. Do not pool providers or invent a ready time.
- Tenant deployment, training, eval, and billing wires name no machine. No GPU type/count, band, TP/PP, VRAM, rate, markup, or measured cost may reach a request body, rendered surface, or export.

### Training and eval

- Training submit accepts `lora|qlora` only on detected bases ≤40B. Bases over 16B (up to 40B) train only as recorded 8-bit (FP8) checkpoints with LoRA: any non-FP8 large base (explicit 16/32-bit, or `quantization` null/unknown/unquantized — plain BF16 large bases commonly record null) is blocked client-side for both methods, strict FP8 + QLoRA is blocked with LoRA guidance, and bases ≤16B keep the existing LoRA/QLoRA path. The platform derives the machine; a client-supplied card is ignored. Resume verdict order is quota → non-recoverable failure → resume limit → missing checkpoint. OOM is the runner's flag, never an error-text match.
- Training cost preview is one price plus confidence/provenance, not a locked quote. A refused preview carries no price.
- Eval has one customer fee slot: `chargedCny`. A failed run's already-settled legs remain visible through `settledLegs` and billing rows with `id:null, partiallyCharged:true`. Never show measured cost, rate, or price basis.

### Billing and public price

- Subscriptions, checkout, and cancel routes are retired. Funding is prepaid top-up or contract transfer; auto-top-up is a mandate on the balance, not a subscription.
- The console quote is the commitment. Landing/calculator read the generated public rate card and publish a floor (“起”); no measurement means “按需报价.” A hand-kept public price table is forbidden.
- Billing renders settled CNY, not card-seconds or machine quantities. Operator card-hour ledgers stay operator-only.

## 6. Flow constraints

- Upload is content-addressed: client sha256 → init → direct PUT → complete. `exists:true` means skip PUT. Echo `requiredHeaders` verbatim because fresh writes are `overwrite:"deny"`. `complete` re-hashes; mismatch deletes the object.
- Multipart uses the server-returned `partSize`; request signed parts in batches, preserve ETag quotes, and reconcile with `list-parts` after resume. Never presign every part up front.
- Training progress is `GET /observability/training/:jobId`; the detail route returns the job row only. Poll cadence and terminal sets come from `src/lib/states.ts` / `src/lib/constants.ts`.
- `readSSE` yields spec frames and filters `[DONE]`; named `event:` frames and inline error frames remain visible to the caller.

## 7. Console-specific routes

- **Members:** `/orgs/{orgId}/members*` is path-scoped; do not inject `?orgId=`. Mutations require owner/admin and fail with `org.NOT_OWNER`/`org.INSUFFICIENT_ROLE`; the last owner cannot be demoted or removed.
- **Invoices:** the console deliberately supports the trade path only. `outTradeNo` and `orderId` are XOR on the wire; amount/number/issued date stay null until issued.
- **Notifications:** action links live in `data.actionUrl`, never `inApp.url`. Only console-relative `/…` paths are allowed; reject `//host`, backslash variants, controls, whitespace, and absolute URLs. `unreadTotal` is org-wide and unaffected by status/cursor.
- **Announcements:** org-less and shared pre/post login. Dismissal is keyed by announcement id, not a boolean. Public failure falls back to static copy; console failure uses the page error/refetch pattern. Only the first pinned row escalates to the global banner.
- **Calculator:** public and client-side. It may call the session probe and anonymous beacon only, never a pricing endpoint. Self-host cost is one reader-supplied monthly number, empty by default; empty renders “—”, never ¥0.
- **Audit:** read-only keyset ledger. `total` includes the cursor condition, so only page one is a true total. `action` matches exactly or as `family.*`; the platform derives resource type/id.

Run modes, env, proxy, security headers, and real-backend bring-up belong in `docs/deploy.md` and the backend README, not here.
