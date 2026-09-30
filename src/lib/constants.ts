import { SK } from './storageKeys'

// The registry (src/lib/storageKeys.ts) owns the literal; this re-export keeps
// existing import sites on constants.ts unchanged.
export const ACTIVE_ORG_KEY = SK.activeOrg

export const DEPLOYMENT_POLL_MS = 3000
export const TRAINING_POLL_MS = 5000
// Eval run poll — frontend-contract.md §6.3 says 2-5s; report is null until completed.
export const EVAL_POLL_MS = 3000

// Contracts page — order/balance transitions are operator-driven (/admin
// routes, human cadence); queries poll only while an order is non-terminal.
export const CONTRACTS_POLL_MS = 15000

// Upload pipeline (src/lib/upload.ts): hard gate, single-PUT → multipart cutover,
// proposed part size (server res.partSize wins), part PUT fan-out.
export const MAX_UPLOAD_BYTES = 100 * 1024 ** 3 // 100 GiB
export const MULTIPART_THRESHOLD = 128 * 1024 ** 2 // 128 MiB
export const UPLOAD_PART_SIZE = 64 * 1024 ** 2 // 64 MiB
export const UPLOAD_PART_CONCURRENCY = 4
