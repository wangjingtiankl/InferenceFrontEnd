---
doc-type: archive
status: point-in-time
archived-from: docs/adr/0299-state-count-probes-pin-the-single-owner-and-complete-union-model.md
source-status: accepted
source-date: 2026-11-28
source-body-sha256: 90df9329fb96ce557d025ac3fd09e9b84dee08d1ce563f79af35bcb8f858d613
---

# Frontend ADR-0299: State-count probes pin the single-owner and complete-union model

## Context

The re-render probes guard that online-list work lives in TanStack Query while Zustand owns only filters.

## Decision

Treat STATE_COUNT_KEYS as the full query-state union, keep filters in the owner store, assert store/cache snapshots have zero state fields, and assert mutation bridges and initial loads cause zero Zustand state renders.

## Consequences

Online resource counts cannot drift back into duplicate local component state.

## Source comments

Line numbers and verbatim comments refer to the pre-cleanup tree at

`005d5f7ae46e25cffee9bc90bdc0f65b28ff82e5`.

### `src/components/useStateCountProbes.test.tsx:1`, `src/components/useStateCountProbes.test.tsx:2`, `src/components/useStateCountProbes.test.tsx:3`, `src/components/useStateCountProbes.test.tsx:4`, `src/components/useStateCountProbes.test.tsx:5`, `src/components/useStateCountProbes.test.tsx:6`

```text
// The probe poll policy — the fix-history suite. The three-branch
// refetchInterval (page-active → cadence; off-page actives → self-drive;
// failed-never-produced → retry, never an authoritative 0) was born on the
// training side, hand-copied to the deployments page, and the same patch then
// had to land on BOTH files in one commit. The owner is useStateCountProbes;
// this suite pins the policy in ONE place so the next fix lands once.
```

### `src/components/useStateCountProbes.ts:1`, `src/components/useStateCountProbes.ts:2`, `src/components/useStateCountProbes.ts:3`, `src/components/useStateCountProbes.ts:4`, `src/components/useStateCountProbes.ts:5`, `src/components/useStateCountProbes.ts:6`, `src/components/useStateCountProbes.ts:8`, `src/components/useStateCountProbes.ts:9`, `src/components/useStateCountProbes.ts:10`, `src/components/useStateCountProbes.ts:11`, `src/components/useStateCountProbes.ts:12`, `src/components/useStateCountProbes.ts:13`, `src/components/useStateCountProbes.ts:14`, `src/components/useStateCountProbes.ts:16`, `src/components/useStateCountProbes.ts:17`, `src/components/useStateCountProbes.ts:18`, `src/components/useStateCountProbes.ts:19`, `src/components/useStateCountProbes.ts:24`, `src/components/useStateCountProbes.ts:28`, `src/components/useStateCountProbes.ts:33`, `src/components/useStateCountProbes.ts:36`, `src/components/useStateCountProbes.ts:42`

```text
// The per-state count probes — the single owner of the list-page probe block:
// one ?state=<s>&limit=1 read per wire state (only `total` is read, so every
// number is the org-wide truth, immune to the page cap and the current
// filter), the three-branch poll policy that keeps those probes alive, the
// page-row fallback for the first frame, and the isPolling gate that rides
// the main list.
// Two call sites share it (the deployments list and the training jobs list)
// and used to carry two verbatim copies of the whole block. The fix history
// is the proof it must be single-owned: the poll policy was born on the
// training side (0456ccd), hand-copied to the deployments page in a later
// commit (0249c04), and then the SAME patch had to land on BOTH files in ONE
// commit (d1ddd85) — the double-write tax, the same shape as the keyset walk
// absorbing three copies.
// The state sets come from @/lib/states (never re-declared here): `states` is
// the domain's FULL wire union (one probe per state; a state missing from it
// is never probed or counted), `pollableStates` is the subset that keeps the
// client polling (DEPLOYMENT_STATES ∩ isDeploymentPollable / TRAINING_ACTIVE_STATES).
/** A row the probes can count. The wire state is read defensively at runtime,
 *  so the field is typed unknown here, not a state union. */
/** Minimal probe answer — the callers' fetchers return their full list page;
 *  only `total` is read. */
/** The domain's FULL wire state union — one probe per state, and the keys
   *  the counts walk. */
/** The states that keep the client polling — the self-drive probe set. */
/** The main list's error flag — a failed list never reads as LIVE. */
```
