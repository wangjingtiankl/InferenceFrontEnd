---
doc-type: runbook
status: living
owner: mock/
---

# Mock API

`mock/` is an in-process Vite backend used when `VITE_MOCK=true`. App code never imports it. State lives in memory and resets on server restart.

```bash
VITE_MOCK=true pnpm dev      # embedded mock
VITE_MOCK=false pnpm dev     # proxy to real backend :3000
npx vitest run mock/         # contract, gateway, state-machine, auth/org, audit suites
```

## Demo access & triggers

- **UI login**: phone `13900139000` (form displays `devCode`). `13800138000` is deliberately unregistered for the OTP 404 path.
- **Email auth (test/script only)**: `alice@example.com` / `Test1234!` remains served for `mock/testkit.ts` and `demo/scripts/record.mjs`.
- **Org & operator**: `acme` (`11111111-1111-4111-8111-111111111111`). Demo owner is on `mock/operators.ts`; Alice is not.
- **API key**: `sk_demo…` printed in the dev banner.
- **Deployments**: `qwen-test` (ready), `llama-cold` (`503 COLD_START_IN_PROGRESS` + `Retry-After:5`, ready after ~4s), `failed-demo`, `dead-link-demo`, `warming-demo` (P90/ETA), `warming-sparse` (min/max only).
- **Prompt triggers**: `/429` or `/quota` triggers `429` rate limit / quota errors; `*soldout*` triggers serverless queuing/pending.

## Deliberate deviations from production

1. Presigned upload URLs use same-origin `/__mock/blob/{sha256}` sinks instead of unreachable fake-AWS URLs.
2. OTP `send-code` returns `devCode` and always succeeds (production without SMS config returns `501`).
3. Top-up settles synchronously inside the request rather than redirecting to Alipay (`503 billing.TOPUP_UNAVAILABLE` is not simulated).

## Not simulated

Media generation endpoints, requests/minute limiting, `413 PAYLOAD_TOO_LARGE`, `402 RESERVATION_EXPIRED`, scope-403 paths, and organic deployment failures beyond seeded rows.

Wire and security invariants live in [frontend-contract.md](../frontend-contract.md); do not duplicate them here. Use `mock/testkit.ts` as the only test harness.
