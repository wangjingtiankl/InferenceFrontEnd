---
last-verified: 2026-10-21
verified-against: 7dc1545bda45ba6ab743b742f3c7ae9ee5f36aba
agent-audience: context
---

# Mock API — backend-less development

Full in-process backend mock mounted by a Vite plugin (`mock/index.ts`). With it enabled, **every page, button and flow of the console works with zero real backend**: login/register, org switcher, model import from the hub + adapter uploads (presigned PUT), deployments with a live state machine, datasets/training with progress, billing, observability, and `/v1/*` SSE inference including cold-start and rate-limit behavior. It answers the whole `/api` namespace (matching the backend's `basePath`) plus the root probes `/health` `/ready` — the route registry itself stays unprefixed, the middleware strips `/api` before matching.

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
| Login (UI path) | 手机号 `13900139000` + SMS OTP — the mock has no SMS channel, so `send-code` answers `devCode` and `PhoneAuthForm` displays it. This is the **same account** as `test@example.com` / `Test1234!` (owner), so every user-scoped seed (notifications inbox, …) is reachable. The email forms are dormant (`ENABLE_EMAIL_LOGIN/REGISTER = false`) but the credentials still work over the API. `13800138000` stays deliberately UNREGISTERED — `mock/phone.test.ts` uses it for the 404 `USER_NOT_FOUND` path. |
| Org | `acme` (`org_acme000000000000000000`) |
| API key (plaintext) | `sk-demo-0123456789abcdef0123456789abcdef` |
| Alice (second member) | `alice@example.com` / `Test1234!` (member — gives `/members` a non-owner row; no session until signed in) |
| Deployment `qwen-test` | `ready`, warm — stream immediately |
| Deployment `llama-cold` | `scaled_to_zero` — inference triggers the 503 cold-start flow |
| Deployment `failed-demo` | `failed` terminal state |
| Deployment `dead-link-demo` | `failed` terminal with `failure.code deployment-lifecycle.UPSTREAM_MODEL_UNREACHABLE` (ADR-0045) — exercises the remediation copy on the detail page |
| Models | `qwen-test` (v1 available, v2 validating→available after 6s), `llama-demo` (v1 + fine-tune v2), `qwen3.8-hub` (hub import: v1 pinned, v2 still hub-referenced) |
| Datasets | `sft-demo-chat` (jsonl, 1200 rows), `dpo-preference-pairs` (jsonl, 860 rows) |
| Training jobs | one in-flight (seeds at `provisioning` → `running`, completes ~1min, creates derived version), two `completed` (one of them `full_ft` — a pre-ADR-0045 history row; submit now accepts only `lora|qlora` on ≤14B bases), one `failed` (OOM → resume 409) |
| Eval runs | three `completed` — two paired (contains-scored + judge-scored, fine-tune vs base, full comparison reports) and one ADR-0050 single-version run (no base leg: `passRateStats` + Wilson interval), one `failed` — the failed run's candidate leg was already charged, so it is a **partially charged** run: the fee is visible on the list, the detail (`settledLegs`) and the billing face (`id: null`, `partiallyCharged: true`) (map #40 #62). New runs go `queued → running → completed` in ~11s with a deterministic per-example report; `POST /eval/runs` accepts `mode: 'single'` (omit `baseVersionId`), paired is the default |
| Notifications | one `billing.pool_reminder` notice (`ntf_poolreminder0000000`, unread) carrying `data.actionUrl: /billing?topup=19.00` — the row that makes the inbox's action link demoable |
| Announcements | three board rows: `ann_launchpromo000000000` (pinned `activity`, live, CTA `/billing?topup=19.00` — feeds the landing bar, Dashboard 最新动态 and the console pinned banner), `ann_maintenance00000000` (plain live announcement), `ann_scheduled000000000` (window opens in a week — admin-only until then, proves the live-window filter) |

State is **in-memory** — `pnpm dev` restarts reset everything. Restarting the dev server also re-seeds.

## Demo triggers

- **Cold start**: run inference against `llama-cold` → `503 COLD_START_IN_PROGRESS` + `Retry-After: 5`; the deployment turns ready after ~4s so the Playground's automatic retry succeeds. The Playground lists `scaled_to_zero` rows as selectable（"休眠中 · 调用即唤醒"）— the 503 → hold → single-retry path (§4.3) is live UI, not curl-only. Deployments also cycle `ready → idle → scaling_down → scaled_to_zero` over ~10 minutes, so cold starts recur naturally.
- **Rate limit**: put `/429` (or `/quota`) in the prompt → `429 TOKEN_RATE_LIMITED` (resp. `QUOTA_EXCEEDED`) + `Retry-After: 8`.
- **Referral binding** (ADR-0042 — the unconditional launch grant is retired): an invite link `/?ref=<inviter org id>` stores a pending code, and the console POSTs `/acquisition/referral-bind` once on the org's first authenticated interaction → `bound:true, reason:"bound"`; later calls answer `reason:"existing"`, and `self_referral`/`unknown_inviter` are 200 decisions too. `GET /acquisition/referral` reports the org's state. First-top-up match and the ¥20/¥20 referral pair are backend-issued — the mock never mints grant rows itself (the top-up credits the paid balance only); seed `creditGrants` directly to demo the 赠送额度 line.
- **Wallet top-up**: Billing → top-up → `POST /billing/topup` validates the ¥10..¥50,000 window and answers `201 {checkout:{sessionId,url,customerId}}` with a same-origin `url` (`/billing?topup=success`), so the console's `safeCheckoutTarget` allows the redirect; the mock settles the trade instantly (see deviations) so the balance poll shows the credit on return.
- **Serverless** (ADR-0041): Deploy wizard → `POST /sizing/serverless-estimate` / `POST /deployments/serverless` answer the four-field estimate view; a version that fails to resolve answers `200 {deploymentId:'pending', status:'needs_attention'}` and a model named `*soldout*` forces the sold-out branch (`status:'queuing'`, no row) so the wizard's pending state is demoable. Success creates a real `metered` deployment row the wizard can poll.
- **Reserved / 专属通道** (ADR-0052 ticket #47): the reserved step of the Deploy wizard is fully wired. `POST /deployments/reserved/quote` answers **200 in both cases** — a sellable body (`handle` + `expiresAt` + the ladder-normalized `echo` + the four day/week/month/quarter tiers) or a refusal body (`reasons[].code` ∈ `no_measurement` | `over_limit`, plus the counterfactuals that would sell). The `echo` carries the RUNGS the platform priced: a declared 100 tok/s is sold as the 128 rung. The purchase `POST /deployments/reserved` takes the handle and nothing else — the handle IS the idempotency key, so there is no plan and no `idempotencyKey`; 付款即启动: the purchased row is created already STARTED (`provisioning`), so the console issues no second start request; the same handle with the same duration + name replays to the original deployment without a second debit, a drifted payload answers `409 deployment-lifecycle.RESERVED_QUOTE_CONSUMED`, and an unknown/expired/foreign handle answers `409 deployment-lifecycle.RESERVED_QUOTE_EXPIRED`. `GET /deployments/:id/reserved-price` returns the bought row's tier table (the very prices the quote showed) and `POST /deployments/:id/renew` extends the window on a CAS base; the published band table `GET /deployments/reserved/packages` is **RETIRED** (ADR-0052 §billing face — the band is machine, so the table and the read face that fed it went together; a tenant's price is the quote for its own declaration, and the route is not mounted at all). `GET /deployments/reserved/options` is the MENU (ADR-0052 §#51): the rungs the platform can back for one model version — speed, and the contexts that speed reaches, and the concurrency each of those reaches. It carries no price and no machine fact, and an unmeasured version answers 200 with an empty menu (暂不可售, not an error) — carrying the platform's own REFUSAL PACKET (`reasons` + `alternatives`, ADR-0052 §#60), so the console renders the platform's verdict instead of composing one. The mock's sellability rule is a wire-faithful stand-in, not a sizing engine: the seeded `qwen-test` v1 is measured (sellable), v2 while `validating` is not (`no_measurement` → v1 is offered as an `other_version` counterfactual), and a declaration above the top rung (speed > 4096 tok/s) is `over_limit` with a `lower_speed` counterfactual at 4096. The mock's basis is a fixed ladder-and-price model with no measurement window behind it, so it never refuses a renewal for lack of measurement (`deployment-lifecycle.RESERVED_NO_MEASUREMENT`, ADR-0052 ticket #56 — a renewal re-reads the order's own slice, and the mock has no slice that can lose its evidence); the console's copy for that refusal is exercised against the real backend.
- **Upload**: ModelDetail → 上传适配器 (adapter files) → init-upload hands out a same-origin `uploadUrl` (`/__mock/blob/{sha256}`) with `requiredHeaders: {}` (the real backend signs the PUT `overwrite:deny` and returns the condition headers — the FE echoes whatever arrives); the middleware sink accepts the PUT and `complete` dedups by sha256. An already-stored sha answers `{uploadUrl:null, requiredHeaders:{}, exists:true}` (write-once dedup — the PUT is skipped and `complete` bumps the refcount). Files ≥ `MULTIPART_THRESHOLD` (128 MiB) exercise the `multipart/*` routes instead — `sign-parts` hands out `/__mock/blob-part/{uploadId}/{n}` URLs and the part sink stores etags until `complete`.
- **Notifications inbox**: `/notifications` lists the seeded notice above; its action link renders from `data.actionUrl` and navigates to `/billing?topup=19.00` (pre-filled, clamped to the wallet's ¥10 minimum). The seed demonstrates the **carrier**, not live behaviour — the backend's refill reminder is switched off (`POOL_REMINDER_ENABLED = false`, 2026-09-26), so nothing generates a new notice. `inApp.url` is never the carrier: the hub drops it (backend `docs/api-contract.md` §8.3).

## Fidelity contract

Envelopes and semantics mirror the real backend (`F:/InferenceAndTrain`), verified against module sources:

- Success envelope `{success:true, data:T}`; errors `{success:false, error:{code,message,details?}}` with proper HTTP status (`@saaskit/shared ok/err`).
- Gateway `/v1/*`: Appendix-C error shape `{error:{type,message,code,…}}` — fields without a value are omitted and the gateway-issued request id rides as `error.request_id` + the `x-request-id` header — plus `Retry-After` where it applies; OpenAI-compatible SSE frames ending `data: [DONE]`; Bearer `sk-*` auth only (cookie ignored), and a missing/invalid key answers **401 in the SaasKit envelope** (`{success:false,error:{code:'api-keys.KEY_MISSING'|'api-keys.KEY_INVALID'}}`) exactly like the real `requireApiKey` throw — not Appendix-C.
- `/v1/messages` non-stream is Anthropic-shaped; its **stream leg forwards OpenAI `chat.chunk` frames** like the real backend (`translateResponse` only runs non-stream) — no `message_start`/`content_block_delta` events exist on the wire.
- State machines: deployment 9-state (§6.1) and training 10-state (§6.2) per `frontend-contract.md`, with compressed dwell times (`mock/db.ts:TIMINGS`); every deployment row — paygo creates included — carries the ADR-0041 billing surface `billingMode`/`keepWarm`/`reservedUntil` (backend `deploymentSchema` requires them); versions validate `validating→available` in 6s with detection filled.
- The tenant-facing deployment entity is a purchase PROMISE, not a set of machine facts (ADR-0052 / #47): it publishes `declaredSpec` (the promised speed / context / concurrency) + `reservedDuration` (the bought window) and NO machine field — `gpuType` / `gpuCount` / `tensorParallelSize` / `pipelineParallelSize` / `runtimeConfig` / `idleTimeoutSeconds` stay inside the row as fulfillment evidence and are never published. A row bought before the promise contract publishes `declaredSpec: null` + `reservedDuration: null` (the console renders a 历史包 badge rather than an invented promise). The reserved routes are wire-faithful: the quote is a 200 VERDICT body in both cases, the handle is the purchase's idempotency key, the purchase brings the deployment up itself (付款即启动 — the answer is an already-started row, never a `creating` row awaiting a client start), `reserved-price` re-reads the quote's own tiers (preview ≡ bill inside the mock), and the renewal is a CAS on `expectedReservedUntil`.
- Org isolation: cross-org reads return 404 with the domain code, same as missing.
- Auth: every non-public route requires a live session cookie — an anonymous call answers `401 auth.UNAUTHENTICATED` (the real backend's `requireUser`), enforced once at the middleware gate, not per handler. Carve-outs (registry paths, after the `/api` strip): `/ready` `/health`, `/auth/*`, `GET /announcements` (the landing page reads it pre-auth), and `/v1/*` (Bearer `sk-*` only — the cookie is never consulted). The `/__mock/blob*` sinks stay cookie-less: they are the presigned-PUT legs.
- Version create (`POST /models/:m/versions`) implements the ADR-0045 tenant surface: `{blobs:[{sha256,size,originalPath}], lineageType:'fine_tune', parentVersionId}` — the manifest is assembled server-side at `models/{org}/{model}/{n}/manifest.json`, an unknown blob answers `404 artifact-storage.BLOB_NOT_FOUND` (the upload's PUT/complete leg never ran), and the parent is validated like the real backend (missing / cross-model / not `available` / undetected → `422 model-registry.INVALID_BASE_VERSION`); the adapter inherits the parent's `detectionResult` and lands `available`. The `{manifestUri}` weight-upload path is operator-only upstream and not modeled here.
- Wallet ledger credits carry a reconciliation `kind` — `topup` (paid wallet funding), `order-payment` (contract receipt), `grant` (promotional) — so the console can render 赠送/回款 instead of reading every credit as 充值 (additive field; rows without it fall back to the plain credit label).
- Contract orders: no `plan`/`reservationId` — the backend's order schema carries neither. Inference billing lines accept `kind: request|occupancy_cycle|media_job`, and the line names **no card**: the row keeps `gpuType`/`gpuCount` as the metering basis, the tenant wire drops both (ADR-0052 §billing face).
- Counts: list endpoints (`/models` `/datasets` `/training/jobs` `/eval/runs` `/deployments`) emit `total` — the full org-scoped count honoring the same filters, not capped by `limit` — and `/notifications/inbox*` emits `unreadTotal` (two seeded notices are unread — the `billing.pool_reminder` row plus one more — so the bell badge shows 2).
- The tenant-facing eval entity is a promise and a fee, not a machine (map #40, #58/#61/#62): a run publishes no card, no card-seconds and no price basis; a leg summary is `{leg, versionId, avgScore, passRate, passedCount, totalCount, chargedCny}`; `run.quote` is the white-labelled `{priceCents, chargedOn, tier, samples, expectedWallSeconds}`; the ONE fee slot is `chargedCny` (what was actually charged). `GET /eval/runs/:id` adds `settledLegs` (`[{leg, chargedCny}]`, `null` when the run was not leg-level) and `GET /billing/eval/charges` emits `{id, orgId, runId, chargedCny, partiallyCharged, createdAt}` — a failed run that had already drawn has `id: null` + `partiallyCharged: true`.

### Deliberate deviations (each fixes a real console breakage or dev blocker)

1. **Upload `uploadUrl`** — same-origin `/__mock/blob/{sha256}` instead of the unreachable fake-AWS presigned URL the dev S3 mock emits.
2. **OTP `devCode`** — `send-code` 200 carries `devCode` (and the mock always succeeds where the backend answers `501 auth.SMS_NOT_CONFIGURED` without an SMS provider), so `PhoneAuthForm` can show the fill-in hint; the 429 `Retry-After` is NOT a deviation — the backend's limiter sets it too.
3. **`GET /observability/capabilities` slots** — the mock reports static fully-configured slots (`mock:false`, `payment:['alipay']`) instead of the backend's resolved provider config.
4. **Top-up settles instantly** — the real path is top-up → external Alipay cashier → async reconcile credit; the mock records a confirmed trade and credits the pooled balance inside the POST so the funding loop is demoable offline. The trade row is a first-class `billing_reconcile_trades` mirror, so invoice-requests work against it.

### Not simulated (no console consumer, or demo-hostile)

`/v1/images|audio|video/generations` + the video-job poll route (media phase-2 — the console doesn't call them yet), the requests/minute limiter, `413 PAYLOAD_TOO_LARGE`, `402 RESERVATION_EXPIRED`, scope 403s, and organic `failed` transitions (mock deployments only fail via the seeded `failed-demo` and `dead-link-demo` rows). Operator-gated `/admin/*` 403s are not modeled — any signed-in user is an operator. Former mock-only `/audit` and `/webhooks` stubs are removed: neither route exists upstream (webhook CRUD lives at `/observability/sla-webhook`). `GET /billing/eval/usage` is not modeled either: the backend publishes it as `{usage:{chargedCny, runCount, exampleCount}}` (#58/#61 — the card-seconds behind it stay internal), but the console has no consumer for it yet, so the mock answers `core.NOT_FOUND` instead of a second, divergent shape.

Former deviations, now closed: `GET /models/:m/versions` and `/auth/session` match backend reality (the versions route exists upstream; the console uses `/auth/me` only), `GET /dispatch/config` is removed (nobody calls it), the metered sizing routes are gone entirely (the console's deploy path is reserved-only — it never sizes a machine and never asks for a monthly card-hour quote), `GET /training/limits` answers the real `{limits:{concurrency:{limit,running}}}` shape (the per-plan tier map is retired — one ceiling for every org). 2026-10-01 audit round: `POST /billing/topup` + the serverless pair implemented (they were ADR-0041 gaps the console calls), api-key list/create/revoke trimmed to the exact backend wire (`keyPrefix` only — the old dual `prefix` field was masking a real-backend display gap), gateway 401 moved to the SaasKit envelope, `/v1/messages` streaming aligned to OpenAI chunk forwarding, and contract orders dropped their phantom `plan`/`reservationId`. 2026-10-02 dogfood round: middleware-level session enforcement (previously anonymous curls read org data), version-create accepts the console's `blobs` body with server-side manifest assembly, balance-ledger credits gained the reconciliation `kind`, and the demo user gained a phone-OTP identity so the phone-only UI login reaches the acme seeds.

## Layout

```
mock/
├── index.ts            Vite plugin (configureServer + configurePreviewServer), banner
├── server.ts           middleware: /api gating + prefix strip, SPA passthrough, sessions, blob sink, 404s
├── router.ts           method+pattern router, ok()/fail() envelopes, SSE writer, cookies
├── db.ts               entity types, GPU catalog, TIMINGS, in-memory Db
├── machines.ts         deployment/training/eval/version tick functions (pure, testable)
├── seed.ts             deterministic demo data (DEMO constants)
├── testkit.ts          shared test harness (fake clock, seeded Db, request helpers)
└── handlers/
    ├── util.ts         shared helpers (detectFromName, hashInt, org lookups, requireActiveProject)
    ├── core/           /ready /health /auth/* /orgs /api-keys /notifications/inbox*
    ├── registry/       /models + versions /artifacts /sizing /gpu /deployments /pool /queue /dispatch /hub-import
    │   ├── deployments.ts GPU catalog/capacity + deployment CRUD + timeline (the wire publishes the PROMISE, never the machine)
    │   ├── reserved.ts   ADR-0052 / #47 reserved BUY path: quote → handle → purchase
    │   ├── reservedBasis.ts   the shared basis: the rungs, the one price function, the wallet debit, and the refusal generator (`reservedRefusals` + `reservedAlternatives` — the platform's own verdict, shared by the quote face and the menu face, ADR-0052 §#60)
    │   ├── reservedOptions.ts  GET /deployments/reserved/options — the MENU (ADR-0052 §#51): rungs only, no price, no machine; an EMPTY menu carries the platform's refusal packet (`reasons` + `alternatives`, ADR-0052 §#60)
    │   ├── reservedRenew.ts    the renewal: POST …/renew + GET …/reserved-price
    │   └── sizing.ts     /sizing/serverless-estimate (the metered sizing routes are gone)
    ├── mlops/          /datasets /training /eval /billing (+order-checkout) /contracts /observability
    │   └── projects.ts /projects — client projects: CRUD + usage rollup + deliveries + export (gh #199)
    ├── acquisition.ts  /acquisition/referral-bind + /acquisition/referral (ADR-0042 deposit-gated referral, per-org idempotent)
    ├── announcements.ts /announcements (public board) + /admin/announcements (operator CRUD;
    │                    the roster 403 is not modeled — any signed-in user is an operator)
    └── gateway.ts      /v1/chat/completions · /v1/completions · /v1/embeddings · /v1/messages (SSE)
```

Tests: `mock/contract-registry.test.ts` (wire shapes vs the console's own envelope peel + resource digs — sibling `contract-{acquisition,auth,billing,deploy,reserved}.test.ts` split it; the deploy sibling guards the deployment surface and the reserved sibling guards the reserved one: the MENU (rungs only, no price, no machine, an empty menu for an unmeasured version — carrying the platform's refusal packet: a `no_measurement` reason and an `other_version` counterfactual), sellable/refusal quote bodies, the single-use handle, the drifted replay, `reserved-price`, the machine-free deployment wire, and the RETIRED published band table (the route is not mounted at all, while its neighbours stay mounted)), `mock/contract-projects.test.ts` (gh #199: projects CRUD/attribution gate/usage/deliveries/order-checkout/orderId invoicing), `mock/announcements.test.ts` (public board live-window/order + admin CRUD + CTA-path whitelist), `mock/gateway.test.ts` (SSE/cold-start/429), `mock/eval.test.ts` (eval runs), `mock/machines.test.ts` (fake-clock state machines), `mock/phone.test.ts` (OTP flow) — run via `npx vitest run` (include pattern covers `mock/**/*.test.ts`).
