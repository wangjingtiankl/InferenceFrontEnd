---
last-verified: 2026-09-27
verified-against: ed79b8305c77579cf13bcfd2ac72126aaaae6f0f
agent-audience: contract
paths-scope: backend
---

# Frontend Contract — Togence

> **Audience:** separate frontend team, black-box. Works without cloning the repo — `openapi.yaml` is the machine-readable source (the backend repo keeps it under `docs/`; the frontend repo has a synced copy at its root); this doc is the semantics the YAML can't capture.
> **Repo paths:** `docs/…`, `src/index.ts`, `src/composition.ts` below refer to the **backend** repo (`F:/InferenceAndTrain`). The frontend repo (`F:/InferenceFrontEnd`) syncs `openapi.yaml` to its root (`pnpm sync:openapi`) and generates types via `pnpm gen:types` → `src/types/openapi.d.ts`.
> **Servers:** `http://localhost:3000` (dev, `pnpm dev`) proxied by Vite `:5173` → same-origin; prod `https://togence.com`.

## 1. How to consume

```bash
# 1. Typed client (single command)
npx openapi-typescript docs/openapi.yaml -o src/api.d.ts
# or
npm i @saaskit/client   # framework typed client
```

* `openapi.yaml` generated from `src/modules/*/module.ts` declarative `routes[]` + `service.ts` Zod. Do not hand-edit — CI regenerates. Drift = bug.
* Framework modules (`@saaskit/module-auth/org/billing/api-keys`) are summarized in YAML; product 17 modules are exhaustive. Ask backend if a path is missing — not `interface-contracts.md` (internal provider contracts, not HTTP).

## 2. Auth — two surfaces, do not mix

### 2.1 Control plane (everything except `POST /v1/*`) — HttpOnly cookie

```
POST /auth/register {email,password,name} → 201
POST /auth/login    {email,password}      → 200 Set-Cookie: session=…; HttpOnly; SameSite=Lax
GET  /auth/me                             → {user} or 401 auth.UNAUTHENTICATED
POST /auth/logout                         → clears cookie
POST /auth/refresh                        → 200 {user} + rotated Set-Cookie; 401 when no valid session
POST /auth/phone/*                        → see §2.3 (phone OTP — the primary login surface)
```

* Frontend sends **nothing** — browser sends cookie automatically when `credentials: "include"` + same-origin. Vite dev proxy (frontend repo `vite.config.ts` proxies `26` prefixes to `:3000`) makes `fetch("/models?orgId=…", {credentials:"include"})` just work. No `Authorization` header, no token storage, no CORS in dev.
* `401 auth.UNAUTHENTICATED` = no/invalid cookie (expired). Redirect to login.
* **Reactive session renewal:** `apiFetch` (`src/lib/api.ts`) answers a 401 on a guarded resource with ONE single-flight `POST /auth/refresh`, then replays the original request with the rotated cookie. Refresh failure rethrows the original 401 — `Protected`'s redirect to `/login` stays the single owner of the unauthenticated transition. Auth-flow and session-probe paths are exempt (`/auth/login|register|refresh|logout|me|session`, `/auth/phone/*`): a phone-OTP 401 is a flow answer (e.g. wrong code), not a stale cookie, and a replayed verify would burn a second attempt on the same OTP. FormData bodies cannot replay (stream consumed) and surface the 401 directly.

```ts
// console pattern — src/lib/api.ts apiFetch wraps this
// login (session cookie set by response; browser stores it)
await fetch("/auth/login", { method:"POST", credentials:"include", headers:{"Content-Type":"application/json"}, body: JSON.stringify({email,password}) })
// every subsequent call: cookie auto-sent
const { models } = await (await fetch("/models?orgId="+orgId, {credentials:"include"})).json()
```

Raw fetch equivalent: `fetch("/models?orgId="+orgId, {credentials:"include"})`

### 2.2 Inference gateway (`POST /v1/*`) — API key only

```
POST /api-keys?orgId=… {name, scopes} → {key: "sk-…"} // shown once
Header: Authorization: Bearer sk-…
```

* `POST /v1/chat/completions`, `/v1/completions`, `/v1/embeddings`, `/v1/messages` are **bearerAuth** only. Cookie is ignored. `401` = missing/invalid key, `403` = scope mismatch, `429` = bucket exceeded (see §4).
* Key is org-scoped — `?orgId=` not needed; `model` field selects deployment (name, not id).

