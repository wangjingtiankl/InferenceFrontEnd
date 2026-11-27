// Resource state machines — the single source of truth for lifecycle knowledge
// of Deployment / TrainingJob / ModelVersion / Model / EvalRun: wire state
// unions, pollable/active/terminal role sets, and UI flow order. Pages,
// src/types/api.ts and mock/db.ts all import from here — never re-declare a
// state list locally (pages used to carry verbatim duplicates of these sets).
//
// Pure leaf module: type-only imports only, no runtime dependencies, no
// DOM/env access. Safe for mock production files to `import type` from (the
// vite.config esbuild bundle erases type imports, so mock keeps zero runtime
// coupling to src/).

import type { components } from '../types/openapi'

// ---------------------------------------------------------------------------
// Wire state enums
// ---------------------------------------------------------------------------

/** Deployment state union — openapi.yaml components.schemas.Deployment.state.
 *  The generated enum is the truth (ADR-0049 added `training_hold`, so the old
 *  "9-state" label no longer counts). */
export type DeploymentState = NonNullable<components['schemas']['Deployment']['state']>

/** TrainingJob 10-state — openapi.yaml components.schemas.TrainingJob.state. */
export type TrainingState = NonNullable<components['schemas']['TrainingJob']['state']>

/** Model lifecycle — openapi.yaml components.schemas.Model.lifecycleState. */
export type ModelState = NonNullable<components['schemas']['Model']['lifecycleState']>

/** ModelVersion lifecycle — openapi.yaml components.schemas.ModelVersion.lifecycleState. */
export type ModelVersionState = NonNullable<components['schemas']['ModelVersion']['lifecycleState']>

/** EvalRun 4-state — openapi.yaml components.schemas.EvalRun.state. */
export type EvalRunState = NonNullable<components['schemas']['EvalRun']['state']>

/** ContractOrder 4-state — openapi.yaml components.schemas.ContractOrder.state. */
export type ContractOrderState = NonNullable<components['schemas']['ContractOrder']['state']>

// ---------------------------------------------------------------------------
// Deployment roles (§6.1)
// ---------------------------------------------------------------------------

/** Bring-up main flow: creating → provisioning → loading → ready. */
export const DEPLOYMENT_MAIN_FLOW = ['creating', 'provisioning', 'loading', 'ready'] as const satisfies readonly DeploymentState[]

/** Idle autoscale branch: ready → idle → scaling_down → scaled_to_zero. */
export const DEPLOYMENT_IDLE_BRANCH = ['idle', 'scaling_down', 'scaled_to_zero'] as const satisfies readonly DeploymentState[]

/** Auxiliary states outside the two flows (cold-start retry + failure). */
export const DEPLOYMENT_AUX_STATES = ['cold_starting', 'failed'] as const satisfies readonly DeploymentState[]

/** EVERY deployment state on the wire — the full `Deployment.state` union (the
 *  two flows + the aux states + `training_hold`, which sits outside them and
 *  has no cell in the state diagram). The per-state count probes walk THIS
 *  list: a state missing here would never be counted, so the list must cover
 *  the ENUM, not the diagram's boxes. */
export const DEPLOYMENT_STATES = [
  'creating',
  'provisioning',
  'loading',
  'ready',
  'idle',
  'scaling_down',
  'scaled_to_zero',
  'cold_starting',
  'training_hold',
  'failed',
] as const satisfies readonly DeploymentState[]

/** States that keep the client polling at DEPLOYMENT_POLL_MS. */
export const DEPLOYMENT_POLLABLE_STATES: ReadonlySet<DeploymentState> = new Set<DeploymentState>([
  'creating',
  'provisioning',
  'loading',
  'cold_starting',
  'scaling_down',
])

export function isDeploymentPollable(state: DeploymentState): boolean {
  return DEPLOYMENT_POLLABLE_STATES.has(state)
}

/** The rungs that have not delivered the endpoint yet (ADR-0065): deleting a
 *  reserved endpoint in one of these reverses its bought window, while anything
 *  past `ready` has served and a served window is not refunded. The release
 *  copy (gh #79) reads THIS set instead of re-declaring the flow. */
export const DEPLOYMENT_PRE_DELIVERY_STATES: ReadonlySet<DeploymentState> = new Set<DeploymentState>([
  'creating',
  'provisioning',
  'loading',
])

export function isDeploymentPreDelivery(state: DeploymentState): boolean {
  return DEPLOYMENT_PRE_DELIVERY_STATES.has(state)
}

