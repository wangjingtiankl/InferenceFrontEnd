---
doc-type: archived-record
status: archived — pre-cutover wire record for the retired subscription surface (ADR-0036, cutover 2026-09-24; console removal 2026-09-26). Lifted verbatim out of `frontend-contract.md` §15 on 2026-09-30; the live semantics are in §15 there.
paths-scope: backend
last-verified: 2026-09-30
verified-against: 113c1d57ace8c41467cae75593dd165cee56cfcb
---

# Subscription billing — pre-cutover record (retired by ADR-0036)

Lifted from `frontend-contract.md` §15. **Do not treat this as the current contract**: the
subscription routes were retired *in place* (still routed by framework
`@saaskit/module-billing`, no longer callable from the console) — see §15 for that state and
for the live funding path (`POST /billing/topup`).

Framework `@saaskit/module-billing` routes (summarized in `openapi.yaml` under `# ── Billing ──`). Resource module: `src/lib/resources/billing.ts`.

| Call | Body → `data` | Notes |
|---|---|---|
| `GET /billing/subscription?orgId=` | `{ subscription: Subscription \| null }` | `null` until the first checkout lands — a valid state, NOT 404. |
| `POST /billing/checkout?orgId=` `{ priceId, provider, successUrl, cancelUrl }` | `201 → CheckoutSession { sessionId, url, customerId }` | Redirect to `url`. Errors: 400 `billing.INVALID_PROVIDER` (provider key not wired), 400 `billing.INVALID_PRICE` (priceId not in planMap). |
| `POST /billing/cancel?orgId=` | `{ canceled: true }` | **No body** — the subscription is resolved from session user + org. 404 `billing.SUBSCRIPTION_NOT_FOUND` when none exists. |
| `PATCH /billing/subscription?orgId=` `{ plan }` | `{ subscription }` | Plan change by internal plan name. 400 `billing.SAME_PLAN`/`billing.SUBSCRIPTION_CANCELED`, 404 `billing.SUBSCRIPTION_NOT_FOUND`. Not yet consumed by the console. |

## priceId contract — the checkout identifier list as it stood pre-cutover

There was **no priceId discovery API** (`GET /billing/plans` reads the admin-seeded
`billing_prices` table, not the checkout planMap). The console resolved the provider at
runtime via `GET /observability/capabilities` (`payment.providers`), then mapped
`(plan, provider)` → priceId from `PLAN_PRICE` in `src/lib/resources/billing.ts`, which had
to mirror the backend's planMap (`src/composition.ts`, fed by `ALIPAY_PRICE_MAP`/`WECHAT_PRICE_MAP` env):

| plan | mock (dev) | alipay / wechat_pay (prod) |
|---|---|---|
| `payg` | `price_mock` | `price_payg_monthly` |
| `committed` | `price_mock_committed` | `price_committed_monthly` |

**Retired 2026-09-26.** No `PLAN_PRICE` table belongs in `src/lib/resources/billing.ts` and
the console sends no `priceId`. The same keys still live on the mock side as validation data
(`CHECKOUT_PRICE_IDS` in `mock/handlers/mlops.ts:18`), because the route stays routed. Do not
restore the console fetcher.

## Renewal and lapse as they stood pre-cutover

The paragraph that used to stand here described one-shot Alipay `page.pay`, period extension,
grant expiry and a plan picker. Those were retired with the routes on 2026-09-26.

> **Correction (2026-09-30).** The text here previously asserted "nothing is renewed". That
> is wrong as of ADR-0038, which replaces recurring subscription collection with an
> **auto-top-up mandate on the prepaid balance** (contract-derived — see the `overdue`
> computed fields in `openapi.yaml`; no console surface yet). What does not exist is
> subscription renewal and `currentPeriodEnd`; consumption stops at zero balance and resumes
> after a top-up credits.
