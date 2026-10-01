---
last-verified: 2026-09-30
verified-against: d0f7ac4d012d07614488635e07e5ac77a0548929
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
| Notifications | one `billing.pool_reminder` notice (`ntf_poolreminder0000000`, unread) carrying `data.actionUrl: /billing?topup=19.00` — the row that makes the inbox's action link demoable |
| Announcements | three board rows: `ann_launchpromo000000000` (pinned `activity`, live, CTA `/billing?topup=19.00` — feeds the landing bar, Dashboard 最新动态 and the console pinned banner), `ann_maintenance00000000` (plain live announcement), `ann_scheduled000000000` (window opens in a week — admin-only until then, proves the live-window filter) |

State is **in-memory** — `pnpm dev` restarts reset everything. Restarting the dev server also re-seeds.

## Demo triggers

- **Cold start**: run inference against `llama-cold` → `503 COLD_START_IN_PROGRESS` + `Retry-After: 5`; the deployment turns ready after ~4s so the Playground's automatic retry succeeds. Deployments also cycle `ready → idle → scaling_down → scaled_to_zero` over ~10 minutes, so cold starts recur naturally.
- **Rate limit**: put `/429` (or `/quota`) in the prompt → `429 TOKEN_RATE_LIMITED` (resp. `QUOTA_EXCEEDED`) + `Retry-After: 8`.
- **Referral binding** (ADR-0042 — the unconditional launch grant is retired): an invite link `/?ref=<inviter org id>` stores a pending code, and the console POSTs `/acquisition/referral-bind` once on the org's first authenticated interaction → `bound:true, reason:"bound"`; later calls answer `reason:"existing"`, and `self_referral`/`unknown_inviter` are 200 decisions too. `GET /acquisition/referral` reports the org's state (the mock has no top-up flow, so `reward` stays `null`). A phantom inviter org `f47ac10b-58cc-4372-a567-0e02b2c3d479` is seeded so the bind resolves. First-top-up match and the ¥20/¥20 referral pair are backend-issued — the mock never mints grant rows itself; seed `creditGrants` directly to demo the 赠送额度 line.
- **Upload**: Models → upload file → init-upload hands out a same-origin `uploadUrl` (`/__mock/blob/{sha256}`); the middleware sink accepts the PUT and `complete` dedups by sha256. Files ≥ `MULTIPART_THRESHOLD` (128 MiB) exercise the `multipart/*` routes instead — `sign-parts` hands out `/__mock/blob-part/{uploadId}/{n}` URLs and the part sink stores etags until `complete`.
- **Notifications inbox**: `/notifications` lists the seeded notice above; its action link renders from `data.actionUrl` and navigates to `/billing?topup=19.00` (pre-filled, clamped to the wallet's ¥10 minimum). The seed demonstrates the **carrier**, not live behaviour — the backend's refill reminder is switched off (`POOL_REMINDER_ENABLED = false`, 2026-09-26), so nothing generates a new notice. `inApp.url` is never the carrier: the hub drops it (backend `docs/frontend-contract.md` §8.3).

## Fidelity contract

Envelopes and semantics mirror the real backend (`F:/InferenceAndTrain`), verified against module sources:

- Success envelope `{success:true, data:T}`; errors `{success:false, error:{code,message,details?}}` with proper HTTP status (`@saaskit/shared ok/err`).
- Gateway `/v1/*`: Appendix-C error shape `{error:{type,message,code,param,retry_after}}` + `Retry-After` header; OpenAI-compatible SSE frames ending `data: [DONE]`; Anthropic event stream on `/v1/messages`; Bearer `sk-*` auth only (cookie ignored).
- State machines: deployment 9-state (§6.1) and training 10-state (§6.2) per `frontend-contract.md`, with compressed dwell times (`mock/db.ts:TIMINGS`); versions validate `validating→available` in 6s with detection filled.
- Org isolation: cross-org reads return 404 with the domain code, same as missing.
- Counts: list endpoints (`/models` `/datasets` `/training/jobs` `/eval/runs` `/deployments`) emit `total` — the full org-scoped count honoring the same filters, not capped by `limit` — and `/notifications/inbox*` emits `unreadTotal` (two seeded notices are unread — the `billing.pool_reminder` row plus one more — so the bell badge shows 2).

### Deliberate deviations (each fixes a real console breakage or dev blocker)

1. **Upload `uploadUrl`** — same-origin `/__mock/blob/{sha256}` instead of the unreachable fake-AWS presigned URL the dev S3 mock emits.
2. **OTP `Retry-After`** — `send-code` 429 carries `Retry-After: <remaining s>` so the console can show the resend countdown; `@saaskit/module-auth`'s real `OTP_RATE_LIMITED` throws with no retry hint, so production degrades to the static "try again later" copy.
3. **`GET /observability/capabilities` slots** — the mock reports static fully-configured slots (`mock:false`, `payment:['alipay']`) instead of the backend's resolved provider config.

Former deviations, now closed: `GET /models/:m/versions` and `/auth/session` match backend reality (the versions route exists upstream; the console uses `/auth/me` only), `GET /dispatch/config` is removed (nobody calls it), `POST /sizing/plan` takes only the real `{detection, gpuCatalog, overrides?}` body, and `GET /training/limits` answers the real `{limits:{concurrency:{limit,running}}}` shape (the per-plan tier map is retired — one ceiling for every org — and `POST /sizing/quote` carries the ADR-0036 card-hour shape).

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
    ├── core.ts         /ready /health /auth/* /orgs /api-keys /notifications/inbox* /audit /webhooks
    ├── registry.ts     /models + versions /artifacts /sizing /gpu /deployments /quantization /pool /queue /dispatch /hub-import
    ├── mlops.ts        /datasets /training /eval /billing /observability
    ├── acquisition.ts  /acquisition/referral-bind + /acquisition/referral (ADR-0042 deposit-gated referral, per-org idempotent)
    ├── announcements.ts /announcements (public board) + /admin/announcements (operator CRUD;
    │                    the roster 403 is not modeled — any signed-in user is an operator)
    └── gateway.ts      /v1/chat/completions · /v1/completions · /v1/embeddings · /v1/messages (SSE)
```

Tests: `mock/contract.test.ts` (wire shapes vs the console's own envelope peel + resource digs), `mock/announcements.test.ts` (public board live-window/order + admin CRUD + CTA-path whitelist), `mock/gateway.test.ts` (SSE/cold-start/429), `mock/eval.test.ts` (eval runs), `mock/machines.test.ts` (fake-clock state machines), `mock/phone.test.ts` (OTP flow) — run via `npx vitest run` (include pattern covers `mock/**/*.test.ts`).
