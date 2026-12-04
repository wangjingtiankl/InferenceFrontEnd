---
doc-type: archive
status: point-in-time
archived-from: docs/adr/0119-resource-lifecycle-state-registry.md
source-status: accepted
source-date: 2026-11-28
source-body-sha256: d462ff13606f80c9a96ab04fa0d68788ac2a044bea0d953cf1be8bc46b6b958d
---

# Frontend ADR-0119: Resource lifecycle state registry

## Context

Deployment, training, evaluation, contract, and playground surfaces need identical lifecycle vocabulary and gating.

## Decision

Keep wire unions and all role sets in one pure type-only module, cover the full deployment enum, distinguish UI flow order from mock progression, and separate gateway-streamable states from playground-entry and cold-start-estimate states.

## Consequences

Pages cannot drift into local state lists, training cancellation and polling stop at the correct boundaries, sleeping deployments remain callable, and stale cold-start estimates do not render after readiness.

## Source comments

Line numbers and verbatim comments refer to the pre-cleanup tree at

`005d5f7ae46e25cffee9bc90bdc0f65b28ff82e5`.

### `src/lib/states.ts:1`, `src/lib/states.ts:2`, `src/lib/states.ts:3`, `src/lib/states.ts:4`, `src/lib/states.ts:5`, `src/lib/states.ts:7`, `src/lib/states.ts:8`, `src/lib/states.ts:9`, `src/lib/states.ts:10`, `src/lib/states.ts:18`, `src/lib/states.ts:51`, `src/lib/states.ts:82`, `src/lib/states.ts:114`, `src/lib/states.ts:130`, `src/lib/states.ts:157`, `src/lib/states.ts:170`, `src/lib/states.ts:184`, `src/lib/states.ts:201`, `src/lib/states.ts:217`

```text
// Resource state machines — the single source of truth for lifecycle knowledge
// of Deployment / TrainingJob / ModelVersion / Model / EvalRun: wire state
// unions, pollable/active/terminal role sets, and UI flow order. Pages,
// src/types/api.ts and mock/db.ts all import from here — never re-declare a
// state list locally (pages used to carry verbatim duplicates of these sets).
// Pure leaf module: type-only imports only, no runtime dependencies, no
// DOM/env access. Safe for mock production files to `import type` from (the
// vite.config esbuild bundle erases type imports, so mock keeps zero runtime
// coupling to src/).
/** Deployment state union — openapi.yaml components.schemas.Deployment.state.
 *  The generated enum is the truth (ADR-0049 added `training_hold`, so the old
 *  "9-state" label no longer counts). */
/** EVERY deployment state on the wire — the full `Deployment.state` union (the
 *  two flows + the aux states + `training_hold`, which sits outside them and
 *  has no cell in the state diagram). The per-state count probes walk THIS
 *  list: a state missing here would never be counted, so the list must cover
 *  the ENUM, not the diagram's boxes. */
/** The rungs that have not delivered the endpoint yet (ADR-0065): deleting a
 *  reserved endpoint in one of these reverses its bought window, while anything
 *  past `ready` has served and a served window is not refunded. The release
 *  copy (gh #79) reads THIS set instead of re-declaring the flow. */
/**
 * UI stepper order on the job detail page. NOT the mock's internal advance
 * flow: mock/machines.ts advances a shorter 4-state prefix
 * (queued→provisioning→initializing→running) before checkpointing/finalizing —
 * the two sequences describe different things and are deliberately not unified.
 */
/** Cancel-able window — TRAINING_ACTIVE_STATES minus the no-return tail
 *  (finalizing is already committing output; cancelling is the request itself).
 *  Shared by the job list rows and the job detail actions. */
/** States that keep the client polling at EVAL_POLL_MS (queued | running); the
 *  complement (completed | failed) stops polling — `isEvalActive(s)` is false
 *  exactly for those terminal states. */
/** States that accept tenant lifecycle actions: cancel (draft|confirmed). Confirm/receipt are operator-only /admin routes. */
/**
 * Deployment states from which /v1/* inference may stream. The set is typed
 * against the deployment enum, so a *version* lifecycle value (`available`)
 * can never be smuggled in again.
 *
 * `scaled_to_zero` IS selectable: the gateway answers the first call with
 * 503 COLD_START_IN_PROGRESS + Retry-After and flips the row to
 * cold_starting→ready, and request-policy (§4.3) holds and retries exactly
 * once — "调用即唤醒" only works if the UI offers the row.
 */
/**
 * The deployments the Playground link is offered on: the endpoint exists and
 * can take a call — a sleeping row (`scaled_to_zero`) wakes on the first call.
 *
 * NOT the same set as `STREAMABLE_STATES`: that one also carries the transient
 * `cold_starting` and gates the GATEWAY. This one gates a UI affordance — the
 * button that opens the playground for this deployment. It used to be a
 * page-local literal in DeploymentDetail.tsx, which broke the "never re-declare
 * a state set" rule.
 */
/**
 * The states in which the deployment READ publishes a `coldStartEstimate`
 * (gh #278): the bring-up flow plus the request-driven wake. In every other
 * state the field is null, so the console only ever renders the wait here —
 * gating on the set (not the field alone) keeps a stale estimate from showing
 * on a row that already reached `ready`.
 */
```
