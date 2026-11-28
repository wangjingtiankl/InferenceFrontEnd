
import type { components } from '../types/openapi'


export type DeploymentState = NonNullable<components['schemas']['Deployment']['state']>

export type TrainingState = NonNullable<components['schemas']['TrainingJob']['state']>

export type ModelState = NonNullable<components['schemas']['Model']['lifecycleState']>

export type ModelVersionState = NonNullable<components['schemas']['ModelVersion']['lifecycleState']>

export type EvalRunState = NonNullable<components['schemas']['EvalRun']['state']>

export type ContractOrderState = NonNullable<components['schemas']['ContractOrder']['state']>


export const DEPLOYMENT_MAIN_FLOW = ['creating', 'provisioning', 'loading', 'ready'] as const satisfies readonly DeploymentState[]

export const DEPLOYMENT_IDLE_BRANCH = ['idle', 'scaling_down', 'scaled_to_zero'] as const satisfies readonly DeploymentState[]

export const DEPLOYMENT_AUX_STATES = ['cold_starting', 'failed'] as const satisfies readonly DeploymentState[]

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

export const DEPLOYMENT_PRE_DELIVERY_STATES: ReadonlySet<DeploymentState> = new Set<DeploymentState>([
  'creating',
  'provisioning',
  'loading',
])

export function isDeploymentPreDelivery(state: DeploymentState): boolean {
  return DEPLOYMENT_PRE_DELIVERY_STATES.has(state)
}


export const TRAINING_ACTIVE_STATES = [
  'queued',
  'provisioning',
  'initializing',
  'running',
  'checkpointing',
  'finalizing',
  'cancelling',
] as const satisfies readonly TrainingState[]

export const TRAINING_TERMINAL_STATES = ['completed', 'failed', 'cancelled'] as const satisfies readonly TrainingState[]

export const TRAINING_STEPPER_FLOW = [
  'queued',
  'provisioning',
  'initializing',
  'running',
  'checkpointing',
  'finalizing',
  'completed',
] as const satisfies readonly TrainingState[]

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


export const EVAL_ACTIVE_STATES: ReadonlySet<EvalRunState> = new Set<EvalRunState>(['queued', 'running'])

export function isEvalActive(state: EvalRunState): boolean {
  return EVAL_ACTIVE_STATES.has(state)
}


export const ORDER_ACTIONABLE_STATES: ReadonlySet<ContractOrderState> = new Set<ContractOrderState>(['draft', 'confirmed'])

export const ORDER_TERMINAL_STATES: ReadonlySet<ContractOrderState> = new Set<ContractOrderState>(['settled', 'cancelled'])

export function isOrderTerminal(state: ContractOrderState): boolean {
  return ORDER_TERMINAL_STATES.has(state)
}


export const STREAMABLE_STATES: ReadonlySet<DeploymentState> = new Set<DeploymentState>([
  'ready',
  'idle',
  'scaled_to_zero',
  'cold_starting',
])

export const PLAYGROUND_ENTRY_STATES: ReadonlySet<DeploymentState> = new Set<DeploymentState>([
  'ready',
  'idle',
  'scaled_to_zero',
])

export const COLD_START_ESTIMATE_STATES: ReadonlySet<DeploymentState> = new Set<DeploymentState>([
  'creating',
  'provisioning',
  'loading',
  'cold_starting',
])
