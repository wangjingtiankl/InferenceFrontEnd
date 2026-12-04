---
doc-type: archive
status: point-in-time
archived-from: docs/adr/0120-persisted-key-registry-and-session-teardown.md
source-status: accepted
source-date: 2026-11-28
source-body-sha256: 73ef63a8d30ba862d96116fabc558daeaf9f3d0eef320702da9abcd9344eed59
---

# Frontend ADR-0120: Persisted key registry and session teardown

## Context

Tenant credentials and multipart resume state must disappear at logout or account switch, while preferences and referral UX latches must survive.

## Decision

Declare every persisted key centrally, preserve the tenant/prefs split across both storage backends, migrate legacy names and retired grant latches by version, run migration at module evaluation, and make teardown clear all tenant-bound state without touching the auth user or preferences.

## Consequences

Storage remains a versioned contract, stale tenant residue cannot cross sessions, unavailable storage does not break in-memory cleanup, and the earliest locale or theme reader sees migrated values.

## Source comments

Line numbers and verbatim comments refer to the pre-cleanup tree at

`005d5f7ae46e25cffee9bc90bdc0f65b28ff82e5`.

### `src/lib/session.ts:6`, `src/lib/session.ts:22`, `src/lib/session.ts:23`, `src/lib/session.ts:30`

```text
/**
 * Tenant teardown — wipes every piece of org/session-bound client state:
 * TanStack cache (queries + mutations), the org store + persisted active org,
 * stored gateway keys (sessionStorage + localStorage copies), and
 * multipart upload resume entries. Called on logout, on definitive session
 * loss (refresh → 401), and after a successful login/register so an account
 * switch can't inherit the previous tenant's residue. Does NOT touch
 * useAuth.user — callers own that transition.
 */
// TENANT_KEY_PREFIXES — 'togence:api-key:*' = per-org gateway keys,
// 'togence:mpu:*' = multipart resume entries (registry: storageKeys.ts).
// storage unavailable — in-memory stores already cleared above
```

### `src/lib/storageKeys.test.ts:1`, `src/lib/storageKeys.test.ts:2`, `src/lib/storageKeys.test.ts:3`, `src/lib/storageKeys.test.ts:94`

```text
// storageKeys — pins the persisted-key contract: namespace, tenant/prefs
// retention split, and the versioned migrations (v0 → v1 namespace adoption
// carrying durable prefs; v1 → v2 dropping the retired grant latches).
// v0 leftover — must NOT be carried now
```

### `src/lib/storageKeys.ts:1`, `src/lib/storageKeys.ts:2`, `src/lib/storageKeys.ts:3`, `src/lib/storageKeys.ts:4`, `src/lib/storageKeys.ts:6`, `src/lib/storageKeys.ts:7`, `src/lib/storageKeys.ts:8`, `src/lib/storageKeys.ts:9`, `src/lib/storageKeys.ts:10`, `src/lib/storageKeys.ts:11`, `src/lib/storageKeys.ts:12`, `src/lib/storageKeys.ts:14`, `src/lib/storageKeys.ts:15`, `src/lib/storageKeys.ts:16`, `src/lib/storageKeys.ts:27`, `src/lib/storageKeys.ts:32`, `src/lib/storageKeys.ts:37`, `src/lib/storageKeys.ts:41`, `src/lib/storageKeys.ts:47`, `src/lib/storageKeys.ts:54`, `src/lib/storageKeys.ts:60`, `src/lib/storageKeys.ts:68`, `src/lib/storageKeys.ts:69`, `src/lib/storageKeys.ts:88`, `src/lib/storageKeys.ts:89`, `src/lib/storageKeys.ts:90`, `src/lib/storageKeys.ts:91`, `src/lib/storageKeys.ts:118`, `src/lib/storageKeys.ts:122`, `src/lib/storageKeys.ts:123`, `src/lib/storageKeys.ts:124`

```text
// Client-persisted key registry — every localStorage/sessionStorage key the
// console writes is declared here. Raw string literals to storage APIs are
// forbidden outside this module (a scattered literal is an untracked schema
// change waiting to ship).
// Retention classes — teardownSession (src/lib/session.ts) enforces the split:
//   tenant — dies at logout / session loss / account switch:
//            SK.activeOrg, `${NS}api-key:*`, `${NS}mpu:*`
//   prefs  — survives logout across account switches: everything else,
//            INCLUDING `${NS}ref-bound:*` (the backend owns binding
//            idempotency; the latch only silences repeat UX on this
//            browser).
// These keys are a persisted contract: renaming or reshaping one after launch
// requires a migration forever. STORE_VERSION + migrateLegacyStorage() is the
// seam — bump the version and add a branch when a name or value shape changes.
/** JSON Record<groupKey, boolean> — sidebar group collapse state. */
/** sessionStorage — id of the announcement dismissed on landing this tab
   *  session (was 'true' pre-board: a stale 'true' simply never matches a
   *  real id, so the old shape fails open to "show" — no migration needed
   *  for a session-scoped key). */
/** sessionStorage — scroll offset on `/` when leaving for `/calculator`, consumed
   *  once by Landing on remount (the browser's own traversal restore lands on the
   *  lazy route's skeleton and gets clamped there). Self-clearing, session-scoped. */
/** localStorage — id of the pinned announcement the user dismissed from
   *  the console banner; a NEW pinned announcement reappears (its id never
   *  matches the stored one). Prefs class — survives account switch. */
/** localStorage — the pending referral code (inviter org id) captured from
   *  a `?ref=` invite link, consumed by the referral bind on the org's first
   *  authenticated interaction. */
/** Tenant-bound key prefixes — teardown wipes every key under these in BOTH
 *  stores (a stray localStorage copy of a session key must not survive). */
/** localStorage — multipart upload resume entry {uploadId,key,partSize,etagByPart}. */
// Carry the three durable prefs forward; drop the rest of the unprefixed
// generation — session-bound leftovers (sk-*, mpu resume) are dead state.
// ADR-0042 retired the unconditional launch grant; `togence:grant:<orgId>`
// markers only ever silenced repeat claim UX, and the referral bind carries
// its own latch (`togence:ref-bound:<orgId>`), so the old entries are dropped
// outright — nothing reads them and the backend owns the real idempotency.
// storage unavailable — migration is best-effort, never throws
// Runs at module eval so the earliest consumer (theme-init fallback aside,
// i18n locale resolution runs during `import '@/i18n'`) already sees migrated
// keys — the seam must precede every reader regardless of import order.
```
