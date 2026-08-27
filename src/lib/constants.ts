import type { Deployment, TrainingJob } from '@/types/api'

export const ACTIVE_ORG_KEY = 'activeOrgId'
export const API_KEY_STORAGE = 'inference_api_key' // per-org, stored as JSON { [orgId]: sk-... }

export const DEPLOYMENT_POLL_MS = 3000
export const TRAINING_POLL_MS = 5000
export const DEPLOYMENT_POLL_BUDGET_MS = 120_000
export const COLD_START_HOLD_MS = 5000

// State machine helpers — mirrors frontend-contract.md §6
export const DEPLOYMENT_TERMINAL: DeploymentState[] = ['failed']
export const DEPLOYMENT_POLLING_STATES: DeploymentState[] = ['creating', 'provisioning', 'loading', 'cold_starting', 'scaling_down']
export const DEPLOYMENT_READY_STATES: DeploymentState[] = ['ready', 'idle']
export type DeploymentState = Deployment['state']
export type TrainingState = TrainingJob['state']

export const DEPLOYMENT_INFERENCE_OK: DeploymentState[] = ['ready', 'idle']

export const TRAINING_ACTIVE: TrainingState[] = ['queued', 'provisioning', 'initializing', 'running', 'checkpointing']
export const TRAINING_CANCELLABLE: TrainingState[] = ['queued', 'provisioning', 'initializing', 'running', 'checkpointing']
