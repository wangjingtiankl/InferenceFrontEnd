---
last-verified: 2026-10-24
verified-against: cace308661715028e15fdc6176d86a6dbd428137
agent-audience: contract
paths-scope: backend
---

# Frontend Contract — Togence

> **Audience:** separate frontend team, black-box. Works without cloning the repo — `openapi.yaml` is the machine-readable source (the backend repo keeps it under `docs/`; the frontend repo has a synced copy at its root); this doc is the semantics the YAML can't capture.
> **Repo paths:** `docs/…`, `src/index.ts`, `src/composition/index.ts` below refer to the **backend** repo (`F:/InferenceAndTrain`). The frontend repo (`F:/InferenceFrontEnd`) syncs `openapi.yaml` to its root (`pnpm sync:openapi`) and generates types via `pnpm gen:types` → `src/types/openapi.d.ts`.
> **Servers:** `http://localhost:3000` (dev, `pnpm dev`) proxied by Vite `:5173` → same-origin; prod `https://togence.com`.
> **API namespace:** every endpoint this document names is served under `/api` (backend `createServer({ basePath: '/api' })`) — a table row `GET /models` means wire `GET /api/models`, gateway `POST /v1/chat/completions` means `POST /api/v1/chat/completions`, and an OpenAI-compatible client points at `base_url = https://togence.com/api/v1`. The only exceptions are the core probes `/health` `/ready`, which stay at root. Console code never writes the prefix — `apiFetch`/`gatewayFetch` join `VITE_API_BASE` + `/api` in `src/lib/api.ts` (`VITE_API_BASE` is the origin/base only).

## 1. How to consume