```ts
fetch("/v1/chat/completions", {
  method:"POST",
  headers:{Authorization:"Bearer sk-…", "Content-Type":"application/json"},
  body: JSON.stringify({model:"my-deployment", messages:[{role:"user",content:"hi"}], stream:true})
})
```

### 2.2.1 The one unauthenticated non-auth endpoint

`POST /observability/client-events` — the error beacon (`src/lib/report.ts`) deliberately bypasses `apiFetch`: bare `fetch`/`sendBeacon`, `credentials:'omit'`, no cookie, no `?orgId=` (self-reported `orgId` field is attribution only, never authorization). Login-page crashes must still land. Server bounds: 120/min per IP, 32 KiB body cap, per-field truncation → `202`; `4xx/429/413` responses are ignored client-side.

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
* **Console error mapping** (`src/lib/authErrors.ts`, matched before the generic 401/400 branches):

| Code | Status | Console copy |
|---|---|---|
| `auth.USER_NOT_FOUND` | 404 | "No account for this phone — sign up first" (links to `/register`) |
| `auth.PHONE_TAKEN` | 409 | "already registered — try signing in" |
| `auth.INVALID_PHONE` | 400 | invalid-number copy |
| `auth.INVALID_OTP` / `auth.OTP_EXPIRED` | 401/410 | code-incorrect-or-expired copy (401 = wrong code or replay of a consumed code; 410 = unconsumed but expired) |
| `auth.OTP_RATE_LIMITED` / `auth.OTP_ATTEMPTS_EXCEEDED` | 429 | rate-limited copy (uses `Retry-After` when the in-memory limiter sent one) |
| `auth.SMS_PROVIDER_ERROR` / `auth.SMS_NOT_CONFIGURED` | 502/501 | SMS-unavailable copy (501 = no `SMS_ALIYUN_*` / `PHONE_AUTH_ENABLED` unset on the backend) |

* **Email/password path is dormant, not deleted:** both pages keep the email forms behind `const ENABLE_EMAIL_LOGIN = false` (`src/pages/Login.tsx`) and `const ENABLE_EMAIL_REGISTER = false` (`src/pages/Register.tsx`). Flip the flag to restore the email surface — no code was removed.
* **`devCode` — mock only:** the embedded mock (`mock/`, quickstart §1D) has no SMS channel, so its `send-code` response carries an extra `devCode` field holding the OTP so the flow is clickable locally; `PhoneAuthForm` renders it as a hint. The real backend NEVER returns `devCode` — without `SMS_ALIYUN_*` it engages a dev log stub (`sms-console-dev`) that prints OTPs to the SERVER console when `NODE_ENV !== 'production'` (production never stubs: absent config → `501 SMS_NOT_CONFIGURED`).

## 3. Org & tenant isolation

* No backend "current org". Frontend owns `activeOrgId` in `localStorage` (`ACTIVE_ORG_KEY="activeOrgId"` as in `web/App.tsx`). `useOrgSwitcher(api)` pattern: list `/orgs`, store choice, pass `?orgId=` on every org-scoped call.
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

