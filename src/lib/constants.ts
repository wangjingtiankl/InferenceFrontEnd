import { SK } from './storageKeys'

export const ACTIVE_ORG_KEY = SK.activeOrg

export const DEPLOYMENT_POLL_MS = 3000
export const TRAINING_POLL_MS = 5000
export const EVAL_POLL_MS = 3000

export const CONTRACTS_POLL_MS = 15000

export const AUTH_CLOSED = ['true', '1', 'on', 'yes'].includes(
  String(import.meta.env.VITE_AUTH_CLOSED ?? '').toLowerCase(),
)

export const REGISTRATION_CLOSED = ['true', '1', 'on', 'yes'].includes(
  String(import.meta.env.VITE_REGISTRATION_CLOSED ?? '').toLowerCase(),
)

export const MAX_UPLOAD_BYTES = 100 * 1024 ** 3
export const MULTIPART_THRESHOLD = 128 * 1024 ** 2
export const UPLOAD_PART_SIZE = 64 * 1024 ** 2
export const UPLOAD_PART_CONCURRENCY = 4
