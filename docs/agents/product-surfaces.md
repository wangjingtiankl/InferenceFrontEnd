---
doc-type: guide
status: living
owner: src/pages/
last-verified: 2027-01-01
verified-against: 73141634a70255e2b53ed17ebeedb26d497e53e1
verified-worktree: true
watch-paths:
  - src/pages/**
  - src/lib/resources/**
  - src/lib/evalCharge.ts
  - src/lib/publicRateCard*
  - src/locales/operator.*.json
  - mock/contract-*.test.ts
trigger: changing reserved, serverless, eval, billing, training, public, audit, confirmation, or registration behavior
---

# Product surfaces

Only non-obvious rules live here. Wire shapes live in `src/lib/resources/*`; decisions and history live in ADRs.

## Navigation and project chain

- Six primary entries (`/dashboard`, `/projects`, `/models`, `/datasets`, `/deployments`, `/billing`) lead `src/lib/nav.ts`; training, eval, playground, keys, observability, notifications, audit, members, and contracts stay reachable as sub-navigation/settings with deep links intact (ADR-0642).
- Project detail chains data → training → same-question eval → go-live only along `?projectId=` server filters plus strict published-`projectId` checks. Unattributed rows are never offered in delivery pickers.
- Version history binds per training output version: evals by `candidateVersionId === outputVersionId`, deployments by `versionId === outputVersionId`, fees only from job `quote.priceCents` and matched eval `chargedCny` sums. Deployments whose version no project job produced list separately as direct-base. Latest-of-each stitching is forbidden (ADR-0643).
- "Datasets used" derives from datasets referenced by project training/eval (`datasetId`) with per-kind counts; it is usage evidence, never attribution. No references → guide to pick/create data. Model detail versions split base vs training outputs (`lineageType`), link `sourceJobId` to the job, and offer train-from-base / direct deploy per version.
- Deployment detail consolidates status, term, call example, keys, playground debug, observability, and renew jump in `ServiceAccessPanel`; billing overview leads with `BillingSummary` (real `fetchBalance`/`fetchOrders` only, localized balance/order states, `—` when empty; wallet owns the balance figure) above wallet/topup and contracts entry.
- The training API returns `projectId` when available, although the generated `TrainingJob` type omits it. Carry a supplied project into evaluation and deployment. Switching organizations clears resource selections before the new organization’s draft loads.
- Training quotes use integer `priceCents`. Show reserved windows separately from missing quotes. Evaluation charges use `chargedCny` in yuan across the project, version history, report and bill. Pair answers by question index when a version skips a question.
- Keep public mobile pages free of console entry points. During invitation-only access, show the key creation shortcut in desktop docs only to signed-in users.

## Reserved endpoints

- Buyer declares model/version plus speed, context, and concurrency. Quote is always `200`, discriminated by `sellable`; purchase carries only the opaque `handle` plus duration/name/project. The handle is idempotency and purchase starts deployment.
- Options are a matrix. Empty options are a `200` refusal packet: render `reasons[]`/`alternatives[]` verbatim and send no quote.
- `no_capacity` and legacy capacity-shaped `over_limit` never advise shrinking. `cold_start_over_budget` is not transient; never say “try again later.” Use `reservedRefusalVerdict`.
- Startup evidence is `hot|cold` plus a measured interval or derived P90. No samples means `null`; a quote never carries `estimatedReadyAt`.

## Adapters and serverless

- Adapter detection is inherited from the base. Label it from `lineageType`/`parentVersionId`; base versions carry no inheritance label.
- Serverless estimate is free and machine-free. Create is operator-only: gate on metered eligibility and fail closed while loading (`data ?? false`).

## Eval and billing

- Eval exposes one fee slot, `chargedCny`; never measured cost, rate, or price basis. Failed-but-drawn runs expose `settledLegs` and billing rows with `id:null, partiallyCharged:true` (`src/lib/evalCharge.ts`).
- Billing names no machine and renders settled CNY, not card-seconds. The published band table and subscription routes are retired; a tenant price is its declaration quote.

## Training

- Submit/read bodies name no machine; no GPU catalog client. Job views are explicit allow-lists, never rest-spreads.
- Resume budget is derived `job.resume={count,limit,resumedFrom}`. Render `count/limit`; the server admits. Verdicts are quota, non-recoverable, limit, missing checkpoint; OOM is the runner flag, never error text.
- Detail returns `{job}`; progress is `GET /observability/training/:jobId`. Cost preview is one heuristic price plus confidence/provenance; refusal carries no price.

## Public face

- Landing, calculator, and hero read `src/lib/publicRateCard.generated.ts`. Price changes land in the backend and regenerate; `pnpm check:public-rate-card` guards drift.
- Publish no band, card count/type, provider, rate, window, or measured cost. No measurement means “按需报价”; public price is a floor, console quote is the commitment.
- Self-host side has one reader-supplied monthly cost, empty by default; empty renders “—”, never ¥0.
- Public copy bans machine terms in keys and values. Operator ledger copy lives only in `src/locales/operator.*.json`, imported by the Billing chunk.
- `/calculator` is client-side except session probe and anonymous beacon.

## Audit, confirmation, registration

- Audit is read-only. `action` matches exactly or `family.*`; keyset `total` shrinks after page one; `id` is the descending cursor.
- Confirmation has two tiers: default identity+consequence modal, and typed-token tier 3 for irreversible actions. No tier 1/undo; colour variant never changes friction.
- Backend registration closure is `403 auth.REGISTRATION_CLOSED`. Console flags only state it; `VITE_AUTH_CLOSED` closes sign-up and login.
