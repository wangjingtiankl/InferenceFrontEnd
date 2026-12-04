---
doc-type: archive
status: point-in-time — pre-Phase-3 governance original
archived-from: docs/agents/product-surfaces.md
last-verified: 2026-12-04
verified-against: 4826d178902f72e7adf5748340186991140c628a
---


# Product surfaces — rules not obvious from the code

Read the section for the surface you are touching. Decisions and history live in ADRs (backend `docs/adr`; ADR-0052 underlies reserved/billing/eval/training/public). Only today's truth is stated here.

## Reserved endpoints (hide the machine)
- Buyer declares model, version and three numbers (speed, context, peak concurrency) → `POST /deployments/reserved/quote`. Always **200**, discriminated on `sellable`: sellable → opaque `handle` + priced `echo` + four tiers; unsellable → `reasons[]` + `alternatives[]`.
- Purchase body = `handle` (+ duration, name, projectId) only. No `plan`, GPU type/count or `idempotencyKey`; the handle is the idempotency key. Purchase also starts the deployment: issue exactly ONE request.
- CTA deep link `/deployments?new=1` is a one-shot verb, stripped once the wizard opens.
- Quote carries `startupClass` (`hot|cold`) and `startupEstimate` (P90 at ≥20 samples, min–max interval below, `null` with no samples). Never invent a console constant, a pooled percentile or an `estimatedReadyAt` (`resolveReservedStartupWait` in `StepReservedDeclaration.tsx`).
- Refusal codes: `no_measurement` | `over_limit` | `no_capacity` | `cold_start_over_budget`. `detail` reaches the screen verbatim.
  - `no_measurement` copy stays neutral (no pricing basis yet).
  - Capacity refusals: `no_capacity`, or legacy `over_limit` with detail `the platform has no deliverable capacity …` — read both via `reservedRefusalVerdict` (`src/lib/resources/reservedEndpoints.ts`). Never advise shrinking the declaration.
  - `cold_start_over_budget`: own copy and hint; no "try again later", no "shrink", no hardcoded budget figure.
- Empty `GET /deployments/reserved/options` is the platform's refusal packet: render it, compose no counterfactual, send **no quote** (`useReservedPath.ts`).

## Adapter versions
An adapter's `detectionResult` is its base's copy; `VersionsCard.tsx` labels it 「继承自基础版本 #N」 using wire `lineageType`/`parentVersionId` only. Base versions carry no label.

## Serverless
`ServerlessEstimatePanel.tsx` → `POST /sizing/serverless-estimate` (free, four-field view, no card, no per-token price rendered) then `POST /deployments/serverless`. The create is operator-only: gate on `GET /deployments/metered-eligibility`, **fail closed while loading** (`data ?? false`), show `serverless.deployOperatorOnly`. Wire shapes live in `src/lib/resources/sizing.ts`.

## Eval
`EvalRun` has no card, card-seconds or price basis. Leg = `{leg, versionId, avgScore, passRate, passedCount, totalCount, chargedCny}`; `run.quote` = `{priceCents, chargedOn, tier, samples, expectedWallSeconds}`. One fee slot: `chargedCny`. Never show measured cost, rate, or the words 「档位」/「实测」. Failed-but-drawn runs: `settledLegs` + billing row `id: null, partiallyCharged: true` (predicate in `src/lib/evalCharge.ts`).

## Billing
No machine named. `GET /deployments/reserved/packages` is not mounted. Inference lines carry no `gpuType`/`gpuCount`. Band rows are operator-only (ADR-0041).

## Training
- Submit body has no `gpuType`/`gpuCount`; no read publishes a card; no GPU catalog client.
- Job view is an explicit allow-list (`trainingJobView`/`trainingSpecView`) — never rest-spread. Resume budget = derived `job.resume = {count, limit, resumedFrom}`; render `count/limit`, assert no cap.
- Resume refusals (`429 QUOTA_EXCEEDED`, `409 NON_RECOVERABLE_FAILURE`, `409 RESUME_LIMIT_EXCEEDED`, `404 CHECKPOINT_NOT_FOUND`) render via `error-taxonomy.ts`. OOM is the runner's flag; `job.error` text never decides anything.
- Detail read answers `{job}`; progress is `GET /observability/training/:jobId` (see `src/lib/resources/training.ts`; `mock/contract-training.test.ts` pins it).
- Cost preview: `POST /billing/training/estimate {modelSizeB,datasetRows,method,epochs}` → `{estimate:{priceCents,confidence,priceProvenance}}`, `lora|qlora` only; it is a heuristic, not the locked quote.
- A refused preview carries no price: `useCostEstimate.ts` renders from a snapshot of the four numbers and clears the card on rejection. `INVALID_ARGUMENT` names the field via `explainFieldIssues`; the console states no bound of its own.

## Public face (landing, `/calculator`, hero)
- All read the generated `src/lib/publicRateCard.generated.ts` (from backend `scripts/public-rate-card.ts`). Price change = backend change + regenerate; `pnpm check:public-rate-card` guards drift.
- Publish no band, card count/type, provider, rate or window; price classes are opaque (`c1`…`cN`). No measurement ⇒ no number (「按需报价」). Price is a floor (起); the console quote is the commitment. `publishedAt` is generated, never computed here.
- Self-host side: one input `selfHost.machineMonthlyCny`, empty ⇒ show 「—」 not ¥0. No card class/count/rent.
- `src/pages/landing-pitch-copy.test.ts` bans terms in public namespaces (values **and** keys). The operator ledger copy lives in `src/locales/operator.{zh,en}.json`, imported only by the Billing chunk; `locale.test.ts` and `operator-isolation.test.ts` enforce it.
- `/calculator` is pure front-end (session probe + anonymous funnel beacon only).

## Audit (read-only)
`GET /audit/entries` (`src/lib/resources/audit.ts`, `src/pages/Audit.tsx`) — never write entries; the mock route is read-only. Wire facts: `action` matches exactly or as `family.*`; `total` shrinks page by page (only page one is a true total); `id` is the keyset cursor (desc = `id < cursor`); newest first. Render `details` via `JsonViewer`.

## Confirmation tiers
`src/components/ui/confirm-dialog.tsx` has exactly two tiers: tier 2 (default modal: identity + consequence) and tier 3 (modal + typed token, `requirePhrase`/`CONFIRM_TOKEN`, gating both button and Enter, reset on open; empty token fails closed). Tier 3 only for the irreversible (revoke or rotate an API key, cancel training job). No tier 1 — there is no undo. `variant` drives colours, not friction.

## Registration gate
Backend `AUTH_REGISTRATION_OPEN=false` ⇒ `403 auth.REGISTRATION_CLOSED`. Console never opens it: `VITE_REGISTRATION_CLOSED=true` shows `AuthClosedNotice` on `/register` and withdraws sign-up entries; `VITE_AUTH_CLOSED` closes sign-up and login. See `docs/deploy.md` §env.
