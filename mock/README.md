---
last-verified: 2026-09-19
verified-against: f3111c7c949fe15ff129aabb3c1bb55c6ccae51d
agent-audience: context
---

# Mock API — backend-less development

Full in-process backend mock mounted by a Vite plugin (`mock/index.ts`). With it enabled, **every page, button and flow of the console works with zero real backend**: login/register, org switcher, model upload (presigned PUT), deployments with a live state machine, datasets/training with progress, quantization, billing, observability, and `/v1/*` SSE inference including cold-start and rate-limit behavior.

## Enable / disable

```bash
# .env (source: .env.example)
VITE_MOCK="true"     # mock active for pnpm dev AND pnpm preview
VITE_MOCK="false"    # normal dev — proxy to real backend on :3000
```

Also settable per-invocation: `VITE_MOCK=true pnpm dev`. When active the dev server prints a banner with the demo credentials; when disabled nothing changes (app code never imports `mock/`).

## Demo data (seeded on every server start)

| What | Value |
|---|---|
| Login | `test@example.com` / `Test1234!` (owner); `alice@example.com` / `Test1234!` (member — gives `/members` a non-owner row) |
| Org | `acme` (`org_acme000000000000000000`) |
| API key (plaintext) | `sk-demo-0123456789abcdef0123456789abcdef` |
| Deployment `qwen-test` | `ready`, warm — stream immediately |
| Deployment `llama-cold` | `scaled_to_zero` — inference triggers the 503 cold-start flow |
| Deployment `failed-demo` | `failed` terminal state |
| Models | `qwen-test` (v1 available, v2 validating→available after 6s), `llama-demo` (v1 + fine-tune v2), `qwen2.5-hub` (hub import: v1 pinned, v2 still hub-referenced) |
| Datasets | `sft-demo-chat` (jsonl, 1200 rows), `dpo-preference-pairs` (jsonl, 860 rows) |
| Training jobs | one in-flight (seeds at `provisioning` → `running`, completes ~1min, creates derived version), one `completed`, one `failed` (OOM → resume 409) |
| Eval runs | two `completed` (contains-scored + judge-scored, fine-tune vs base, full comparison reports), one `failed` — new runs go `queued → running → completed` in ~11s with a deterministic per-example report |

State is **in-memory** — `pnpm dev` restarts reset everything. Restarting the dev server also re-seeds.

## Demo triggers

- **Cold start**: run inference against `llama-cold` → `503 COLD_START_IN_PROGRESS` + `Retry-After: 5`; the deployment turns ready after ~4s so the Playground's automatic retry succeeds. Deployments also cycle `ready → idle → scaling_down → scaled_to_zero` over ~10 minutes, so cold starts recur naturally.
- **Rate limit**: put `/429` (or `/quota`) in the prompt → `429 TOKEN_RATE_LIMITED` (resp. `QUOTA_EXCEEDED`) + `Retry-After: 8`.
- **Upload**: Models → upload file → init-upload hands out a same-origin `uploadUrl` (`/__mock/blob/{sha256}`); the middleware sink accepts the PUT and `complete` dedups by sha256. Files ≥ `MULTIPART_THRESHOLD` (128 MiB) exercise the `multipart/*` routes instead — `sign-parts` hands out `/__mock/blob-part/{uploadId}/{n}` URLs and the part sink stores etags until `complete`.

## Fidelity contract

Envelopes and semantics mirror the real backend (`F:/InferenceAndTrain`), verified against module sources:

- Success envelope `{success:true, data:T}`; errors `{success:false, error:{code,message,details?}}` with proper HTTP status (`@saaskit/shared ok/err`).
- Gateway `/v1/*`: Appendix-C error shape `{error:{type,message,code,param,retry_after}}` + `Retry-After` header; OpenAI-compatible SSE frames ending `data: [DONE]`; Anthropic event stream on `/v1/messages`; Bearer `sk-*` auth only (cookie ignored).
- State machines: deployment 9-state (§6.1) and training 10-state (§6.2) per `frontend-contract.md`, with compressed dwell times (`mock/db.ts:TIMINGS`); versions validate `validating→available` in 6s with detection filled.
- Org isolation: cross-org reads return 404 with the domain code, same as missing.

### Deliberate deviations (each fixes a real console breakage or dev blocker)

1. **`GET /models/:m/versions` (list)** — no such backend route; the console calls it. Filled in.
2. **`GET /dispatch/config`** — no such backend route; the GPU panel calls it. Filled in.
3. **`/auth/session`** — backend has only `/auth/me`; the console's fallback needs a 401-when-unauthenticated endpoint (a 200 `{user:null}` peels to a truthy object and defeats the login redirect).
4. **Upload `uploadUrl`** — same-origin `/__mock/blob/{sha256}` instead of the unreachable fake-AWS presigned URL the dev S3 mock emits.

Former deviations 4-6 of the pre-C3 list (`/gpu/catalog` returned flat `{specs,…}`, `POST /sizing/plan` returned the plan flat, `/quantization/options/:v` carried an extra `versionId`) existed only because the console peeler could not unwrap `{catalog}`/`{plan}`/`{options}`. Keyed payloads are now dug explicitly by the resource fetchers (resources/gpu digs `catalog`, resources/sizing digs `plan`, resources/quantization digs `options`), so the mock restores the backend-wrapped wire exactly. `POST /sizing/plan` still also accepts the wizard's `{modelId,versionId}` body in addition to the backend's `{detection,catalog,overrides}`.

## Layout

```
mock/
├── index.ts            Vite plugin (configureServer + configurePreviewServer), banner
├── server.ts           middleware: prefix gating, SPA passthrough, sessions, blob sink, 404s
├── router.ts           method+pattern router, ok()/fail() envelopes, SSE writer, cookies
├── db.ts               entity types, GPU catalog, TIMINGS, in-memory Db
├── machines.ts         deployment/training/eval/version tick functions (pure, testable)
├── seed.ts             deterministic demo data (DEMO constants)
├── testkit.ts          shared test harness (fake clock, seeded Db, request helpers)
└── handlers/
    ├── util.ts         shared helpers (detectFromName, hashInt, org lookups)
    ├── core.ts         /ready /health /auth/* /orgs /api-keys /notifications /audit /webhooks
    ├── registry.ts     /models + versions /artifacts /sizing /gpu /deployments /quantization /pool /queue /dispatch /hub-import
    ├── mlops.ts        /datasets /training /eval /billing /observability
    └── gateway.ts      /v1/chat/completions · /v1/completions · /v1/embeddings · /v1/messages (SSE)
```

Tests: `mock/contract.test.ts` (wire shapes vs the console's own envelope peel + resource digs), `mock/gateway.test.ts` (SSE/cold-start/429), `mock/eval.test.ts` (eval runs), `mock/machines.test.ts` (fake-clock state machines), `mock/phone.test.ts` (OTP flow) — run via `npx vitest run` (include pattern covers `mock/**/*.test.ts`).