| Code | Status | When | UI |
|---|---|---|---|
| `core.INVALID_ARGUMENT` | 400 | Zod fail, missing `?orgId=` | show `details` |
| `auth.UNAUTHENTICATED` | 401 | no cookie / bad key | redirect login / re-issue key |
| `model-registry.MODEL_NOT_FOUND` / `VERSION_NOT_FOUND` / `VERSION_NOT_AVAILABLE` | 404/409 | wrong orgId, version not `available` → can't deploy | 404 page / "version not ready" |
| `model-registry.INVALID_STATE_TRANSITION` | 409 | `PATCH /models/:m/versions/:v` illegal lifecycle | disable button (see §6) |
| `artifact-storage.BLOB_NOT_FOUND` / `MANIFEST_NOT_FOUND` | 404 | `complete` before `PUT`, or `GET manifest` before `complete` | retry upload flow |
| `deployment-lifecycle.DEPLOYMENT_NOT_FOUND` / `INVALID_STATE_TRANSITION` / `DEPLOYMENT_NAME_TAKEN` | 404/409/409 | duplicate name, scale during `provisioning` | show conflict |
| `deployment-lifecycle.PROVISIONING_PENDING` | 503 | `poll`/`getProvisioningStatus` still queued | poll with backoff |
| `gpu-sourcing.NO_CAPACITY` / `PROVIDER_UNAVAILABLE` | 503/502 | no GPU | retry / choose other `gpuType` |
| `training-lifecycle.JOB_NOT_FOUND` / `DATASET_NOT_FOUND` | 404 | wrong `?orgId=` | 404 |
| `training-lifecycle.INVALID_STATE_TRANSITION` / `RESUME_LIMIT_EXCEEDED` / `NON_RECOVERABLE_FAILURE` | 409 | cancel/completed→resume, OOM | disable resume |
| `api-gateway.MODEL_FIELD_MISSING` / `DEPLOYMENT_NOT_FOUND` / `COLD_START_IN_PROGRESS` / `QUOTA_EXCEEDED` / `TOKEN_RATE_LIMITED` | 400/404/503/429/429 | missing `model`, cold start, buckets | show `Retry-After` |
| `api-gateway.QUOTA_EXCEEDED` / `training-lifecycle.QUOTA_EXCEEDED` / `eval.QUOTA_EXCEEDED` (balance refusal) / `pool-management.RESERVATION_BALANCE_REFUSED` | 429 | consumption gate: overdue terms / receivables ≥ ¥500 / exhausted pool — refusal reason `balance` | "top up or settle outstanding invoice" copy; honor `Retry-After` |
| `storage-billing.*` / `inference-billing.PRICING_NOT_FOUND` | 404 | priced catalog missing | contact ops |

### 4.3 Rate limits & cold start

* Gateway: dual bucket per deployment per key — `requests/min` + `tokens/min` (`createRateLimiter`). Headers: `Retry-After` seconds on `429`. Frontend should queue or backoff, show "rate limited, retry in Xs".
* Deployment cold start: `POST /v1/*` while `scaled_to_zero → cold_starting → provisioning` → `503` with `Retry-After: 5` + `coldStartHoldThresholdMs=5000`. Frontend retries after delay (white in `test/api-gateway-token-quota.e2e.test.ts`). `GET /deployments/:id` polls state — show spinner during `provisioning|loading|cold_starting`.

## 5. Domain models (wire → `components.schemas` in YAML)

* **Model** `active|deprecated|deleted` — container, `defaultVersionId` nullable.
* **ModelVersion** `validating|available|failed|deprecated|deleted`, `visibility private|public`, `lineageType upload|fine_tune|quantize`, `manifestUri` = `models/{org}/{model}/{version}/manifest.json` (object storage), `detectionResult` nullable (see below).
* **DetectionResult** `family` (`llama…other`), `architecture` nullable, `parameterCount` (B), `confidence high|medium|low|very_low`, `quantizationState {none|prequantized}`, `compatibleRuntimes` priority-ordered, `minVramMb`, `detectedVia` 1-5 (see `src/modules/model-detection/service.ts`).
* **Deployment** `state` 9-state, `gpuType/gpuCount/tp/pp`, `runtimeConfig`, `pricing {pricePerSecondCny}`, `idleTimeoutSeconds` (default 300), `endpointUrl` null until `ready`.
* **DeploymentPlan** from `POST /sizing/plan` → feed to `POST /deployments`.
* **Dataset** `jsonl|csv|parquet|hf_dataset`, `schema.fields`, `rowCount`, `manifestUri`.
* **TrainingJob** 10-state, `method sft|dpo|lora|qlora|full_ft|ppo`, `hyperparameters`, `gpuType/gpuCount`, `spec`, `outputVersionId` null until `completed`.
* **Checkpoint / Progress** `metrics {loss,…}`, `currentStep/totalSteps`.
* All timestamps `ISO8601` strings (DB `Date` → wire `string`). IDs `ULID` (`@saaskit/shared`).

## 6. State machines — what UI must enforce

### 6.1 Deployment 9-state (frozen `src/modules/deployment-lifecycle/state-machine.ts`)

```mermaid
stateDiagram-v2
  [*] --> creating
  creating --> provisioning: POST /deployments
  provisioning --> loading: pool acquire ready
  loading --> ready: runtime load ready
  ready --> idle: idle 300s
  idle --> scaling_down: 30s drain
  scaling_down --> scaled_to_zero
  scaled_to_zero --> cold_starting: POST /v1/* (inference)
  cold_starting --> provisioning: re-provision
  creating --> failed: any fail
  provisioning --> failed
  loading --> failed
  ready --> failed
  idle --> failed
  scaling_down --> failed
  scaled_to_zero --> failed
  cold_starting --> failed
  failed --> [*]: terminal (no exit, create new)
```

