---
doc-type: archive
status: point-in-time
archived-from: docs/adr/0352-reserved-purchase-uses-the-quote-handle-and-starts-deployment-once.md
source-status: accepted
source-date: 2026-11-28
source-body-sha256: ce60e86747e2b6ddb1891de9ba8b373e16e5fb25b2b29e17599db96055674a90
---

# Frontend ADR-0352: Reserved purchase uses the quote handle and starts deployment once

## Context

The platform freezes the arrangement at quote time, debits the prepaid wallet during purchase and starts the endpoint in that same request. The package is all-inclusive and keepWarm during its window.

## Decision

Send only the opaque handle plus duration, name and optional project; use the handle as the idempotency key, issue no second start request, and expose no purchase retry after a possible partial success.

## Consequences

Replay returns the original deployment without a second debit, while a client retry cannot create a duplicate deployment.

## Source comments

Line numbers and verbatim comments refer to the pre-cleanup tree at

`005d5f7ae46e25cffee9bc90bdc0f65b28ff82e5`.

### `src/pages/deployments/StepDeployConfig.tsx:165`

```text
/* no retry on deployErr — the purchase IS the bring-up (one request); a
          retry after a partial success would create a duplicate deployment. */
```

### `src/pages/deployments/useDeployWizard.test.tsx:16`, `src/pages/deployments/useDeployWizard.test.tsx:17`, `src/pages/deployments/useDeployWizard.test.tsx:18`, `src/pages/deployments/useDeployWizard.test.tsx:19`, `src/pages/deployments/useDeployWizard.test.tsx:20`, `src/pages/deployments/useDeployWizard.test.tsx:21`, `src/pages/deployments/useDeployWizard.test.tsx:22`, `src/pages/deployments/useDeployWizard.test.tsx:23`, `src/pages/deployments/useDeployWizard.test.tsx:204`, `src/pages/deployments/useDeployWizard.test.tsx:205`, `src/pages/deployments/useDeployWizard.test.tsx:206`, `src/pages/deployments/useDeployWizard.test.tsx:216`, `src/pages/deployments/useDeployWizard.test.tsx:217`, `src/pages/deployments/useDeployWizard.test.tsx:222`, `src/pages/deployments/useDeployWizard.test.tsx:223`

```text
// 付款即启动 (map #50 / #48): the purchase STARTS the endpoint. The wizard
// issues exactly one request — there is no second PATCH {action:'start'}.
//
// The quote is a discriminated union on `sellable` (ADR-0052): a sellable
// quote carries the handle, the promise (`echo` — the ladder-normalized
// numbers the platform priced) and the four tiers; a refusal carries the
// named reasons and the counterfactuals that would sell. A refusal is never
// purchasable.
// ADR-0052 decision 2: the body carries the OPAQUE HANDLE and no plan.
// A machine fact on this body would put the card back in front of the
// buyer.
// The handle IS the idempotency key — a client key would break the
// server-side replay, so none is sent.
// 付款即启动: the purchase brings the endpoint up — the console never
// sends a second PATCH {action:'start'}.
```

### `src/pages/deployments/useDeployWizard.ts:9`, `src/pages/deployments/useDeployWizard.ts:10`, `src/pages/deployments/useDeployWizard.ts:11`, `src/pages/deployments/useDeployWizard.ts:174`, `src/pages/deployments/useDeployWizard.ts:175`, `src/pages/deployments/useDeployWizard.ts:176`, `src/pages/deployments/useDeployWizard.ts:177`, `src/pages/deployments/useDeployWizard.ts:178`, `src/pages/deployments/useDeployWizard.ts:179`, `src/pages/deployments/useDeployWizard.ts:180`, `src/pages/deployments/useDeployWizard.ts:181`, `src/pages/deployments/useDeployWizard.ts:182`, `src/pages/deployments/useDeployWizard.ts:183`, `src/pages/deployments/useDeployWizard.ts:184`, `src/pages/deployments/useDeployWizard.ts:185`

```text
// 付款即启动 (map #50 / #48): the purchase IS the bring-up. The backend
// starts the deployment inside the reserved purchase, so the console issues
// exactly ONE request — there is no second PATCH {action:'start'}.
// Track B: prepaid dedicated endpoint — the wallet is debited
// up-front inside the call; cold start/upload/storage are inside the
// tier price (idle scale-down does not apply, keepWarm).
// ADR-0052 decision 2: the body carries the HANDLE, never a plan.
// The arrangement was chosen and frozen server-side at quote time;
// the client has no machine fact to send even if it wanted one, and
// no idempotency key either — the handle IS the key, so a replay of
// the same body returns the original deployment without a second
// debit.
//
// 付款即启动: the purchase STARTS the endpoint — the deployment comes
// back already bringing up. There is no second PATCH {action:'start'}.
```