// ---------------------------------------------------------------------------
// Training roles (§6.2)
// ---------------------------------------------------------------------------

/** States that keep the client polling at TRAINING_POLL_MS. */
export const TRAINING_ACTIVE_STATES = [
  'queued',
  'provisioning',
  'initializing',
  'running',
  'checkpointing',
  'finalizing',
  'cancelling',
] as const satisfies readonly TrainingState[]

/** Terminal states — polling stops (completed | failed | cancelled). */
export const TRAINING_TERMINAL_STATES = ['completed', 'failed', 'cancelled'] as const satisfies readonly TrainingState[]

/**
 * UI stepper order on the job detail page. NOT the mock's internal advance
 * flow: mock/machines.ts advances a shorter 4-state prefix
 * (queued→provisioning→initializing→running) before checkpointing/finalizing —
 * the two sequences describe different things and are deliberately not unified.
 */
export const TRAINING_STEPPER_FLOW = [
  'queued',
  'provisioning',
  'initializing',
  'running',
  'checkpointing',
  'finalizing',
  'completed',
] as const satisfies readonly TrainingState[]

/** Cancel-able window — TRAINING_ACTIVE_STATES minus the no-return tail
 *  (finalizing is already committing output; cancelling is the request itself).
 *  Shared by the job list rows and the job detail actions. */
export const TRAINING_CANCELLABLE_STATES: ReadonlySet<TrainingState> = new Set<TrainingState>([
  'queued',
  'provisioning',
  'initializing',
  'running',
  'checkpointing',
])

const TRAINING_ACTIVE: ReadonlySet<TrainingState> = new Set<TrainingState>(TRAINING_ACTIVE_STATES)

const TRAINING_TERMINAL: ReadonlySet<TrainingState> = new Set<TrainingState>(TRAINING_TERMINAL_STATES)

export function isTrainingActive(state: TrainingState): boolean {
  return TRAINING_ACTIVE.has(state)
}

export function isTrainingTerminal(state: TrainingState): boolean {
  return TRAINING_TERMINAL.has(state)
}

// ---------------------------------------------------------------------------
// Eval run roles (§6.3)
// ---------------------------------------------------------------------------

/** States that keep the client polling at EVAL_POLL_MS (queued | running); the
 *  complement (completed | failed) stops polling — `isEvalActive(s)` is false
 *  exactly for those terminal states. */
export const EVAL_ACTIVE_STATES: ReadonlySet<EvalRunState> = new Set<EvalRunState>(['queued', 'running'])

export function isEvalActive(state: EvalRunState): boolean {
  return EVAL_ACTIVE_STATES.has(state)
}

// ---------------------------------------------------------------------------
// Contract order roles (ADR-0030 §1)
// ---------------------------------------------------------------------------

/** States that accept tenant lifecycle actions: cancel (draft|confirmed). Confirm/receipt are operator-only /admin routes. */
export const ORDER_ACTIONABLE_STATES: ReadonlySet<ContractOrderState> = new Set<ContractOrderState>(['draft', 'confirmed'])

/** Terminal states — settled | cancelled (no further transitions). */
export const ORDER_TERMINAL_STATES: ReadonlySet<ContractOrderState> = new Set<ContractOrderState>(['settled', 'cancelled'])

export function isOrderTerminal(state: ContractOrderState): boolean {
  return ORDER_TERMINAL_STATES.has(state)
}

// ---------------------------------------------------------------------------
// Playground streaming gate
// ---------------------------------------------------------------------------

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
export const STREAMABLE_STATES: ReadonlySet<DeploymentState> = new Set<DeploymentState>([
  'ready',
  'idle',
  'scaled_to_zero',
  'cold_starting',
])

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
export const PLAYGROUND_ENTRY_STATES: ReadonlySet<DeploymentState> = new Set<DeploymentState>([
  'ready',
  'idle',
  'scaled_to_zero',
])

/**
 * The states in which the deployment READ publishes a `coldStartEstimate`
 * (gh #278): the bring-up flow plus the request-driven wake. In every other
 * state the field is null, so the console only ever renders the wait here —
 * gating on the set (not the field alone) keeps a stale estimate from showing
 * on a row that already reached `ready`.
 */
export const COLD_START_ESTIMATE_STATES: ReadonlySet<DeploymentState> = new Set<DeploymentState>([
  'creating',
  'provisioning',
  'loading',
  'cold_starting',
])