| State | Allowed UI actions | Polling |
|---|---|---|
| `creating|provisioning|loading|cold_starting` | show spinner, disable scale/delete? `DELETE` allowed → `failed` | `GET /deployments/:id?orgId=` every 3-5s (provision poll budget 120s) |
| `ready|idle` | inference via `POST /v1/*` works, `PATCH` idleTimeout, `DELETE` | — |
| `scaling_down` | show "draining 30s" | poll until `scaled_to_zero` |
| `scaled_to_zero` | inference triggers `cold_starting→503 Retry-After` | — |
| `failed` | show error, CTA "Create replacement" (no resume) | — |

`409 INVALID_STATE_TRANSITION` if you `PATCH` during wrong state (enforced by `ENTRY_STATES`).

### 6.2 Training job 10-state (frozen `src/modules/training-lifecycle/service.ts`)

```mermaid
stateDiagram-v2
  [*] --> queued
  queued --> provisioning: startJob / sweep
  provisioning --> initializing: node ready
  initializing --> running: framework launch
  running --> checkpointing: checkpointJob
  checkpointing --> running: resume running
  running --> finalizing: auto
  checkpointing --> finalizing
  finalizing --> completed: registerDerivedVersion (fine_tune)
  running --> failed
  checkpointing --> failed
  finalizing --> failed
  provisioning --> failed
  initializing --> failed
  queued --> cancelled: cancel
  provisioning --> cancelling --> cancelled
  initializing --> cancelling --> cancelled
  running --> cancelling --> cancelled
  failed --> initializing: resume (if not OOM, resumeCount < max)
  completed --> [*]
  cancelled --> [*]
```

| State | CTA | Guard |
|---|---|---|
| `queued|provisioning|initializing|running|checkpointing` | `POST /training/jobs/:id/cancel` → `cancelling` | `QUOTA_EXCEEDED` / `NO_CAPACITY` → show retry |
| `failed` | `POST /training/jobs/:id/resume` **only if** `resumeCount < config.maxAutoResumes` and `!oom` → `initializing`; else `NON_RECOVERABLE_FAILURE` / `RESUME_LIMIT_EXCEEDED` | disable resume on terminal OOM |
| `completed` | link `outputVersionId` → `GET /models/:m/versions/:v` (lineage `fine_tune`) | — |
| `cancelling|finalizing` | spinner, disable cancel again | poll |

Poll `GET /training/jobs/:id?orgId=` every 5s; `GET /training/jobs?orgId=&state=` for list filtering.

## 7. Critical flows — copy these sequences

### 7.1 Upload model (content-addressed, dedup, detection)

```mermaid
sequenceDiagram
  participant FE as Frontend
  participant API as POST /artifacts
  participant S3 as Object Storage (presigned)
  participant REG as Model Registry
  FE->>API: POST /artifacts/blobs/init-upload {blobKey: sha256hex} ?orgId=
  API-->>FE: {uploadUrl, blobKey: blobs/{sha256}}
  FE->>S3: PUT uploadUrl (body=bytes) // direct, not via backend
  FE->>API: POST /artifacts/blobs/complete {sha256,size,originalPath} ?orgId=
  API-->>FE: {blobRef}
  FE->>API: POST /models {name} ?orgId= → {model}
  FE->>API: POST /models/:modelId/versions {manifestUri, lineageType:upload} ?orgId= → {version: validating}
  Note over API,REG: backend runs model-detection 5-level fallback → PATCH detectionResult, setVersionAvailable → available or failed
  FE->>API: GET /models/:m/versions/:v?orgId= (poll until lifecycleState=available)
```

* Compute `sha256` client-side (WebCrypto). `blobs/{sha256}` dedup — re-uploading same bytes is free (backend `complete` just increments refcount).
* `manifest.json` is at `models/{org}/{model}/{version}/manifest.json`; `GET /artifacts/manifests/:m/:v?orgId=` reads it. `DELETE` is GC (refcount).
* `422 UNSUPPORTED_ARCHITECTURE` from detection → version `failed` with error; frontend surfaces `detectionResult.warnings`.