> **Two copies of this contract exist, and they are not the same document.** The backend copy (`F:/InferenceAndTrain/docs/api-contract.md`) is **normative for the wire** — it is regenerated alongside the routes, it carries the full error-code catalog (27 rows vs the 16 this file once had), and it holds sections this copy does not: **§6.3 Eval run 4-state**, **§7.5 Eval — candidate vs base**, **§8.1 Billing model**, **§8.2 Sovereignty copy**, **§8.3 Notification `data.actionUrl` carrier**. This copy is normative for the **console side**: §2.2.1, §2.3 (phone OTP — the backend copy states only the cookie/phone-only rule in its §2.1; the flow lives here), §4.1 (the console's own envelope/peel contract), §9 (run modes + surface map), §12–§16 (org members, invoicing, retired subscription, notifications inbox — none of which exist in the backend copy). Sections §6.1, §6.2, §7.1b and §7.5 exist in both but with different scope: the backend copy states the server-side contract, this one adds what the console must enforce. Numbering diverges after §8 — the backend copy's §9–§11 are its own dev-env/console/checklist sections and are *not* this file's §9. Do not assume a section number means the same thing in both files.
> Where this copy keeps only a pointer (heading present, body deliberately absent), the text lives once — in the backend copy. Read it there; do not restate it here.

```bash
# 1. Typed client (single command)
npx openapi-typescript docs/openapi.yaml -o src/api.d.ts
# or
npm i @saaskit/client   # framework typed client
```

* `openapi.yaml` generated from `src/modules/*/module.ts` declarative `routes[]` + `service.ts` Zod. Do not hand-edit — CI regenerates. Drift = bug. The console keeps a synced copy at its repo root (`pnpm sync:openapi`, drift-checked by `pnpm sync:openapi:check`), so this file never restates schemas. The `public/` pair is a separate FILTERED artifact the same sync emits — `public/openapi.yaml` + `public/openapi.json` carry only the external-consumable surface (`/api/v1/*` + `/health`/`/ready`, bearerAuth-only) and feed the public `/docs` page; the repo-root copy stays the full contract + types source.
* Framework modules (`@saaskit/module-auth/org/billing/api-keys`) are summarized in YAML; product modules are exhaustive. Ask backend if a path is missing — not `interface-contracts.md` (internal provider contracts, not HTTP).

## 2. Auth — two surfaces, do not mix

### 2.1 Control plane (everything except `POST /v1/*`) — HttpOnly cookie

```
GET  /auth/me                             → {user} or 401 auth.UNAUTHENTICATED
POST /auth/logout                         → clears cookie
POST /auth/refresh                        → 200 {user} + rotated Set-Cookie; 401 when no valid session
POST /auth/phone/*                        → see §2.3 (phone OTP — the console's only sign-in surface)
```

* **The console signs in with phone OTP only.** The backend still serves `POST /auth/login {email,password}` and `POST /auth/register {email,password,name}` (the mock implements them; `docs/deploy.md`'s smoke test mints a session with them), but no console code path reaches them: `src/pages/Login.tsx` / `src/pages/Register.tsx` render `PhoneAuthForm` and nothing else, and `src/stores/auth.ts` exposes no email-credential method.
* Frontend sends **nothing** — browser sends cookie automatically when `credentials: "include"` + same-origin. Vite dev proxy (frontend repo `vite.config.ts` proxies `/api` + `/health` + `/ready` to `:3000`) makes `fetch("/api/models?orgId=…", {credentials:"include"})` just work. No `Authorization` header, no token storage, no CORS in dev.
* `401 auth.UNAUTHENTICATED` = no/invalid cookie (expired). Redirect to login.
* **Reactive session renewal:** `apiFetch` (`src/lib/api.ts`) answers a 401 on a guarded resource with ONE single-flight `POST /auth/refresh`, then replays the original request with the rotated cookie. Refresh failure rethrows the original 401 — `Protected`'s redirect to `/login` stays the single owner of the unauthenticated transition. Auth-flow and session-probe paths are exempt (`/auth/refresh|logout|me`, `/auth/phone/*`): a phone-OTP 401 is a flow answer (e.g. wrong code), not a stale cookie, and a replayed verify would burn a second attempt on the same OTP. FormData bodies cannot replay (stream consumed) and surface the 401 directly.

```ts
// console pattern — src/lib/api.ts apiFetch wraps this (and prefixes /api)
// sign-in (session cookie set by response; browser stores it)
await fetch("/api/auth/phone/login", { method:"POST", credentials:"include", headers:{"Content-Type":"application/json"}, body: JSON.stringify({phone, code}) })
// every subsequent call: cookie auto-sent
const { models } = await (await fetch("/api/models?orgId="+orgId, {credentials:"include"})).json()
```

Raw fetch equivalent: `fetch("/api/models?orgId="+orgId, {credentials:"include"})`

### 2.2 Inference gateway (`POST /v1/*`) — API key only

Normative text lives once in the backend copy (§2.2 — the `POST /api-keys` issue flow, bearer-only rule, and the raw `fetch` example); it is byte-identical here, so it is not restated. Console-side obligations, which are this repo's: `gatewayFetch` sends `Authorization: Bearer sk-*` with `credentials:"omit"` (`src/lib/api.ts`), the key is org-scoped so `?orgId=` is not sent, and `model` is the deployment **name**, never the id — enforced by the Playground's deployment picker (`src/pages/Playground.tsx`) and the `focus-model-field` error action (`src/lib/error-taxonomy.ts`). See §2.2.1 for the one non-auth endpoint that is deliberately unauthenticated.

* **Key storage is an accepted residual risk, deliberately contained (2026-10-01 security review):** the console holds the org's `sk-*` key in `sessionStorage` (`togence:api-key:{orgId}`, via `src/lib/utils.ts`) — browser storage is readable by any script running in the origin, so this is safe only because the console's XSS surface is squeezed shut: header-delivered CSP with `script-src 'self'` (no inline/eval scripts anywhere), zero third-party JS, and no unsanitized HTML sinks (the one `dangerouslySetInnerHTML`, JsonViewer, is escape-then-wrap). Keys are written only on explicit Save/create, die with the tab, and `teardownSession()` wipes them plus the multipart resume entries on logout/session-loss/account-switch. Never "upgrade" the key to `localStorage` and never relax those CSP terms without re-visiting this decision.

### 2.2.1 The one unauthenticated non-auth endpoint

`POST /api/observability/client-events` — the client beacon (`src/lib/report.ts`) deliberately bypasses `apiFetch`: bare `fetch`/`sendBeacon`, no `?orgId=` (self-reported `orgId` field is attribution only, never authorization). Login-page crashes must still land. Cookie note: the fetch fallback sets `credentials:'omit'`, but same-origin `sendBeacon` rides cookies per spec — the route never reads the session, so nothing here is auth-gated or cookie-attributed. It carries two kinds of payload: the console error kinds (`window_error` / `unhandled_rejection` / `error_boundary` / `api_error`) and, since 2026-10-12, `funnel_step` — the anonymous acquisition milestone (§18.1). For `funnel_step` the label must be in `extra.step` and in the backend's frozen `FUNNEL_STEPS` set (`src/modules/analytics/service.ts`), else the route returns `400`; the enum is exported in the OpenAPI body, so `src/lib/report.ts` pins its local copy with an `AssertEqual` against the generated type. Server bounds: 120/min per IP, 32 KiB body cap, per-field truncation → `202`; `4xx/429/413` responses are ignored client-side.

### 2.3 Phone OTP auth (SMS code — the primary login surface)

```
POST /auth/phone/send-code {phone}              → 200 {phone, expiresAt}      (rate limited, see below)
POST /auth/phone/login    {phone, code}         → 200 {user} + Set-Cookie     (unregistered → 404 auth.USER_NOT_FOUND)
POST /auth/phone/register {phone, code, name?}  → 201 {user} + Set-Cookie     (phoneVerified: true; email synthesized as <phone>@phone.local)
POST /auth/phone/verify   {phone, code}         → 200 {phone}                 (standalone check — also consumes)
POST /auth/phone/bind     {phone, code}         → 200 {user}                  (requires session)
```

* **Phone format:** E.164 (`+86…`) or an 11-digit mainland number (`138…`, `+86` prepended server-side); anything else → `400 auth.INVALID_PHONE`.
* **One OTP per verify.** Every successful verify — login, register, bind, verify — CONSUMES the code. A login attempt against an unregistered number therefore burns the code before the 404 lands; auto-falling back from login to register inside one form would force a fresh send and hit the 60s resend interval (`429 auth.OTP_RATE_LIMITED`). The console splits the two surfaces up front instead: `/login` posts to `login`, `/register` posts to `register` (shared `src/components/PhoneAuthForm.tsx`, `mode` prop); a wrong-surface attempt surfaces the mapped error below and needs a new code.
* **Rate limits (module-auth defaults):** 60s resend interval per phone and 5 sends/hour per phone (`auth.OTP_RATE_LIMITED`, 429), 5 wrong attempts per OTP (`auth.OTP_ATTEMPTS_EXCEEDED`, 429), 20 phone-route requests/min per client IP. Codes are 6 digits (configurable), expire after 300s.
* **Console error mapping** (`src/lib/error-taxonomy.ts`, scope `auth` — matched before the generic 401/400 branches):

| Code | Status | Console copy |
|---|---|---|
| `auth.USER_NOT_FOUND` | 404 | "No account for this phone — sign up first" (links to `/register`) |
| `auth.PHONE_TAKEN` | 409 | "already registered — try signing in" |
| `auth.INVALID_PHONE` | 400 | invalid-number copy |
| `auth.INVALID_OTP` / `auth.OTP_EXPIRED` | 401/410 | code-incorrect-or-expired copy (401 = wrong code or replay of a consumed code; 410 = unconsumed but expired) |
| `auth.OTP_RATE_LIMITED` / `auth.OTP_ATTEMPTS_EXCEEDED` | 429 | rate-limited copy (uses `Retry-After` when the in-memory limiter sent one) |
| `auth.SMS_PROVIDER_ERROR` / `auth.SMS_NOT_CONFIGURED` | 502/501 | SMS-unavailable copy (501 = no `SMS_ALIYUN_*` / `PHONE_AUTH_ENABLED` unset on the backend) |

* **The email/password path is gone (2026-10-22).** The console signs in with phone OTP only: `src/pages/Login.tsx` and `src/pages/Register.tsx` render `PhoneAuthForm` and nothing else, `src/stores/auth.ts` exposes no email-credential method, and the email/password copy is out of both locales. The backend's `POST /auth/login` / `POST /auth/register` are untouched (the mock implements them too) — they are just not a console surface anymore.
* **`devCode` — mock only:** the embedded mock (`mock/` — see `mock/README.md`) has no SMS channel, so its `send-code` response carries an extra `devCode` field holding the OTP so the flow is clickable locally; `PhoneAuthForm` renders it as a hint. The real backend NEVER returns `devCode` — without `SMS_ALIYUN_*` it engages a dev log stub (`sms-console-dev`) that prints OTPs to the SERVER console when `NODE_ENV !== 'production'` (production never stubs: absent config → `501 SMS_NOT_CONFIGURED`).

## 3. Org & tenant isolation

* No backend "current org". Frontend owns `activeOrgId` in `localStorage` (`ACTIVE_ORG_KEY="togence:active-org"` — the literal lives in the `src/lib/storageKeys.ts` registry; `constants.ts` re-exports it — the console replaced the backend's removed `web/App.tsx` scaffold). `useOrgSwitcher(api)` pattern: list `/orgs`, store choice, pass `?orgId=` on every org-scoped call.
* `resolveOrg` steals route params named `:id`/`:orgId` → **entity params must be `:modelId/:deploymentId/:versionId/:jobId`**, org travels in query. Your calls **always** `?orgId=${activeOrgId}`. Missing → `400 core.INVALID_ARGUMENT` or wrong org.
* Cross-org access is **invisible**: `GET /models/:modelId?orgId=otherOrg` where row belongs to `myOrg` → `404 model-registry.MODEL_NOT_FOUND` (not `403`). Do not treat `404` as "doesn't exist" vs "no access" — same code for both (single-mechanism isolation, no RLS). Frontend shows "Not found" uniformly.
* Tenant isolation verified by `test/isolation-proof.test.ts` (explicit `WHERE org_id=$1` in every query).

## 4. Errors, rate limits, retries

### 4.1 Envelope

Control plane + products (SaasKit `err()` envelope — the global `onError` wraps every thrown error this way):
```json
{ "success": false, "error": { "code":"model-registry.MODEL_NOT_FOUND", "message":"Model … not found" } }
```
`error.code` is wire contract (`domain.CODE`, never changes); HTTP status lives only on the status line (no `status` field in the body). Zod validation → `400 core.INVALID_ARGUMENT` with `error.details` (issues array). Control-plane `error` never carries `type` — that field is the discriminator for the gateway shape below.

Gateway `POST /v1/*`:
```json
{ "error": { "type":"rate_limit_error", "message":"…", "code":"api-gateway.TOKEN_RATE_LIMITED", "param":null, "retry_after": 12, "request_id":"01J…" } }
```
`type` is OpenAI-compatible (`invalid_request_error|authentication_error|not_found_error|overloaded_error|rate_limit_error|api_error`). **Correlation:** every gateway response carries `x-request-id` (ULID — join key into `analytics_inference_requests`); error envelopes additionally carry `error.request_id`; every CP response (gateway included) carries `x-trace-id`. `apiFetch`/`gatewayFetch` lift these onto `ApiError.requestId`/`traceId`.

### 4.2 Full code catalog (products — framework adds `auth.*`/`billing.*`/`core.*`)

Full catalog lives once, in the backend copy (§4.2) — and that copy is the **superset**: it carries every `eval.*` code plus the ADR-0045 additions (`model-registry.INVALID_BASE_VERSION` + the now-operator-only weight-upload `OPERATOR_ONLY`, `training-lifecycle.METHOD_OUT_OF_SCOPE`/`BASE_MODEL_OUT_OF_SCOPE`, `deployment-lifecycle.UPSTREAM_MODEL_UNREACHABLE`). Do not maintain a second list here; `src/lib/error-taxonomy.ts` is this repo's single home for `code → kind/action/copy`, and it matches on the code leaf only.

The rows below are kept because they are console behavior the backend copy does not spell out:

| Code | Status | When | UI |
|---|---|---|---|
| `api-gateway.QUOTA_EXCEEDED` / `training-lifecycle.QUOTA_EXCEEDED` / `eval.QUOTA_EXCEEDED` (balance refusal) / `pool-management.RESERVATION_BALANCE_REFUSED` | 429 | consumption gate: overdue terms / receivables ≥ ¥500 / exhausted pool — refusal reason `balance` | "top up or settle outstanding invoice" copy; honor `Retry-After` |
| `storage-billing.*` / `inference-billing.PRICING_NOT_FOUND` | 404 | priced catalog missing | contact ops |
| `deployment-lifecycle.UPSTREAM_MODEL_UNREACHABLE` | failure detail (row `failed`) | deployed hub-linked version whose ModelScope repo is dead (ADR-0045: no OSS fallback — re-import is the fix) | `error-taxonomy` matches the code leaf and renders the remediation copy (`deployments.error.upstreamUnreachable`) — never string-match the message |

### 4.3 Rate limits & cold start

* Gateway: dual bucket per deployment per key — `requests/min` + `tokens/min` (`createRateLimiter`). Headers: `Retry-After` seconds on `429`. Frontend should queue or backoff, show "rate limited, retry in Xs".
* Deployment cold start: `POST /v1/*` while `scaled_to_zero → cold_starting → provisioning` → `503` with `Retry-After: 5` + `coldStartHoldThresholdMs=5000`. Frontend retries after delay (white in `test/api-gateway-token-quota.e2e.test.ts`). `GET /deployments/:id` polls state — show spinner during `provisioning|loading|cold_starting`.

## 5. Domain models (wire → `components.schemas` in YAML)

* **Model** `active|deprecated|deleted` — container, `defaultVersionId` nullable.
* **ModelVersion** `validating|available|failed|deprecated|deleted`, `visibility private|public`, `lineageType upload|fine_tune|null` (null = pre-ADR-0045 rows), `parentVersionId` nullable (set on `fine_tune` adapters — they inherit the parent's `detectionResult` and land `available` in one call), `source upload|hub` (+ `hubRef` `{repoId}@{revision}` when hub), `manifestUri` = `models/{org}/{model}/{version}/manifest.json` (object storage), `detectionResult` nullable (see below).
* **DetectionResult** `family` (`llama…other`), `architecture` nullable, `parameterCount` (B), `confidence high|medium|low|very_low`, `compatibleRuntimes` priority-ordered, `minVramMb`, `detectedVia` 1-5 (see `src/modules/model-detection/service.ts`).
* **Deployment** `state` 9-state, `billingMode` (`metered|internal|prepaid`), `keepWarm`, `reservedUntil` (Track B window end; null on metered/internal rows), `endpointUrl` null until `ready`, and — **ADR-0052** — the PURCHASE PROMISE: `declaredSpec` `{speedTps, contextLength, peakConcurrency}` + `reservedDuration` (`day|week|month|quarter`), both nullable. The row LOST `gpuType` / `gpuCount` / `tensorParallelSize` / `pipelineParallelSize` / `runtimeConfig` / `idleTimeoutSeconds` (ADR-0052 decision 2): the tenant-facing entity names no machine fact. A legacy row (bought before #47) carries `declaredSpec: null` and `reservedDuration: null` — the console renders it as a 历史包 badge and never gives it an invented promise. **No `pricing` on the wire** (issue 11 item 3; re-affirmed by ADR-0041) — the row keeps the pricing snapshot server-side; the tenant-facing price surface is `POST /deployments/reserved/quote` (§7.2, ADR-0052 — the buyer declares usage; the response names no machine fact).
* **Dataset** `jsonl|csv|parquet|hf_dataset`, `schema.fields`, `rowCount`, `manifestUri`.
* **TrainingJob** 10-state, `method sft|dpo|lora|qlora|full_ft|ppo` (wire enum kept for historical rows), `hyperparameters`, `spec`, `outputVersionId` null until `completed`. **Submit accepts `lora|qlora` only, on bases with `parameterCount` ≤14 (billions — the `DetectionResult.parameterCount` unit; 7 means 7B) with a detection result (ADR-0045)** — anything else answers `400 training-lifecycle.METHOD_OUT_OF_SCOPE` / `training-lifecycle.BASE_MODEL_OUT_OF_SCOPE`; the console's method picker offers LoRA/QLoRA only.
* **The tenant's training wire names no machine (ADR-0052 §the training face, 2026-10-21).** The tenant declares the JOB — base version, dataset, method, hyperparameters — and the platform declares the MACHINE: the submit body carries **no `gpuType`, no `gpuCount`**, and the job entity, the list, the detail and the training progress read publish **no card** (the row keeps the card as the platform's fulfilment fact; the console never sees it). The platform derives the card class and the card count from the base's own footprint (weights at the method's precision + the activation allowance), the published band rates and the card-count ladder, and refuses a job no published class can host with `422 training-lifecycle.NO_MACHINE` (the refusal names the METHOD to switch, never a card). A card in a request body is ignored, never honoured.
* **Checkpoint / Progress** `metrics {loss,…}`, `currentStep/totalSteps`.
* **EvalRun** 4-state (backend copy §6.3), `scorer`, `examplesCount`, `candidateSummary`/`baseSummary` null until their leg settles, `report` only on `completed`. Two shapes since ADR-0050: `mode paired|single`, and `baseVersionId` is non-null **iff** `mode='paired'` — a DB CHECK enforces the equivalence, so consumers read the nullability instead of re-checking mode. `EvalReport` mirrors it: `base` and `comparison` are present on paired runs only, while single runs carry `passRateStats` (`n`, `requestedExamples`, `passedCount`, Wilson `interval`, one customer-facing `measurement` sentence) beside the one leg. The console still *submits* paired only — `src/pages/eval/useEvalCreate.ts` requires both legs and never sends `mode` — while `src/pages/EvalDetail.tsx` and the `Eval` list render both.
* **The tenant's eval wire is a PROMISE and a PRICE (map #40, decisions #58/#61/#62, 2026-10-20).** The card an eval ran on, the card-seconds, the formation and the price's basis are the platform's own record and do **not** travel: `EvalRun` has no `gpuType`, a leg summary is `{leg, versionId, avgScore, passRate, passedCount, totalCount, chargedCny}` and nothing else, and `run.quote` is the white-labelled `{priceCents, chargedOn, tier, samples, expectedWallSeconds}` — the tier's CLAIM rides along, its basis does not. **One fee slot:** `chargedCny` is what the customer was actually charged — at the run level, on a leg (null for a run that bought a tier: its price was locked once for the run) and on the billing row. The tenant never sees the measured cost, the rate, or the words 「档位」/「实测」. **A failed run's accrued debits are visible (#62):** `GET /eval/runs/:id` carries `settledLegs` (`{leg, chargedCny}[]`, null for a tier-bought run) and `GET /billing/eval/charges` carries the failed run as a row with `id: null` and `partiallyCharged: true` — the money left the wallet, so the console states it. `src/lib/evalCharge.ts` owns the marker predicate (`isPartiallyChargedEvalRun`); `src/pages/Eval.tsx`, `src/pages/EvalDetail.tsx` and `src/pages/billing/EvalChargesCard.tsx` render it.
* **The tenant's billing wire names no card, and its price is the QUOTE (ADR-0052 §billing face, 2026-10-21).** `GET /billing/inference/lines` publishes `{id, kind, deploymentId, requestId, cycleId, jobId, billedGpuSeconds, costCny, isColdStart, forwardPassSeconds, coldStartSeconds, activeSeconds, idleSeconds, grantSources, billedAt}` — **no `gpuType`, no `gpuCount`**: the card stays on the billing row as the metering basis, and the tenant sees what it COST. **The metered quantity itself is retired from every customer face (product ruling, 2026-10-23):** `billedGpuSeconds` stays on the wire as the platform's own metering basis, but the console renders **no** card-second quantity — the billing lines table drops its `billedGpuSeconds` column, the inference/training usage aggregates are not read, and the only customer-facing number on the billing face is the settled CNY amount (`costCny`, the storage charge). Retiring the unit on the wire (drop `billedGpuSeconds`, switch the inference/training aggregates to CNY, rename the `*_gpu_seconds` meter keys) is the backend's own change — this repo does not edit it. The published band table is retired with its read face: `GET /deployments/reserved/packages` is gone (backend and mock — the mock does not mount the route at all), so the console publishes no band × duration price; a tenant's price is the quote for its own declaration (`POST /deployments/reserved/quote`) and, for an endpoint already bought, `GET /deployments/:id/reserved-price`. The operator card-hour ledger (`pricing.desc.*`, operator-only, ADR-0041) is untouched. The public landing/calculator price mirror is retired too — the public face publishes a generated rate card keyed by a declared workload (§18).
* All timestamps `ISO8601` strings (DB `Date` → wire `string`). IDs `ULID` (`@saaskit/shared`).

## 6. State machines — what UI must enforce

### 6.1 Deployment 9-state (frozen `src/modules/deployment-lifecycle/state-machine.ts`)

The diagram and the per-state UI/polling table live once, in the backend copy §6.1 — byte-identical to what used to be here, so they are not restated. Two things this copy must pin down, because the backend copy gets them wrong or states them differently:

* **The machine has 9 states, not 8.** The backend copy's heading still reads "Deployment 8-state" while its own body lists all nine (`creating → provisioning → loading → ready → idle → scaling_down → scaled_to_zero → cold_starting`, plus `failed`). `openapi.yaml` is the machine-readable source and agrees on nine. Don't "correct" this repo to eight.
* **This repo's authority for what the UI may do is code, not prose:** the enums, the pollable/active state sets and the flow order live in `src/lib/states.ts` (`DEPLOYMENT_MAIN_FLOW`, `DEPLOYMENT_IDLE_BRANCH`, `DEPLOYMENT_AUX_STATES`; the pollable set is reached through the `isDeploymentPollable` predicate); pages must import them, never re-declare a state set locally (`AGENTS.md` §Boundaries). The rendered state strip is `src/pages/deployments/DeploymentStateDiagram.tsx`; the 5s poll interval is `DEPLOYMENT_POLL_MS` in `src/lib/constants.ts`. `409 INVALID_STATE_TRANSITION` on an illegal `PATCH` is surfaced by `src/lib/error-taxonomy.ts`.

### 6.2 Training job 10-state (frozen `src/modules/training-lifecycle/service.ts`)

Same rule as §6.1 — the mermaid graph and the CTA/guard table live in the backend copy §6.2 and are not duplicated here. Console-side: `src/lib/states.ts` owns the ten states and their roles, `TRAINING_POLL_MS = 5000` is the poll cadence, and `src/pages/training/useJobActions.ts` implements the cancel / resume / `NON_RECOVERABLE_FAILURE` affordances (resume only while `resumeCount < maxAutoResumes` and not OOM). See §6.3 in the backend copy for the eval-run 4-state machine, which this file does not restate.

## 7. Critical flows — copy these sequences

### 7.1 Upload model (content-addressed, dedup, detection)

```mermaid
sequenceDiagram
  participant FE as Frontend
  participant API as POST /artifacts
  participant S3 as Object Storage (presigned)
  participant REG as Model Registry
  FE->>API: POST /artifacts/blobs/init-upload {blobKey: sha256hex} ?orgId=
  API-->>FE: {uploadUrl|null, requiredHeaders, exists, blobKey: blobs/{sha256}}  // exists:true = dedup — skip PUT, go straight to complete
  FE->>S3: PUT uploadUrl (body=bytes, headers=requiredHeaders verbatim) // direct, not via backend (skipped when exists:true)
  FE->>API: POST /artifacts/blobs/complete {sha256,size,originalPath} ?orgId=
  API-->>FE: {blobRef}   // complete re-hashes the stored bytes; 422 artifact-storage.BLOB_HASH_MISMATCH on mismatch
  FE->>API: POST /models {name} ?orgId= → {model}
  FE->>API: POST /models/:modelId/versions {blobs:[{sha256,size,originalPath}], lineageType:fine_tune, parentVersionId} ?orgId= → {version: available}
  Note over API,REG: ADR-0045 — tenant create is the LoRA-adapter path ONLY (blobs + parentVersionId; the base must be same model/org, available, detected → 422 model-registry.INVALID_BASE_VERSION otherwise; foreign-org parent → 404). It lands `available` synchronously by INHERITING the base's detectionResult — no detection pass runs on adapter-only blobs.
  FE->>API: GET /models/:m/versions/:v?orgId= (confirm; polling until available is only needed for hub-imported/operator-uploaded weights)
```

* Compute `sha256` client-side (WebCrypto, 64 lowercase hex — anything else is a 400). `blobs/{sha256}` dedup at **init** — an already-stored object answers `{uploadUrl:null, exists:true}`; skip the PUT and call `complete` (refcount only). `complete` re-hashes the stored object — a mismatch answers `422 artifact-storage.BLOB_HASH_MISMATCH` and the object is deleted. **Write-once at the store (SaasKit 2.4.0):** a fresh PUT is signed `overwrite:'deny'` — the init response's `requiredHeaders` (e.g. `x-oss-forbid-overwrite: true` on OSS) MUST be echoed **verbatim** on the PUT or the signature fails; a PUT that races a concurrent upload of the same key fails at the store with a 4xx — re-init: `exists:true` means the other uploader won, complete against the stored object (the console's `uploadBlob` does this fallback). Multipart complete answers `409 artifact-storage.BLOB_ALREADY_EXISTS` on the same race — fall back to single-shot `complete`.
* `manifest.json` is at `models/{org}/{model}/{version}/manifest.json`; `GET /artifacts/manifests/:m/:v?orgId=` reads it. `DELETE` is GC (refcount).
* **ADR-0045 (2026-10-07): weight uploads are operator-only.** A tenant session committing `lineageType:upload`/absent via blobs, or the legacy `manifestUri` programmatic path, answers `403 model-registry.OPERATOR_ONLY` — hide/disable any "upload full model" affordance for tenants (`isOperator` is computed server-side; sending it from the client is ignored). Base weights enter via `POST /hub-import/models` (ModelScope public-repo link — the console's model-import page; there is no tenant weight upload anymore).
* `422 UNSUPPORTED_ARCHITECTURE` from detection applies to hub/operator-imported weights only — the tenant adapter path never runs detection (it inherits the base's result).

#### 7.1b Multipart upload (files ≥ multipart threshold — S3 single PUT caps at 5 GiB)

Same content-addressed blob, five endpoints under `/artifacts/blobs/multipart/`:

1. `POST …/init {blobKey: sha256hex, sizeBytes, partSize?}` → `{uploadId|null, exists, key: blobs/{sha256}, partSize}` — `exists:true` means dedup: skip steps 2-4 and call single-shot `…/complete`. Server may clamp `partSize`; always use the returned value.
2. `POST …/sign-parts {uploadId, key, partNumbers[]}` → `{urls:[{partNumber,url}]}` — **request part URLs in batches as you go** (each is a presigned PUT with `uploadUrlExpiresIn` lifetime; never presign all parts upfront).
3. `PUT` each `Blob.slice()` part directly to its URL → read the `ETag` response header verbatim (quotes included).
4. `POST …/complete {uploadId, key, sha256, size, originalPath, parts:[{partNumber,etag}]}` → `{blob}` — same verification + `storage_bytes` metering as single-shot complete (`422 BLOB_HASH_MISMATCH` when the assembled bytes don't hash to the claimed sha).
5. `POST …/abort {uploadId, key}` → `{aborted:true}` — idempotent (NoSuchUpload still returns aborted).

Resume: `POST …/list-parts {uploadId, key}` → `{parts:[{partNumber,etag,size}]}` reconciles local progress after crash/reload; a stale uploadId answers 404 → re-init. Orphan MPUs are reaped by the bucket's `AbortIncompleteMultipartUpload` lifecycle rule.

Server-side facts this sequence must respect (from the backend copy §7.1b, absent here until now): the default `partSize` is **64 MiB**, a `sign-parts` request carries **≤ 64 part numbers**, and two rejections are specific to this path — `503 artifact-storage.MULTIPART_UNAVAILABLE` (no real S3 wired; the mock storage backend cannot do MPU) and `artifact-storage.INVALID_PART` (bad part set on `complete`). Note the console batches at `SIGN_BATCH_SIZE = 8` (`src/lib/upload.ts:55`), well inside the 64 cap, but **`src/lib/error-taxonomy.ts` has no rule for either code today** — they fall through to `unknown`, so an MPU failure against a mock-storage backend renders as a generic error instead of "enable real object storage".

### 7.2 Reserved → deploy

```
GET /deployments/reserved/options?modelId&versionId&orgId= → 200 {sellable, speeds:[{speedTps, contexts:[{contextLength, peakConcurrency[]}]}]} // the MENU (ADR-0052 §#51) — the rungs the platform can back, no price and no machine fact; an EMPTY menu adds `reasons[]` + `alternatives[]` — the platform's own refusal packet (ADR-0052 §#60)
POST /deployments/reserved/quote {modelId,versionId,speedTps,contextLength,peakConcurrency} ?orgId= → 200 verdict (sellable | refusal — the shape is in the reserved-wizard bullet below)
POST /deployments/reserved {handle, duration, name, projectId?} ?orgId= → {deployment: provisioning} // 付款即启动 — the purchase IS the bring-up
GET /deployments/:id?orgId= (poll 3s until ready) // provisioning 30-120s, loading 20-60s
```

The metered sizing routes (`/sizing/plan`, `/sizing/validate-override`, `/sizing/quote`) are **GONE from the console** (2026-10-20 部署面切流): the deploy path is reserved-only, so the console never sizes a machine, never validates an override and never asks for a monthly card-hour quote. The metered `POST /deployments` (card-hour paygo) is unreachable from the console for the same reason; `POST /deployments/serverless` stays for the serverless surface.

* **付款即启动 (map #50 / #48)** — the purchase is the ONLY request on this path: the backend starts the deployment inside it, so the answer is an already-started row (`provisioning` / `loading` / `ready`, never a `creating` row waiting for a client start) and the console sends **no** second `PATCH /deployments/:id {action:'start'}`. (`startDeployment` still exists for the serverless pending-deployment start.)
* **The deploy wizard is RESERVED-ONLY (ADR-0052):** the buyer **declares usage**, the platform **quotes** it, and the purchase carries **only the handle**: `POST /deployments/reserved/quote {modelId,versionId,speedTps,contextLength,peakConcurrency}` → **always `200`**, a body discriminated on `sellable` — sellable `{sellable:true, handle, expiresAt, echo:{modelId,versionId,speedTps,contextLength,peakConcurrency}, tiers:[{duration,priceCents,availability}×4], warnings:[]}` (`availability` = `available|unavailable` — the platform publishes no warm-up state (ADR-0060); `echo` carries the LADDER-NORMALIZED rungs the platform priced, and the console shows those — not the raw input), refusal `{sellable:false, reasons:[{code,detail}]}` (`code` ∈ `no_measurement|over_limit`) plus `alternatives:[{kind,params}]` (`kind` ∈ `lower_speed|lower_context|other_version`; `params` is a COMPLETE re-sendable declaration, and adopting one REPLACES the whole declaration and re-quotes). The quote names no card type, card count, band, TP/PP, VRAM, unit rate or markup. Then `POST /deployments/reserved {handle, duration, name, projectId?}` — **no `plan`, no machine fact, no `idempotencyKey`**: the handle IS the idempotency key, so the same handle + duration + name REPLAYS (`200`, the original deployment, no second debit) while a different payload answers `409 deployment-lifecycle.RESERVED_QUOTE_CONSUMED` (the ADR-0045 card-count override and the metered override validation are gone from the console; the reserved buyer never sees the GPU picker). The handle is opaque, tenant-bound, expiring (30 min) and single-use; the server freezes the arrangement server-side and re-checks capacity immediately before the debit, so the quoted tier price is exactly the debited `paidCents` (the card-hour rate itself is internal since ADR-0041). Purchase-time hard refusals: `409 deployment-lifecycle.RESERVED_QUOTE_EXPIRED` (absent / expired / foreign-tenant handle — one code for all three), `RESERVED_QUOTE_CONSUMED` (the handle was spent with a different payload), `RESERVED_NO_CAPACITY` (the fresh capacity re-check found no seatable card). The row lands `billingMode=prepaid` + `keepWarm` + `reservedUntil` + `declaredSpec` + `reservedDuration`; extend via `POST /deployments/:id/renew` — `duration` + `expectedReservedUntil` CAS (no `idempotencyKey` — the CAS base is the key), stale base answers `409`; a bought endpoint's price table is `GET /deployments/:id/reserved-price` → `{tiers:[{duration,priceCents,availability}]}`.
* **The declaration step is MENU-DRIVEN and the quote is LIVE (ADR-0052 §#51):** the console reads `GET /deployments/reserved/options?modelId&versionId` first and draws its three lists from the answer — `speeds[].speedTps`, `speeds[].contexts[].contextLength`, `speeds[].contexts[].peakConcurrency[]`. The menu is a **matrix, not three lists**: the concurrency a version can carry depends on the speed and on the context, so each list narrows the next one and the console snaps the buyer's choice onto the published rungs (`src/lib/reservedMenu.ts` — the smallest rung at or above the wanted value, the same ladder the quote applies). A rung the menu publishes is therefore a rung the quote can price, and the console never offers a triple the quote would refuse. The quote itself is **not** a button: it re-solves on **every** change of the declaration, and the quote the console holds is the one priced for the CURRENT declaration — a quote solved for older numbers is dropped, so a stale handle can never be bought. The menu carries **no price** (the quote prices) and **no machine fact**; `sellable:false` with an empty menu is 暂不可售 — a `200`, not an error — and another org's version is a `404`.
* **An EMPTY menu is the platform's own refusal, and it quotes nothing (ADR-0052 §#60):** the menu face answers an empty matrix with the **refusal packet** — `reasons[]` (`code` ∈ `no_measurement|over_limit`, plus `detail`) and `alternatives[]` (`kind` ∈ `lower_speed|lower_context|other_version`, each with a complete re-sendable `params`) — the same shapes the quote refusal carries. The console **renders that packet** (`StepReservedDeclaration.tsx`) instead of composing a refusal from its own rules, and it sends **no quote** at an empty menu: the buyer never chose a rung, so there is no declaration to price (`useReservedPath.ts` leaves the effective declaration null and the quote never runs). The counterfactuals are the platform's — already solved before they were offered — and adopting one replaces the whole declaration and re-quotes, exactly like the quote refusal's alternatives. Nothing in the block names a machine.
* **A renewal is a NEW promise, and a slice with no measurement refuses it (ADR-0052 #56)** — `POST /deployments/:id/renew` re-reads the basis on the endpoint's **own slice** before the debit: a renewal extends the endpoint that runs, it does not re-solve an arrangement, so the figure is the one the platform stands behind **now**. A slice that has fallen below the measurement floor answers `409 deployment-lifecycle.RESERVED_NO_MEASUREMENT` (the body carries the counterfactuals that are still sellable) and the endpoint keeps serving until its current window ends. The console renders that refusal through the taxonomy (`deployments.error.noMeasurement`, zh/en) with **no retry semantics** — refused for lack of measurement is not a transient fault. The promise record behind it is platform-internal: no wire field, no tenant read, nothing for the console to render.
* The metered leg (`POST /deployments`, card-hour paygo, ADR-0036 mechanics) is **not reachable from the console** — 2026-10-20 部署面切流 deleted the machine-picking path, so the wizard has no billing fork left. Metered create remains **operator-roster-gated** (ADR-0041 decision, landed): `POST /deployments` and `POST /deployments/serverless` answer `403 deployment-lifecycle.OPERATOR_ONLY` for non-operator sessions (empty roster fails closed), so the console reads `GET /deployments/metered-eligibility` → `{meteredCreateAllowed}` and hides the serverless one-click deploy instead of discovering it at submit; `Billing` gates its card-hour surfaces on the same read. A 403 on a stale session (roster changed mid-flight) renders platform-operations-only guidance via the `deployments` error-taxonomy scope — no retry. `POST /deployments/serverless` (capacity-checked create — sold-out/unknown answers `200 {deploymentId:'pending'}` with a mapped status) is wrapped in `src/lib/resources/sizing.ts` and called by `ServerlessEstimatePanel`. Track A (the curated per-token catalog, `GET /catalog`) was **retired 2026-10-10 by ADR-0046** — no console code may call it; the platform-owned warm shared set is internal supply only (system org, `billingMode:'internal'`), never a tenant-facing product.

### 7.3 Inference (gateway, SSE, cold start)

The request/retry/stream sequence lives once in the backend copy §7.3 (byte-identical here). This repo's implementation of it is code, and that is what a console change must follow: `gatewayFetch` (`src/lib/api.ts`) issues the bearer call with `credentials:"omit"`, `readSSE` is an `AsyncGenerator<SSEEvent>` yielding spec-level frames (`{event, data, id?}`), filtering `[DONE]` and surfacing named `event:` frames; `src/pages/playground/useInferenceRunner.ts` owns the `503 cold_start` / `429 TOKEN_RATE_LIMITED` handling with the `Retry-After` countdown shown in the UI, and `src/lib/error-taxonomy.ts` maps gateway codes to actions (`focus-model-field`, `focus-api-key`). The rule that trips integrators every time is stated in §2.2 and `AGENTS.md`: **`model` is the deployment *name*, never the id or versionId** — a deployment pins `versionId` at creation and there is no per-call routing. Mid-stream failures arrive as `data: {"error":…}` on a 200 stream, so the reader must branch on frame content, not only on status. Billing accrual (`gpuSeconds = gpuCount × seconds`) is server-side; the console only reads it (§8 Billing reads).

### 7.4 Datasets → training → derived version

```
POST /datasets {name,format,schema,manifestUri,rowCount} ?orgId= → {dataset}
POST /training/jobs {baseModelId,baseVersionId,datasetId,method,hyperparameters?} ?orgId= → {job: queued} // no card: the platform derives the machine
GET /training/jobs/:id?orgId= (poll 5s; provisioning 30-120s via PoolManager, RESUME_POLL_BUDGET 120s on resume)
// running emits TrainingProgress JSON-lines via NodeAgent; GET job returns progress+status
POST /training/jobs/:id/checkpoint? (frontend doesn't call — framework adapter does via internal ticket)
// completed → job.outputVersionId set + model_versions row with lineageType:fine_tune
GET /models/:m/versions/:v?orgId= (derived version)
POST /training/jobs/:id/cancel {orgId} // queued→cancelled or cancelling→cancelled (30s)
POST /training/jobs/:id/resume {orgId} // failed→initializing (OOM=non-recoverable)
GET /training/limits ?orgId= → {limits:{plan, concurrency:{limit,running}, features:{gpuConsumption}}} // usage-meter read surface — same resolveEffectivePlan/resolveConcurrencyLimit path as launch
```

* Concurrency limited by `queue-policy` + `entitlements` plan (`FifoQueuePolicy` default); `QUOTA_EXCEEDED` / `NO_CAPACITY` on submit. The resolved cap is readable via `GET /training/limits` (plan→tier map: free→free, trial/payg→paid, committed→enterprise).

## 8. Conventions

* **Query auth:** every org-scoped route needs `?orgId=` (even `POST` — body `orgId` is also accepted but query wins via `resolveOrg`). Entity ids are path params with non-`id` names.
* **Pagination:** `?limit=` (max 100, default 20) newest-first; no cursor yet — frontend slices. `GET /models`, `/deployments`, `/training/jobs`, `/datasets`, `/eval/runs` all cap `limit` — and every list response also carries `total`, the full org-scoped count honoring the same filters (for `/training/jobs`, the `?state=` filter), not capped by `limit`; count Badges and filter chips read `total` where the org-wide figure is wanted, not the page length. (Exception: `GET /deployments` has no `?state=` filter, so the Deployments page deliberately counts visible rows — every number on that page keeps the same page scope.)
* **Idempotency:** `blobs/{sha256}` write-once dedup (`init-upload` answers `exists:true` instead of re-signing a PUT for a live key); other writes are not idempotent — frontend debounces buttons, backend dedups via `ulid`.
* **Timestamps:** `createdAt/updatedAt` ISO8601 strings; `created_at` DB is `timestamptz`.
* **CORS/proxy:** frontend repo `vite.config.ts` proxies `/api` + `/health` + `/ready` to `:3000` (mirrored in `nginx.conf`). In prod, either same-origin static serve or set `Access-Control-Allow-Origin` + `Allow-Credentials`. Cookie needs `SameSite=Lax` + HTTPS.
* **No RLS:** tenant isolation is `WHERE org_id=$1` — frontend must never rely on `403`; treat `404` as "not in your org".
* **Billing reads:** the console reads **one** of the three usage aggregates — `GET /billing/storage/usage?orgId=&startDate=&endDate=` (the settled CNY storage charge), hourly rollups via `metering.queryUsage`. `GET /billing/inference/usage` and `GET /billing/training/usage` are **not read**: their `value` is GPU-seconds, a customer-facing unit the product retired on 2026-10-23. `POST /billing/training/estimate` is preview only.
* **The training estimate is ONE number (ADR-0052 §the training face):** `POST /billing/training/estimate {modelSizeB,datasetRows,method,epochs}` → `{estimate:{priceCents,confidence}}` where `confidence` is `empirical|heuristic`. The request names **no card** and the answer carries **no rate, no cost basis, no margin, no card-seconds** — a card in the request body is ignored. The estimate and the locked quote share the platform's machine derivation and its price function, but they are not the same number: the estimate prices a row-count heuristic, the quote prices the dataset's measured tokens. The console shows the price and the confidence, nothing else.

## 9. Console run modes and surface map

This contract owns **wire semantics only**. Where else to look: run modes (prod / local full stack / embedded mock), container topology, env table, security headers, real-backend gotchas → `docs/deploy.md`; backend bring-up (`cp .env.example .env` → `pnpm db:setup` → `pnpm dev` on :3000) → the **backend repo's own runbook** (`F:/InferenceAndTrain/README.md`), which this file deliberately does not restate. With `VITE_MOCK=false` the console proxies `/api` + the root probes (§8 CORS/proxy) to :3000, so cookie auth stays same-origin.

Console surface → the section that governs it: `Login`/`Register` + `Layout` org switcher → §2.1, §3 · `Models`/`ModelDetail` upload and versions → §7.1 · `Deployments` wizard → §6.1, §7.2 · `Playground` streaming → §2.2, §7.3 · `Training`/`Eval` → §6.2, §7.4 · `Billing` (wallet, top-up, 发票) → §4, §14, §15 · `Notifications` inbox → §16 · `OrgMembers` → §13 · Announcements board (Landing bar, Dashboard 最新动态, pinned banner, `AdminAnnouncements`) → §17 · error toasts and disabled CTAs → §4.1–§4.3.

*Retired 2026-09-30:* the old §10 (Console implementation — the backend's removed `web/` scaffold, now covered by `AGENTS.md` and `docs/deploy.md` §7) and §11 (Checklist for UI — a build-order list for a console that has since shipped; every row is verifiable in `docs/key-files.md`) were folded into this section. Their numbers stay unused here so a stale `§10`/`§11` reference cannot silently land on different content — note that the **backend copy still uses §9–§11 for its own dev-env/console/checklist sections**, so those numbers mean something different there (see §1). §12–§16 are this copy's own and exist in no other file.

Product intent and provider seams are backend-owned: `docs/architecture.md`, `docs/PRD.md`, `F:/InferenceAndTrain/src/index.ts` and its composition root `F:/InferenceAndTrain/src/composition/index.ts`. The frontend never edits Zod schemas, migrations or `openapi.yaml` — it runs `pnpm sync:openapi`.

## 12. Glossary

**Envelope** — backend wrapper around domain payload (`{ data: T }`, `{ success, data: T }`, `{ data: { data: T } }`; pagination `{ data: T[], total, … }` siblings at the envelope level are dropped). Transport adapter (`src/lib/transport.ts` — exported `peelEnvelope`, the only transform `apiFetch` runs) peels these standard `data` layers and stops AT the envelope boundary — once a `{success,data}` layer has been consumed, nothing below it is peeled, so a domain field named `data` (`Notification.data`) survives: keyed payloads like `{ key: T[] }` or multi-part `{ job, progress, status }` are the endpoint's own shape and survive intact — each `src/lib/resources/*` fetcher declares the post-envelope wire type at `apiFetch<T>` and digs its documented keys, so a new backend sibling stays additive instead of silently changing a return type or dropping fields. A `data: null` (or a missing `data` key) breaks the walk and returns the **envelope object itself** — `apiFetch` never turns a null payload into `null` (no mounted handler answers `ok(null)` today; if one ever does, decide it at `peelEnvelope` first — `transport.contract.test.ts` pins the current behavior, and `mock/testkit`'s `dig` reads `peelEnvelope(body)[key]`). `src/lib/unwrap.ts` holds only view helpers (date/id formatting) — no peeling.

## 13. Org members endpoints (console `/members` page)

Framework `@saaskit/module-org` routes consumed by the console's 组织成员 page. **These carry `orgId` in the PATH** (resolveOrg is a path-pattern middleware on `/orgs/*` that steals `:id`/`:orgId`) — do **not** use the `apiFetch({ orgId })` query option here; the resource module `src/lib/resources/members.ts` interpolates the path.

| Call | Response `data` | Notes |
|---|---|---|
| `GET /orgs/{orgId}` | `{ org, memberCount, myRole: 'owner'\|'admin'\|'member'\|null }` | Multi-part payload — `resources/members` returns all three fields after the standard envelope peel; nothing digs `org` alone. |
| `GET /orgs/{orgId}/members?page=1&pageSize=100` | `{ members: [{ userId, role, joinedAt, user: { id, name, email, avatarUrl } \| null }] }` | Pagination meta travels in the envelope `meta` which `apiFetch` drops; the console asks `pageSize=100` and reads the array. `user` is null when the lookup misses. |
| `POST /orgs/{orgId}/members` `{ userId, role? }` → 201 | `{ member }` | No email/phone lookup — the target user id is pasted. Absent `role` defaults to `member`. Errors: 404 `org.USER_NOT_FOUND` (not registered), 409 `org.ALREADY_MEMBER`. |
| `PATCH /orgs/{orgId}/members/{userId}` `{ role }` | `{ member }` | Errors: 404 `org.NOT_A_MEMBER`, 400 `org.LAST_OWNER` (demoting the last owner). |
| `DELETE /orgs/{orgId}/members/{userId}` | `{ removed: true }` | Errors: 404 `org.NOT_A_MEMBER`, 400 `org.LAST_OWNER` (removing the last owner). |

* **Role enforcement (server-side since 2026-09-10):** the framework mutation routes mount only `requireUser`, so the backend's `org-guard` global middleware enforces the caller's role on top: all seven org management mutations (`PATCH /orgs/{orgId}` rename, members invite/role/remove, teams create/update/delete) require `myRole ∈ {owner, admin}` and answer 403 `org.NOT_OWNER` otherwise (403 `org.NOT_A_MEMBER` still fires first for non-members; `DELETE /orgs/{orgId}` stays owner-only inside the framework's `deleteOrg`). The console still gates every mutation affordance (invite form, role select, remove button) on `myRole === 'owner' || 'admin'` — defense in depth, plain members get a read-only table, and surface the server's `org.NOT_OWNER` via `members.errors.*` should it ever appear.
* **Self-protection:** the backend answers 400 `org.LAST_OWNER`; the console additionally disables the role select + remove button on your own row while you are the last owner.
* Mock parity: `mock/handlers/core.ts` serves all five routes (plus `GET /orgs/:orgId` for `myRole`); seed has a second `member` user (`alice@example.com`) so role change/remove are demoable in `VITE_MOCK=true`.

## 14. Invoice request endpoints (console Billing page 发票 section)

Product-owned `invoicing` module routes consumed by the Billing page's 发票 section. `orgId` travels via `?orgId=` — use the `apiFetch({ orgId })` query option here (unlike §13's path-param members routes; these product routes carry no `:id`/`:orgId` path params). Resource module: `src/lib/resources/invoices.ts`; org-scoped queries via `useOrgQuery`/`useOrgMutation` with key `['invoice-requests', activeOrgId]`.

| Call | Response `data` | Notes |
|---|---|---|
| `GET /billing/invoice-requests?orgId=` | `{ invoices: [{ id, orgId, userId, outTradeNo, orderId, titleType: 'personal'\|'company', title, taxId, amountCents, invoiceNumber, status: 'requested'\|'issued'\|'voided', createdAt, updatedAt, issuedAt }] }` | Newest first. `outTradeNo`/`orderId` are **XOR on the wire** — a ledger row carries whichever obligation it was raised from, so the console renders `outTradeNo ?? orderId` (`src/pages/billing/InvoicesCard.tsx`). `amountCents`/`invoiceNumber` stay `null` until the back office issues the invoice — the console renders "—" until then (so does `issuedAt`). |
| `POST /billing/invoice-requests?orgId=` `{ outTradeNo \| orderId, titleType, title, taxId? }` | `{ invoice }` | The wire accepts either obligation, XOR (`openapi.yaml` `/billing/invoice-requests`: a confirmed checkout trade **or** a contract order; the order path injects the session user as requester and uses the contract's recorded invoicing details). **The console deliberately submits only the trade path** — v1 UX is paste-the-order-number, and `src/lib/resources/invoices.ts` keeps the narrower input type on purpose (see its header note), so no order-id affordance exists yet; there is also **no trades-history endpoint**. `taxId` is required when `titleType='company'`. Trade-path errors: 404 `invoicing.TRADE_NOT_FOUND` (nonexistent OR another org's trade — same code, no existence leak), 400 `invoicing.TRADE_NOT_CONFIRMED` (trade not settled), 409 `invoicing.INVOICE_ALREADY_REQUESTED`, 400 `core.INVALID_ARGUMENT` (Zod: company title without taxId, invalid titleType). |

* Naming: deliberately NOT `/billing/invoices` — the framework `@saaskit/module-billing` owns that URL for its own provider-invoice listing; `/billing/invoice-requests` names what the product module actually creates (v1 only ever writes `status='requested'`; `requested → issued | voided` transitions belong to the human back-office flow).
* Mock parity: `mock/handlers/mlops.ts` serves both routes; the seed carries a confirmed trade, a pending trade, and a confirmed trade that already has a seeded `requested` ledger row — so the table renders and every error path (404/400/409 + company-without-taxId 400) is demoable in `VITE_MOCK=true`.

## 15. Subscription billing — RETIRED IN PLACE (ADR-0036; console removal landed 2026-09-26)

> **Retired in place — the routes are gone, not just unpriced.** There is no subscription, no plan price and no recurring fee. The console’s 订阅 section is gone (`src/pages/billing/` holds only the wallet card, its hooks, the estimate box and the usage/invoice cards) and `src/lib/resources/billing.ts` exports no subscription/checkout/cancel fetcher — the note above `fetchBalances` in that file is the code-side record of that. The backend retired the HTTP surface with the shapes (ADR-0036 decision 5 — `paymentsEnabled: false`): `openapi.yaml` publishes **no** `/billing/subscription`, `/billing/checkout` or `/billing/cancel`, and its billing note says every one of those routes 404s. The mock mirrors the backend surface, so it does not mount them either. **No console code may call them again** — a call would upsert the legacy subscription row without buying anything.

The funding path is `POST /billing/topup` — an Alipay cashier for a balance credit (`amountCents` ¥10–¥50,000, encoded `price_topup_c<amountCents>`, `503 billing.TOPUP_UNAVAILABLE` when no provider is wired; field-for-field in `openapi.yaml` `/billing/topup`) → poll `GET /balances` until the credit lands — plus the contract-order path (ADR-0030). Recurring collection is **not** a subscription: ADR-0038 replaces it with an auto-top-up **mandate on the prepaid balance**, contract-derived (the `overdue` computed fields in `openapi.yaml`) and not surfaced in the console. Normative billing rules and UI obligations: the backend copy of this contract (`F:/InferenceAndTrain/docs/api-contract.md` §8.1).

The pre-cutover wire record — the four route rows, the `priceId`/planMap table and the renewal/lapse text — was archived at `docs/archive/subscription-billing-pre-cutover-2026-09-24.md`, deleted in the 2026-10-06 docs convergence and recoverable from git history (history only; its "nothing is renewed" claim was corrected there against ADR-0038). Do not restore a `PLAN_PRICE` table in `src/lib/resources/billing.ts` or send a `priceId` from the console.

## 16. Notifications inbox (console `/notifications` page)

Framework `@saaskit/module-notifications-hub` routes, documented field-for-field in `openapi.yaml` (`Notification` schema, `# ── Notifications`). Resource module `src/lib/resources/notifications.ts`; page `src/pages/Notifications.tsx`.

| Call | Response `data` | Notes |
|---|---|---|
| `GET /notifications/inbox?orgId=&status=&limit=&cursor=` | `{ inbox: Notification[], nextCursor: string \| null, unreadTotal: number }` | Newest first. `status` = `unread \| read \| archived \| all` (default `all`); `limit` ≤ 100. Cursor-paginated on the notification id — pass `nextCursor` back as `?cursor=`. Per-user **and** per-org: the hub resolves the recipient from the session, so the console never names a user. `unreadTotal` is the session user's unread count for the org (`read_at IS NULL AND archived_at IS NULL` — the `status=unread` scoping): a badge number, unaffected by `?status=`/`?cursor=`; the header bell and the page's unread chip both read it. |
| `POST /notifications/inbox/{notificationId}/read?orgId=` | `{ read: true }` | Idempotent — already-read is a no-op, not an error. 404 `notifications.NOT_FOUND` for a nonexistent **or** another user’s notification (no existence leak). No request body. |

* **The action link is `data.actionUrl`, console-relative.** A notice’s call to action lives in the hub-persisted top-level `data` object as `data.actionUrl`; the hub validates and **drops** `inApp.url`, so that field is never the link (normative rule: backend copy §8.3). The console accepts only `/…` — never `//host/…`, `/\host/…` (browsers collapse `\` to `/`, so it is `//host/…` the moment the href leaves the router), whitespace/control chars, or an absolute URL — and renders anything else as copy-only, so an inbox row can never become a redirect.
* **Known gaps (backend ticket 35):** the page reads one 50-item page and ignores `nextCursor`, there is no mark-all-read, and nothing writes `archived_at`. The unread nav badge gap is closed — the header `Bell` (`Layout.tsx` → `/notifications`) polls the inbox's `unreadTotal`.
* **The refill reminder is switched off** (`POOL_REMINDER_ENABLED = false`, 2026-09-26): the seeded `billing.pool_reminder` notice under `VITE_MOCK=true` (see `mock/README.md`) demonstrates the carrier, not live traffic.

## 17. Announcements board (landing bar · dashboard row · pinned banner · `/admin/announcements`)

Platform-level, **org-less** broadcast content (operator-published announcements and promotional activities) — distinct from the §16 inbox, which is per-user, per-org and transactional. Backend module `src/modules/announcements/` (`F:/InferenceAndTrain`), documented field-for-field in `openapi.yaml` (`PublicAnnouncement` / `Announcement` schemas, `announcements` tag). Resource module `src/lib/resources/announcements.ts`; surfaces: `src/pages/Landing.tsx` top bar, `src/pages/Dashboard.tsx` 最新动态 row, `src/components/Layout.tsx` pinned banner, `src/pages/AdminAnnouncements.tsx` management page (routed but absent from `ROUTE_MANIFEST` — URL-addressable only).

| Call | Response `data` | Notes |
|---|---|---|
| `GET /announcements` | `{ items: PublicAnnouncement[] }` | **Public, unauthenticated**, per-IP rate-limited. Live rows only (SQL window: `startsAt IS NULL OR startsAt <= now()`, `endsAt IS NULL OR endsAt > now()`), pinned first then `createdAt` desc, capped at 20. Public projection omits `createdBy`/`updatedAt` audit fields. |
| `GET /admin/announcements` | `{ items: Announcement[] }` | Operator-only via the global `/admin/*` guard — full rows incl. scheduled/expired. 401 anonymous, 403 `admin-guard.NOT_OPERATOR` authenticated non-operator, 403 for everyone when the roster is empty (fail-closed). |
| `POST /admin/announcements` | `{ entry: Announcement }` (201) | Create. `actionUrl` validated server-side as console-relative (same rule as §16). |
| `PATCH /admin/announcements/{announcementId}` | `{ entry: Announcement }` | Absent field = unchanged; `null` clears `titleEn/bodyEn/actionUrl/startsAt/endsAt`. Missing row → 404 `announcements.NOT_FOUND`. |
| `DELETE /admin/announcements/{announcementId}` | `{ deleted: true }` | Missing row → 404 `announcements.NOT_FOUND`. |

* **Non-org resource.** Announcements have no `org_id` and are identical pre/post login — plain tuple keys (`announcementsKeys.public`), never `useOrgQuery`, no `?orgId=`. Landing and console share one query cache.
* **The action link is `actionUrl`, console-relative — the same whitelist as §16.** `/…` only: no `//host/…`, no `/\host/…`, no whitespace, no absolute URLs (`src/lib/consolePath.ts`, shared with the notifications resource). A rejected value renders as copy-only, never a link — the board can never become an open redirector.
* **Dismissal is keyed by announcement id, not a boolean.** Landing bar stores the dismissed id in `sessionStorage[SK.landingAnnouncementClosed]` (a stale `'true'` fails open — shows); the pinned console banner stores it in `localStorage[SK.announcementBannerDismissed]` (prefs class, survives account switch). A *new* announcement's id never matches, so fresh content always reappears — "seen once" must not silence the next notice.
* **Degradation split by surface.** Public side (Landing): fetch failure or an empty board falls back to the static i18n copy — no error state in front of unauthenticated visitors, and the bar's fixed height holds no-CLS. Console side (Dashboard row): the page's own `errorChip` + `refetch` convention; an empty board hides the section entirely (announcements are not an "expected but empty" resource — no EmptyState semantics).
* **Pinned severity.** Only `pinned` rows escalate to the Layout-level banner (one at a time — first pinned row wins); ordinary rows live in the dashboard row only. The banner is the打扰上限: everything else must stay out of users' faces.
* **Bilingual fields with zh fallback.** `announcementTitle/Body(item, locale)` pick `titleEn` for `en`, otherwise `titleZh`; `titleEn/bodyEn` are nullable — ops may publish zh-only and the console renders zh everywhere rather than blocking on translation.

## 18. Calculator page (`/calculator`) — public, no pricing API

The acquisition calculator (product-repo [GH #189](https://github.com/wangjingtiankl/InferenceAndTrain/issues/189)) runs entirely client-side on its **own public page** (`/calculator`, English `/en/calculator`; it was the landing page's section 06 until 2026-10-11): **no pricing endpoint is called and no user input is submitted** — the control-plane price endpoint (`POST /deployments/reserved/quote`) requires a session cookie, so an unauthenticated acquisition surface cannot use it. The two control-plane calls the page is allowed to make are both number-free: the session probe (`refresh()`, same as `Landing.tsx`), which only picks the header CTA (register vs console), and the anonymous funnel beacon (§18.1) — write-only telemetry that carries no price and no identity. Source: `src/lib/tcoCalculator.ts` (rules + assumption block + `monthlyComparison`, the one derivation shared by both surfaces), `src/lib/publicRateCard.generated.ts` (the backend-generated published prices) + `src/lib/publicRateCard.ts` (the lookup over it), `src/pages/Calculator.tsx` (the page) and `src/pages/landing/compare.tsx` (the landing hook: three sample lines + entry link); the discipline is pinned by `src/pages/calculator-surface.test.ts`; semantics: frontend repo `docs/landing-calculator.md`.

| Input | Domain | Drives |
|---|---|---|
| `stack` | `public-api` \| `cloud-gpu` \| `own-server` \| `none` | migration-effort legs only |
| `workload` | `{modelSizeB, contextTokens, peakConcurrency}` — the reader's **declared workload** | our price: the published rate card's class for that workload, and its four duration prices |
| `tier` | `day` \| `week` \| `month` \| `quarter` | reader-chosen window: its own price; the comparison denominator stays the monthly tier |
| `selfHost.cardClass` | `24GB` \| `48GB` \| `80GB` \| `96GB` (`SelfHostCardClass` — the **reader's own** card, not a platform band) | the reader's own machine on the self-host side |
| `selfHost.cards` | `1` \| `2` \| `4` (`SELF_HOST_CARD_COUNTS`) | card count of that machine |
| `rentCnyPerCardMonth` | non-negative number (default = that card class's public list point value, editable) | the six self-host lines and the multiple's break-line test |

| Output | Content |
|---|---|
| The workload and its four duration prices | `modelSizeB · contextTokens · peakConcurrency` + the chosen window's all-inclusive price + all four window prices side by side |
| Migration effort | three legs (wire-up / weights & data / acceptance) as a person-day range |
| Self-host (the reader's own machine, one month) | six line items + cash total + idle share + ops share, alongside the same workload's published monthly price; the multiple sentence appears only when self-host cash ≥ that price |

* **No capacity verdict, by construction.** The reader declares a **workload**, not a machine: every axis rounds **up** to the nearest published rung (size 0.5–200 B, context 1K–256K, concurrency 1–64), so the published price never understates what the platform must prepare — and the page never says "your model needs N cards". The four retired derivations (parameters → band, concurrency → cards, tokens → duration tier, plus the "too small to reserve" gate) existed on an unmeasured per-card throughput; capacity sizing belongs to the signed-in wizard (the reserved declaration + quote — the console names no card). See `docs/landing-calculator.md` §2.2.
* **The public price is a GENERATED rate card, not a hand-kept mirror.** `src/lib/publicRateCard.generated.ts` is written by the backend's `scripts/public-rate-card.ts` from the platform's own `reservedEndpointPriceCents` — the ONE price function — so a public price and a console quote land on the same machine and the same number (`preview ≡ bill` holds on the public face too). The console reads it through `src/lib/publicRateCard.ts`; the landing table, the calculator and the hero all read **that one** file, so they cannot diverge. **A hand-kept frontend price table is forbidden**: a price change is a backend change plus a regeneration, and `pnpm check:public-rate-card` (in `pnpm verify`) fails on drift. The published shape names no band, no card count, no card type, no provider, no card-hour rate, no tier multiplier and no window seconds — the price classes are opaque (`c1…c8`).
* **A workload outside the published envelope gets no number.** `publicClassKey` returns `null` and `publicTierPrices` returns `[]`; the page falls back to 「按需报价」 rather than guessing. The published price is a **floor** (the page says 起); the console quote is the commitment, and it is the only surface that promises speed and availability.
* **Internal card-hour rates never enter the bundle.** Per-band billed rates and source costs are operator-only (backend `docs/product.md` §2 scope note / §O1); a published price divided by its window would let a reader recover the source cost, so neither the window seconds nor the tier multipliers ship — they stay in the backend test.
* **Comparative scope (product ruling, do not drift).** The table compares exactly two columns — *self-host* and *us*. No third-party product name or unit-price list appears. The self-host column is the user's own build cost (public GPU-cloud on-demand monthly rental point value, ops FTE, person-days), and the closing line is fixed to "the gap sits in ops labour and idle card-hours" — never "cheapest".
* **The two columns no longer claim the same capacity.** The self-host side is the **reader's own** machine (its card class, its card count, its rent); our side is the **declared workload's** published price. The scope line says exactly that — no "same capacity", no "same shape". `SelfHostBand` was renamed `SelfHostCardClass` (24GB/48GB/80GB/96GB) because those are the reader's cards, not the platform's bands.
* **The multiple is conditional and the self-host rental is editable.** `MonthlyComparison.ratio` is `null` whenever self-host cash < the same workload's published monthly price (and also when the workload has no published price at all); that cell renders the six lines and both totals but **no** multiple and **no** reverse claim, and the break-even rent is never printed. The reader's own rent value drives both the lines and that test (`tcoCalculator.test.ts` pins the per-cell matrix; `calculator-rent.test.ts` pins the rent's source discipline).

### 18.1 Funnel beacon (`funnel_step`) — the one sanctioned write on a public page

SPA navigation from landing to `/calculator` produces **no HTTP request**, so access logs can only ever see document loads (direct links, refreshes) — the entry-click half of the funnel is invisible without a client-side send. That is why the page reuses the already-public, already-anonymous beacon from §2.2.1 instead of a log-based proxy.

* **Three steps, one vocabulary.** `calculator_click_pricing` (`landing/pricing.tsx` entry `onClick`), `calculator_click_uses` (`landing/UseCaseDirectory.tsx` entry `onClick`), `calculator_view` (`Calculator.tsx` mount effect). The two entry clicks share the `onClick` with the scroll handoff (`landing/shared.tsx:onCalcEntryClick`) so the paired behaviours cannot drift apart; `calculator-surface.test.ts` counts markers and handlers per entry file.
* **Anonymous by construction.** `reportFunnelStep` (`src/lib/report.ts`) sends `eventKind:'funnel_step'` + `extra.step` on the shared base (`eventId`, `occurredAtMs`, `path`, `userAgent`, `appVersion`) — **no `orgId`** (never read from `ACTIVE_ORG_KEY`), no `message`, no `stack`. Rows therefore carry no join key to `business_funnel`'s `signup` or to acquisition attribution: read correlation over time, never a per-visitor path. No cookie, no visitor id — counts are events, not UVs.
* **Budget-isolated from error reporting.** The funnel keeps its own session budget (40 events, 2 s per-step dedupe that absorbs the StrictMode double mount) separate from the error window (20/60 s, 50/session), in both directions — a crash storm cannot swallow acquisition data and step spam cannot swallow error reports (`src/lib/report.test.ts`).
* **⚠️ `appVersion` naming (fixed 2026-10-12).** `reportBase` sent the build id as `buildId`, which the ingest schema does not declare — zod drops unknown keys, so `analytics_client_events.app_version` was silently NULL for every beacon ever sent, including the error ones. The key is now `appVersion`; the regression is pinned in `report.test.ts`. Don't rename it back to a local label: the wire name is the storage column.
* **No-op under `VITE_MOCK`.** Like the rest of `src/lib/report.ts`, funnel steps do not fire in the mock-backend build (the local `.env` default), so live beacon verification needs `VITE_MOCK=false`.

## 19. Audit trail (console `/audit` page)

The platform's own ledger of what happened to the org — read-only on the console side. Backend module `@saaskit/module-audit` (SaasKit 2.2.0), documented field-for-field in `openapi.yaml` (`AuditEntry` schema, `/api/audit/entries`). Resource module `src/lib/resources/audit.ts`; page `src/pages/Audit.tsx`; mock route `mock/handlers/core/audit.ts` + seed `mock/seed/audit.ts` (**read-only** — the mock does not write audit entries, the seed IS the ledger).

| Call | Response `data` | Notes |
|---|---|---|
| `GET /audit/entries?orgId=&actorId=&action=&resourceType=&resourceId=&after=&before=&limit=&cursor=&order=` | `{ entries: AuditEntry[], total: number, nextCursor: string \| null }` | `orgId` is **required**. `limit` ≤ 200 (default 50). `order` = `asc \| desc` (default `desc`, newest first). `after`/`before` are ISO-8601 instants on `createdAt` (≥ / ≤). Keyset pagination on the ULID `id`: `desc` walks `id < cursor`, `asc` walks `id > cursor`; `nextCursor` is the last row's id, `null` at the end. |

* **Envelope.** The spec's 200 is a bare `{entries,total,nextCursor}`; the backend implementation wraps it in `{success:true,data}`. `peelEnvelope` yields the same shape either way, so the console declares the **peeled** shape and both are fine.
* **`action` matches exactly OR as a family prefix.** `member.*` is LIKE-matched as `member.%` — it is the platform's own filter, not a console-side glob. Framework events are bare names (`org.created`, `member.added`, `member.removed`, `member.roleChanged`, `subscription.updated`, `user.created`, `user.deleted`); a change request is `` `${method} ${routeTemplate}` `` (e.g. `POST /deployments`, `DELETE /api-keys/:id`) — the route TEMPLATE, not the concrete path.
* **`total` counts the rows that still satisfy the cursor.** It is not the org's lifetime entry count: on page 2 it has already shrunk by the page-1 rows. **Only the first page's `total` is a total** — the console's header badge shows it, and later pages never revise it.
* **`resourceType` / `resourceId` are derived by the platform, not by the caller.** `resourceType` is the route template's first segment (`apiPathSegments(route)[0]`); `resourceId` is the LAST `*Id` route parameter, or `null` when the route carries none. `actorId` is the session user, or the literal `anonymous` for a request that reached the org without one (a failed auth attempt inside the org).
* **The route is member-visible.** `orgId` must name an org the caller belongs to — the backend mounts the read behind the org guard's membership gate, so a cross-org read answers **404**, never 403 and never an empty ledger.
* **The console never writes an entry.** There is no `POST /audit/entries`; the audit row is produced by the platform's mutation-audit middleware. The console shows what the platform recorded — it does not compose an entry of its own.
* **`details` is free-form.** It renders through `JsonViewer` (collapsed), never as raw JSON in JSX.
