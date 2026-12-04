---
doc-type: runbook
status: living
owner: mock/
last-verified: 2026-12-04
verified-against: 4826d178902f72e7adf5748340186991140c628a
verified-worktree: true
watch-paths:
  - mock/**/*.ts
  - vite.config.ts
  - .env.example
  - src/lib/api.ts
  - src/lib/resources/**
  - src/types/wire-contract.ts
trigger: changing mock routes, seed data, envelopes, auth, org guards, or deliberate backend deviations
---

# Mock API

`mock/` is an in-process Vite backend for full console development without the SaasKit service. It covers auth, orgs, models/versions, uploads, reserved/serverless deployments, datasets/training/eval, billing, notifications, announcements, audit, and `/v1/*` SSE. App code never imports it; the Vite plugin mounts it only when `VITE_MOCK=true`.

## Enable

```bash
VITE_MOCK=true pnpm dev
# or set VITE_MOCK="true" in .env for dev and preview
VITE_MOCK=false pnpm dev   # proxy to the real backend on :3000
```

The dev banner prints demo access. State is in memory: restarting resets and re-seeds everything.

## Demo access

| Item | Value |
|---|---|
| UI login | Phone `13900139000`; `send-code` returns `devCode` and the form displays it |
| Org | `acme` — `11111111-1111-4111-8111-111111111111` |
| API key | The `sk_demo…` value printed in the dev banner |
| Second member | `alice@example.com`, password `Test1234!` |
| Operator | The demo owner account is on `mock/operators.ts`; Alice is not |
| Ready deployment | `qwen-test` streams immediately |
| Cold deployment | `llama-cold` returns `503` then becomes ready after ~4s |
| Failure examples | `failed-demo`, `dead-link-demo` |
| Cold-start evidence | `warming-demo` shows derived P90/ETA; `warming-sparse` shows measured min/max without ETA |

The mock still serves email login/register for `mock/testkit.ts` and Postman, although the console has no email form. `13800138000` is deliberately unregistered for the OTP 404 path.

## Demo triggers

- **Cold start:** infer against `llama-cold`; expect `503 COLD_START_IN_PROGRESS` + `Retry-After:5`, then one automatic retry. Deployments also cycle through idle/scaled-to-zero over time.
- **Rate limit:** put `/429` or `/quota` in the prompt for `429 TOKEN_RATE_LIMITED` or `QUOTA_EXCEEDED` + `Retry-After:8`.
- **Reserved purchase:** the wizard exercises menu → live quote → handle purchase → started deployment. The mock covers sellable, no-measurement, over-limit, capacity-shaped refusal, startup evidence, replay, renewal, and retired-band-table absence.
- **Serverless:** estimate is free; create is operator-only. `*soldout*` forces the queuing/pending branch.
- **Upload:** adapter upload uses same-origin `/__mock/blob/{sha256}`; sha256 dedup skips the PUT. Files ≥128 MiB use multipart routes.
- **Training/eval:** seeded jobs progress and create derived versions; eval covers paired/single reports and a partially charged failed run.
- **Wallet:** top-up settles instantly so billing/invoice flows work offline. Referral binding is per-org and idempotent; grants are backend-issued, not minted by top-up.
- **Notifications/announcements:** seeded rows demonstrate `data.actionUrl`, unread counts, live-window filtering, pinned banners, dismissal by id, and operator CRUD.

## Fidelity invariants

- Success is `{success:true,data}`; errors are `{success:false,error:{code,message,details?}}` with real statuses. Gateway errors use the OpenAI-compatible shape and request ids; missing/invalid API keys intentionally use the SaasKit envelope.
- `/v1/*` is Bearer-only and ignores cookies. `/v1/messages` non-stream is Anthropic-shaped; its stream leg forwards OpenAI `chat.chunk` frames like the backend.
- Auth carve-outs after `/api` stripping: `/health`, `/ready`, `/auth/*`, public `GET /announcements`, `/v1/*`, and presigned blob sinks. Every other route requires a session.
- Org order is session → uuid shape → membership. Unknown orgs fail closed with `403 org.NOT_A_MEMBER`; cross-org rows are `404`. Every mock org id is a uuid.
- Tenant deployment/training/eval/billing wires publish no machine facts. Reserved quote is a `200` verdict, the handle is idempotency, and purchase starts the row. Training/eval expose derived resume/fee fields, not internal fulfilment evidence.
- Member mutations enforce owner/admin and role dominance; the last owner cannot be demoted or removed.
- Audit is a read-only seeded ledger. List `total` honors filters; keyset `total` shrinks after page one; notifications expose org-wide `unreadTotal`.
- Operator roster is user-level and fail-closed. It gates `/admin/*` and metered eligibility; non-operators receive `403 admin-guard.NOT_OPERATOR` or `meteredCreateAllowed:false`.

## Deliberate deviations

1. Presigned upload URLs are same-origin mock sinks, not unreachable fake-AWS URLs.
2. OTP `send-code` returns `devCode` and always succeeds; production without SMS configuration returns `501`.
3. Top-up confirms and credits inside the request. The real path leaves for Alipay and reconciles asynchronously; `503 billing.TOPUP_UNAVAILABLE` is not simulated.

## Not simulated

Media generation endpoints, requests/minute limiting, `413 PAYLOAD_TOO_LARGE`, `402 RESERVATION_EXPIRED`, scope-403 paths, and organic deployment failures beyond seeded failure rows. The mock does not duplicate the platform's capacity/pricing engine; it pins wire shape and console-visible semantics only.

## Layout and tests

```text
mock/
  index.ts       Vite plugin and banner
  server.ts      session gate, /api strip, blob sinks, SPA fallback
  router.ts      routing, envelopes, cookies, SSE
  db.ts          in-memory entities, timings, ids
  machines.ts    deployment/training/eval/version ticks
  seed.ts        deterministic demo data
  operators.ts   platform operator roster
  testkit.ts     shared fake-clock/request harness
  handlers/      core, registry, mlops, acquisition, announcements, gateway
```

Run `npx vitest run mock/` for contract, gateway, state-machine, auth/org, audit, announcement, eval, and phone suites. `mock/testkit.ts` is the only supported harness; do not copy setup into individual tests.