#### 7.1b Multipart upload (files ≥ multipart threshold — S3 single PUT caps at 5 GiB)

Same content-addressed blob, five endpoints under `/artifacts/blobs/multipart/`:

1. `POST …/init {blobKey: sha256hex, sizeBytes, partSize?}` → `{uploadId, key: blobs/{sha256}, partSize}` — server may clamp `partSize`; always use the returned value.
2. `POST …/sign-parts {uploadId, key, partNumbers[]}` → `{urls:[{partNumber,url}]}` — **request part URLs in batches as you go** (each is a presigned PUT with `uploadUrlExpiresIn` lifetime; never presign all parts upfront).
3. `PUT` each `Blob.slice()` part directly to its URL → read the `ETag` response header verbatim (quotes included).
4. `POST …/complete {uploadId, key, sha256, size, originalPath, parts:[{partNumber,etag}]}` → `{blob}` — meters `storage_bytes` like single-shot complete.
5. `POST …/abort {uploadId, key}` → `{aborted:true}` — idempotent (NoSuchUpload still returns aborted).

Resume: `POST …/list-parts {uploadId, key}` → `{parts:[{partNumber,etag,size}]}` reconciles local progress after crash/reload; a stale uploadId answers 404 → re-init. Orphan MPUs are reaped by the bucket's `AbortIncompleteMultipartUpload` lifecycle rule.

### 7.2 Sizing → deploy

```
POST /sizing/plan {DetectionResult, catalog: GET /gpu/catalog?orgId= } → {DeploymentPlan {gpuType,gpuCount,tp,pp,vramBreakdown,costPreview}}
POST /deployments {modelId,versionId,name,plan} ?orgId= → {deployment: creating} // row only — bringUp is explicit
PATCH /deployments/:id {action:"start"} ?orgId=   // drives provisioning → loading → ready
GET /deployments/:id?orgId= (poll 3s until ready) // provisioning 30-120s, loading 20-60s
POST /sizing/validate-override {gpuType,gpuCount} → 422 gpu-sizing.INSUFFICIENT_VRAM if too small
```

* `plan` is opaque — forward verbatim. Manual override must pass `validate-override` first.

### 7.3 Inference (gateway, SSE, cold start)

```ts
// non-stream
const res = await fetch("/v1/chat/completions", {method:"POST", headers:{Authorization:`Bearer ${key}`,"Content-Type":"application/json"}, body: JSON.stringify({model: deploymentName, messages:[{role:"user",content:"hello"}]})})
if (res.status===503) { const ra = res.headers.get("Retry-After")||"5"; await sleep(ra*1000); retry() }
if (res.status===429) { /* TOKEN_RATE_LIMITED, backoff */ }

// stream
const res2 = await fetch("/v1/chat/completions", {method:"POST", headers:{Authorization:`Bearer ${key}`}, body: JSON.stringify({model: deploymentName, messages, stream:true})})
for await (const chunk of sseStream(res2)) { /* data: {"choices":[{"delta":{"content":"…"}}]} — OpenAI compat; Anthropic /v1/messages uses same upstream after ProtocolTranslator */ }
```

* `model` field = **deployment `name`** (not `id`/`versionId`). Deployment pins `versionId` at creation; per-call routing doesn't exist.
* `stream:true` → `text/event-stream` via `streamSSE`; frontend uses `EventSource` or `fetch` + `ReadableStream` decoder. Errors mid-stream come as `data: {"error":…}`.
* Gateway measures `forwardPass` → async `inference-billing` queue (`gpuSeconds=gpuCount*seconds`).

### 7.4 Datasets → training → derived version

