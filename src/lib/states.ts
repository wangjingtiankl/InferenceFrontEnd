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

/** Deployment 9-state — openapi.yaml components.schemas.Deployment.state. */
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

/** ContractBalance 3-state — openapi.yaml components.schemas.ContractBalance.state. */
export type ContractBalanceState = NonNullable<components['schemas']['ContractBalance']['state']>

/** PoolReservation 2-state — openapi.yaml components.schemas.PoolReservation.state.
 *  Expiry is DERIVED from the window (no 'expired' state on the wire). */
export type PoolReservationState = NonNullable<components['schemas']['PoolReservation']['state']>

// ---------------------------------------------------------------------------
// Deployment roles (§6.1)
// ---------------------------------------------------------------------------

/** Bring-up main flow: creating → provisioning → loading → ready. */
export const DEPLOYMENT_MAIN_FLOW = ['creating', 'provisioning', 'loading', 'ready'] as const satisfies readonly DeploymentState[]

/** Idle autoscale branch: ready → idle → scaling_down → scaled_to_zero. */
export const DEPLOYMENT_IDLE_BRANCH = ['idle', 'scaling_down', 'scaled_to_zero'] as const satisfies readonly DeploymentState[]

/** Auxiliary states outside the two flows (cold-start retry + failure). */
export const DEPLOYMENT_AUX_STATES = ['cold_starting', 'failed'] as const satisfies readonly DeploymentState[]

/** States that keep the client polling at DEPLOYMENT_POLL_MS. */
export const DEPLOYMENT_POLLABLE_STATES: ReadonlySet<DeploymentState> = new Set<DeploymentState>([
  'creating',
  'provisioning',
  'loading',
  'cold_starting',
  'scaling_down',
])

/** States where polling stops — the exact complement of DEPLOYMENT_POLLABLE_STATES. */
export const DEPLOYMENT_TERMINAL_STATES: ReadonlySet<DeploymentState> = new Set<DeploymentState>([
  'ready',
  'idle',
  'scaled_to_zero',
  'failed',
])

export function isDeploymentPollable(state: DeploymentState): boolean {
  return DEPLOYMENT_POLLABLE_STATES.has(state)
}

export function isDeploymentTerminal(state: DeploymentState): boolean {
  return DEPLOYMENT_TERMINAL_STATES.has(state)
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

/** States that keep the client polling at EVAL_POLL_MS (queued | running). */
export const EVAL_ACTIVE_STATES: ReadonlySet<EvalRunState> = new Set<EvalRunState>(['queued', 'running'])

/** Terminal states — polling stops (completed | failed). Exact complement of
 *  EVAL_ACTIVE_STATES over the 4-state union, so `isEvalActive(s)` ≡
 *  `!isEvalTerminal(s)` for every wire state. */
export const EVAL_TERMINAL_STATES: ReadonlySet<EvalRunState> = new Set<EvalRunState>(['completed', 'failed'])

/** Eval run UI flow order — queued → running → completed (failed excluded). */
export const EVAL_MAIN_FLOW = ['queued', 'running', 'completed'] as const satisfies readonly EvalRunState[]

export function isEvalActive(state: EvalRunState): boolean {
  return EVAL_ACTIVE_STATES.has(state)
}

export function isEvalTerminal(state: EvalRunState): boolean {
  return EVAL_TERMINAL_STATES.has(state)
}

// ---------------------------------------------------------------------------
// Contract order roles (ADR-0030 §1)
// ---------------------------------------------------------------------------

/** States that accept lifecycle actions: confirm (draft only), cancel (draft|confirmed). */
export const ORDER_ACTIONABLE_STATES: ReadonlySet<ContractOrderState> = new Set<ContractOrderState>(['draft', 'confirmed'])

/** States that accept payment receipts — 'confirmed' only (a settled order is fully paid, a draft not yet executed, a cancelled order dead). */
export const ORDER_PAYABLE_STATES: ReadonlySet<ContractOrderState> = new Set<ContractOrderState>(['confirmed'])

/** Terminal states — settled | cancelled (no further transitions). */
export const ORDER_TERMINAL_STATES: ReadonlySet<ContractOrderState> = new Set<ContractOrderState>(['settled', 'cancelled'])

export function isOrderTerminal(state: ContractOrderState): boolean {
  return ORDER_TERMINAL_STATES.has(state)
}

// ---------------------------------------------------------------------------
// Reservation roles (ADR-0029)
// ---------------------------------------------------------------------------

/** States that accept the cancel action — 'active' only (the only transition). */
export const RESERVATION_CANCELLABLE_STATES: ReadonlySet<PoolReservationState> = new Set<PoolReservationState>(['active'])

// ---------------------------------------------------------------------------
// Playground streaming gate
// ---------------------------------------------------------------------------

/**
 * Deployment states from which /v1/* inference may stream. Historical
 * page-local set copied verbatim — note `available` is a *version* lifecycle
 * value that was always part of this gate, not a deployment state.
 */
export const STREAMABLE_STATES: ReadonlySet<string> = new Set<string>(['ready', 'idle', 'available', 'cold_starting'])
