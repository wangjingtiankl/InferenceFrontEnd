// The org id's wire format, in ONE place.
//
// `orgId` is a uuid column on the backend, and the org-guard that is mounted on
// every declared route admits nothing else: shape first (`z.string().uuid()`,
// F:/InferenceAndTrain/src/modules/org-guard/service.ts:87,131-138 →
// 400 core.INVALID_ARGUMENT), membership second (403 org.NOT_A_MEMBER). So a
// value that is not a uuid is not "an org you cannot see" — it is a request
// that cannot be answered, on EVERY org-scoped call, and the console must not
// send it.
//
// Two consumers, one rule: the store drops a stale persisted id on
// rehydration (src/stores/org.ts) and the telemetry envelope omits it
// (src/lib/report.ts). The mock mirrors the same admission on its own side of
// the seam (mock/handlers/util.ts), since mock/ stays runtime-decoupled from
// src/.
const ORG_ID_SHAPE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i

/** True when `v` can legally be sent as an `orgId`. */
export function isOrgId(v: unknown): v is string {
  return typeof v === 'string' && ORG_ID_SHAPE.test(v)
}