```
POST /datasets {name,format,schema,manifestUri,rowCount} ?orgId= → {dataset}
POST /training/jobs {baseModelId,baseVersionId,datasetId,method,gpuType,gpuCount} ?orgId= → {job: queued}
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

### 7.5 Quantization

```
GET /quantization/options/:versionId?orgId= → {options: [{method:awq|gptq|gguf|bitsandbytes_4bit|fp8, bits, estimatedVramMb}]}
POST /quantization/pre-quantize {orgId,versionId,method,bits} → {version: derived, lineageType:quantize}
POST /quantization/select {orgId,versionId,method} // bitsandbytes realtime, no derived version
```

## 8. Conventions

* **Query auth:** every org-scoped route needs `?orgId=` (even `POST` — body `orgId` is also accepted but query wins via `resolveOrg`). Entity ids are path params with non-`id` names.
* **Pagination:** `?limit=` (max 100, default 20) newest-first; no cursor yet — frontend slices. `GET /models`, `/deployments`, `/training/jobs`, `/datasets`, `/eval/runs` all cap `limit` — and every list response also carries `total`, the full org-scoped count honoring the same filters (for `/training/jobs`, the `?state=` filter), not capped by `limit`; count Badges and filter chips read `total` where the org-wide figure is wanted, not the page length. (Exception: `GET /deployments` has no `?state=` filter, so the Deployments page deliberately counts visible rows — every number on that page keeps the same page scope.)
* **Idempotency:** `blobs/{sha256}` dedup + `init-upload` idempotent; other writes are not idempotent — frontend debounces buttons, backend dedups via `ulid`.
* **Timestamps:** `createdAt/updatedAt` ISO8601 strings; `created_at` DB is `timestamptz`.
* **CORS/proxy:** frontend repo `vite.config.ts` proxies `27` prefixes to `:3000`. In prod, either same-origin static serve or set `Access-Control-Allow-Origin` + `Allow-Credentials`. Cookie needs `SameSite=Lax` + HTTPS.
* **No RLS:** tenant isolation is `WHERE org_id=$1` — frontend must never rely on `403`; treat `404` as "not in your org".
* **Billing reads:** `GET /billing/*/usage?orgId=&startDate=&endDate=` — hourly rollups via `metering.queryUsage`. `POST /billing/training/estimate` is preview only.

## 9. Dev environment (frontend team)

```bash
# backend (needs PostgreSQL 16)
cp .env.example .env   # set JWT_SECRET 32+ chars, DATABASE_URL
pnpm install
pnpm db:setup          # collects @saaskit/* + ./migrations via collectSaasKitMigrations
pnpm dev               # :3000  (Node ≥22, pnpm ≥11)
# frontend (separate repo — the console; backend no longer ships web/)
cd F:/InferenceFrontEnd && pnpm dev   # :5173 → proxies to :3000, cookie flows
# verify
curl http://localhost:3000/ready # {"status":"ok"}
```

* Mock fallbacks if env absent: `createS3Mock`, `createMockGpuProvider`, `createMockRuntimeAdapter` (see `src/composition.ts`) — frontend works without real S3/GPU in dev.
* Or use the seeded prod org (ask backend): 1 org + 2 users + `Qwen2-0.5B-Instruct` `available` version + `ready` deployment `qwen-test` + `sk-…` key. Accepts `POST /v1/chat/completions {model:"qwen-test",…}` immediately (no cold start on the prod warm pool).

## 10. Console implementation

The backend's bundled `web/` scaffold was removed — the console is the separate
frontend repo (`F:/InferenceFrontEnd`, this repo). The equivalent of the old
`web/App.tsx` pattern lives in `src/App.tsx` (`AuthGate`/`Protected`) +
`src/lib/api.ts` (`apiFetch`) + `src/stores/` (`useAuth`/`useOrg`,
`localStorage ACTIVE_ORG_KEY`). Deploy: `docs/deploy.md`.

## 11. Checklist for UI

* [ ] Login → org switcher (persists), `?orgId=` on all calls
* [ ] Models: create, list, versions (poll `validating→available`), manifest viewer
* [ ] Upload: sha256+presigned `PUT`+`complete`+`createVersion` wiring, error for `UNSUPPORTED_ARCHITECTURE`
* [ ] Sizing preview + deployment create → poll state machine §6.1; show `Retry-After` on `503`
* [ ] Inference playground: key management (`POST /api-keys`), `POST /v1/*` with `stream:true` SSE renderer, rate-limit banner
* [ ] Training: dataset create → job submit → poll §6.2 → cancel/resume → link `outputVersionId`
* [ ] Billing: `GET /billing/*/usage` tables (CNY via ADR-0019), `POST /billing/training/estimate` preview
* [ ] Errors: per-code toasts, `INVALID_STATE_TRANSITION` disables CTAs, `404` as "not found in org"

Questions → backend owns `docs/openapi.yaml` regeneration; frontend never edits Zod/migrations. See `docs/architecture.md` + `docs/PRD.md` for product intent, `src/index.ts`/`src/composition.ts` for provider seams (all four live in the backend repo).

## 12. Glossary

**Envelope** — backend wrapper around domain payload (`{ data: T }`, `{ success, data: T }`, `{ data: { data: T } }`; pagination `{ data: T[], total, … }` siblings at the envelope level are dropped). Transport adapter (`src/lib/transport.ts` — exported `peelEnvelope`, the only transform `apiFetch` runs) peels these standard `data` layers and nothing else: keyed payloads like `{ key: T[] }` or multi-part `{ job, progress, status }` are the endpoint's own shape and survive intact — each `src/lib/resources/*` fetcher declares the post-envelope wire type at `apiFetch<T>` and digs its documented keys, so a new backend sibling stays additive instead of silently changing a return type or dropping fields. `src/lib/unwrap.ts` holds only view helpers (date/id formatting) — no peeling.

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
| `GET /billing/invoice-requests?orgId=` | `{ invoices: [{ id, orgId, userId, outTradeNo, titleType: 'personal'\|'company', title, taxId, amountCents, invoiceNumber, status: 'requested'\|'issued'\|'voided', createdAt, updatedAt, issuedAt }] }` | Newest first. `amountCents`/`invoiceNumber` stay `null` until the back office issues the invoice — the console renders "—" until then (so does `issuedAt`). |
| `POST /billing/invoice-requests?orgId=` `{ outTradeNo, titleType, title, taxId? }` | `{ invoice }` | v1 UX is paste-the-order-number: `outTradeNo` is the 支付宝账单 商户订单号 (`out_trade_no`) — there is **no trades-history endpoint**. `taxId` is required when `titleType='company'`. Errors: 404 `invoicing.TRADE_NOT_FOUND` (nonexistent OR another org's trade — same code, no existence leak), 400 `invoicing.TRADE_NOT_CONFIRMED` (trade not settled), 409 `invoicing.INVOICE_ALREADY_REQUESTED`, 400 `core.INVALID_ARGUMENT` (Zod: company title without taxId, invalid titleType). |

* Naming: deliberately NOT `/billing/invoices` — the framework `@saaskit/module-billing` owns that URL for its own provider-invoice listing; `/billing/invoice-requests` names what the product module actually creates (v1 only ever writes `status='requested'`; `requested → issued | voided` transitions belong to the human back-office flow).
* Mock parity: `mock/handlers/mlops.ts` serves both routes; the seed carries a confirmed trade, a pending trade, and a confirmed trade that already has a seeded `requested` ledger row — so the table renders and every error path (404/400/409 + company-without-taxId 400) is demoable in `VITE_MOCK=true`.

## 15. Subscription billing — RETIRED (superseded by the balance funding path; console removal landed 2026-09-26)

> **RETIRED 2026-09-24 by ADR-0036; the console-side removal landed 2026-09-26.** There is no subscription, no plan price and no recurring fee anywhere in the product. The console’s 订阅 section is gone (the 订阅 card and its hook were removed; `src/pages/billing/` now holds only the wallet card, its hooks and the estimate box), and the routes below are superseded: `GET /billing/subscription`, `POST /billing/checkout`, `POST /billing/cancel`, `PATCH /billing/subscription`. Funding the balance is `POST /billing/topup` (Alipay cashier, ¥10–¥50,000) → poll `GET /balances` until the credit lands, plus the contract-order path (ADR-0030); the full rule and the UI obligations are in the backend copy of this contract (`F:/InferenceAndTrain/docs/frontend-contract.md` §8.1). Everything below is the pre-cutover record, kept for history.

Framework `@saaskit/module-billing` routes (summarized in `openapi.yaml` under `# ── Billing ──`). Resource module: `src/lib/resources/billing.ts`.

| Call | Body → `data` | Notes |
|---|---|---|
| `GET /billing/subscription?orgId=` | `{ subscription: Subscription \| null }` | `null` until the first checkout lands — a valid state, NOT 404. |
| `POST /billing/checkout?orgId=` `{ priceId, provider, successUrl, cancelUrl }` | `201 → CheckoutSession { sessionId, url, customerId }` | Redirect to `url`. Errors: 400 `billing.INVALID_PROVIDER` (provider key not wired), 400 `billing.INVALID_PRICE` (priceId not in planMap). |
| `POST /billing/cancel?orgId=` | `{ canceled: true }` | **No body** — the subscription is resolved from session user + org. 404 `billing.SUBSCRIPTION_NOT_FOUND` when none exists. |
| `PATCH /billing/subscription?orgId=` `{ plan }` | `{ subscription }` | Plan change by internal plan name. 400 `billing.SAME_PLAN`/`billing.SUBSCRIPTION_CANCELED`, 404 `billing.SUBSCRIPTION_NOT_FOUND`. Not yet consumed by the console. |

### priceId contract — the checkout identifier list is part of this contract

There is **no priceId discovery API** (`GET /billing/plans` reads the admin-seeded `billing_prices` table, not the checkout planMap). The console resolves the provider at runtime via `GET /observability/capabilities` (`payment.providers`), then maps `(plan, provider)` → priceId from `PLAN_PRICE` in `src/lib/resources/billing.ts`. That table MUST mirror the backend's planMap (`src/composition.ts`, fed by `ALIPAY_PRICE_MAP`/`WECHAT_PRICE_MAP` env):

| plan | mock (dev) | alipay / wechat_pay (prod) |
|---|---|---|
| `payg` | `price_mock` | `price_payg_monthly` |
| `committed` | `price_mock_committed` | `price_committed_monthly` |

**The priceId/planMap table and this rule are retired (2026-09-26).** No `PLAN_PRICE` table belongs in `src/lib/resources/billing.ts` and the console sends no `priceId` — the money path is `POST /billing/topup` plus `GET /balances` (backend copy §8.1). Do not restore them.

**Renewal and lapse do not exist (2026-09-26).** With the subscription gone there is no renewal, no `currentPeriodEnd`, and no lapse sweep to describe — the paragraph that stood here (one-shot Alipay `page.pay`, period extension, grant expiry, plan picker) is retired with the routes. Consumption stops at zero balance and resumes after a top-up credits; nothing is renewed and no paid amount is refunded through the product.

## 16. Notifications inbox (console `/notifications` page)

Framework `@saaskit/module-notifications-hub` routes, documented field-for-field in `openapi.yaml` (`Notification` schema, `# ── Notifications`). Resource module `src/lib/resources/notifications.ts`; page `src/pages/Notifications.tsx`.

| Call | Response `data` | Notes |
|---|---|---|
| `GET /notifications/inbox?orgId=&status=&limit=&cursor=` | `{ inbox: Notification[], nextCursor: string \| null, unreadTotal: number }` | Newest first. `status` = `unread \| read \| archived \| all` (default `all`); `limit` ≤ 100. Cursor-paginated on the notification id — pass `nextCursor` back as `?cursor=`. Per-user **and** per-org: the hub resolves the recipient from the session, so the console never names a user. `unreadTotal` is the session user's unread count for the org (`read_at IS NULL AND archived_at IS NULL` — the `status=unread` scoping): a badge number, unaffected by `?status=`/`?cursor=`; the header bell and the page's unread chip both read it. |
| `POST /notifications/inbox/{notificationId}/read?orgId=` | `{ read: true }` | Idempotent — already-read is a no-op, not an error. 404 `notifications.NOT_FOUND` for a nonexistent **or** another user’s notification (no existence leak). No request body. |

* **The action link is `data.actionUrl`, console-relative.** A notice’s call to action lives in the hub-persisted top-level `data` object as `data.actionUrl`; the hub validates and **drops** `inApp.url`, so that field is never the link (normative rule: backend copy §8.3). The console accepts only `/…` — never `//host/…`, `/\host/…` (browsers collapse `\` to `/`, so it is `//host/…` the moment the href leaves the router), whitespace/control chars, or an absolute URL — and renders anything else as copy-only, so an inbox row can never become a redirect.
* **Known gaps (backend ticket 35):** the page reads one 50-item page and ignores `nextCursor`, there is no mark-all-read, and nothing writes `archived_at`. The unread nav badge gap is closed — the header `Bell` (`Layout.tsx` → `/notifications`) polls the inbox's `unreadTotal`.
* **The refill reminder is switched off** (`POOL_REMINDER_ENABLED = false`, 2026-09-26): the seeded `billing.pool_reminder` notice under `VITE_MOCK=true` (see `mock/README.md`) demonstrates the carrier, not live traffic.
