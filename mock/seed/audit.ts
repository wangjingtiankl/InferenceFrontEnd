// Audit seeds — the framework's audit ledger (GET /audit/entries).
// Split from seed.ts (#37).
//
// The ledger mixes TWO row families, exactly like the real one:
//  · framework events (org.created / member.added / member.roleChanged /
//    subscription.updated) — the module's own event handlers, whose details
//    carry the event's own payload;
//  · mutation rows — one per mutating request. Their action is
//    "<METHOD> <route>" ('POST /deployments'), the resourceType is the route's
//    FIRST segment ('deployments'), the resourceId is the LAST *Id route param
//    (null when the route has none), and the details are the request's own
//    bookkeeping: {path, params, status, ms, traceId, requestId}.
//
// The id is a ULID (Crockford base32) because the ledger SORTS by id and the
// keyset cursor IS the id — so the id has to order with createdAt, the way a
// real ULID does.
import type { SeedCtx } from './ctx'

const CROCKFORD = '0123456789ABCDEFGHJKMNPQRSTVWXYZ'

/** Fixed-width base32 — a ULID is 10 timestamp chars + 16 random chars. The
 *  alphabet is in ASCII order, so string order matches numeric order. */
function base32(n: number, len: number): string {
  let out = ''
  let v = Math.max(0, Math.floor(n))
  for (let i = 0; i < len; i++) {
    out = CROCKFORD[v % 32] + out
    v = Math.floor(v / 32)
  }
  return out
}

/** ULID-shaped id derived from the row's timestamp — time-ordered, sortable. */
function ulid(t: number, seq: number): string {
  return base32(t, 10) + base32(seq * 7919, 16)
}

/** The mutation-audit detail payload — the request's own bookkeeping. */
function mutation(
  path: string,
  params: Record<string, string>,
  status: number,
  ms: number,
  seq: number,
): Record<string, unknown> {
  return {
    path,
    params,
    status,
    ms,
    traceId: `trc_${base32(seq * 104729, 10)}`,
    requestId: `req_${base32(seq * 15485863, 10)}`,
  }
}

const DAY = 864e5

export function seedAudit(ctx: SeedCtx): void {
  const { db, t, t0, iso } = ctx
  const ORG = '11111111-1111-4111-8111-111111111111'
  const OWNER = 'usr_test000000000000000000'
  const MEMBER = 'usr_member000000000000000'
  const MODEL = 'mdl_qwentest000000000000000'
  const VERSION = 'ver_qwenv10000000000000000'
  const DEPLOYMENT = 'dep_qwentest0000000000000'
  const KEY = 'key_demo0000000000000000000'

  // [offsetMs, action, actorId, resourceType, resourceId, details]
  const rows: [number, string, string, string | null, string | null, Record<string, unknown> | null][] = [
    [0, 'org.created', OWNER, 'org', ORG, { name: 'Acme' }],
    [3_600_000, 'member.added', OWNER, 'member', MEMBER, { role: 'member' }],
    [2 * DAY, 'POST /models', OWNER, 'models', null, mutation('/api/models', {}, 201, 418, 1)],
    [
      2 * DAY + 300e3,
      'POST /models/:modelId/versions',
      OWNER,
      'models',
      VERSION,
      mutation('/api/models/' + MODEL + '/versions', { modelId: MODEL, versionId: VERSION }, 201, 1204, 2),
    ],
    [
      3 * DAY,
      'POST /deployments',
      OWNER,
      'deployments',
      null,
      mutation('/api/deployments', {}, 201, 932, 3),
    ],
    [
      3 * DAY + 600e3,
      'POST /training/jobs',
      OWNER,
      'training',
      null,
      mutation('/api/training/jobs', {}, 201, 288, 4),
    ],
    [
      4 * DAY,
      'POST /eval/runs',
      OWNER,
      'eval',
      null,
      mutation('/api/eval/runs', {}, 201, 356, 5),
    ],
    [5 * DAY, 'POST /datasets', OWNER, 'datasets', null, mutation('/api/datasets', {}, 201, 244, 6)],
    [
      6 * DAY,
      'member.roleChanged',
      OWNER,
      'member',
      MEMBER,
      { oldRole: 'member', newRole: 'admin' },
    ],
    [7 * DAY, 'POST /api-keys', OWNER, 'api-keys', null, mutation('/api/api-keys', {}, 201, 96, 7)],
    [
      8 * DAY,
      'DELETE /api-keys/:keyId',
      OWNER,
      'api-keys',
      KEY,
      mutation('/api/api-keys/' + KEY, { keyId: KEY }, 200, 74, 8),
    ],
    [
      9 * DAY,
      'POST /deployments/:deploymentId/renew',
      OWNER,
      'deployments',
      DEPLOYMENT,
      mutation('/api/deployments/' + DEPLOYMENT + '/renew', { deploymentId: DEPLOYMENT }, 200, 512, 9),
    ],
    [
      10 * DAY,
      'subscription.updated',
      OWNER,
      'subscription',
      OWNER,
      { plan: 'standard', status: 'active', previousPlan: 'trial' },
    ],
    [
      11 * DAY,
      'member.removed',
      OWNER,
      'member',
      'usr_vendor000000000000000',
      null,
    ],
    // A rejected call: the request carried the org but no session, so the row
    // lands with actorId 'anonymous' and the 401 it got.
    [
      12 * DAY,
      'POST /api-keys',
      'anonymous',
      'api-keys',
      null,
      mutation('/api/api-keys', {}, 401, 12, 10),
    ],
    // The last hours — so a "today" filter still has rows.
    [
      13 * DAY + 3600e3,
      'POST /training/jobs/:jobId/cancel',
      OWNER,
      'training',
      'job_running00000000000000',
      mutation('/api/training/jobs/job_running00000000000000/cancel', { jobId: 'job_running00000000000000' }, 202, 118, 11),
    ],
  ]

  rows.forEach(([offset, action, actorId, resourceType, resourceId, details], i) => {
    const at = Math.min(t0 + offset, t - 60e3)
    db.auditEntries.push({
      id: ulid(at, i + 1),
      orgId: ORG,
      actorId,
      action,
      resourceType,
      resourceId,
      details,
      createdAt: iso(at),
    })
  })
}
