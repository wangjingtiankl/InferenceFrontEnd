---
doc-type: archive
status: point-in-time
archived-from: docs/adr/0110-uuid-organization-identity-boundary.md
source-status: accepted
source-date: 2026-11-28
source-body-sha256: 3b40f5517d6fdd613beafd601aa57a0afc202e32ef74ccf06be00cb77d78bf34
---

# Frontend ADR-0110: UUID organization identity boundary

## Context

The backend validates organization UUID shape before membership, while stale persisted IDs can otherwise be replayed into calls and telemetry.

## Decision

Use one UUID-shape predicate across store rehydration, telemetry, and mock admission, and never send an org id that cannot be answered.

## Consequences

Malformed ids fail before network use, foreign-org and stale-session cases remain distinguishable, and mock behavior matches production admission rules.

## Source comments

Line numbers and verbatim comments refer to the pre-cleanup tree at

`005d5f7ae46e25cffee9bc90bdc0f65b28ff82e5`.

### `src/lib/org-id.ts:1`, `src/lib/org-id.ts:3`, `src/lib/org-id.ts:4`, `src/lib/org-id.ts:5`, `src/lib/org-id.ts:6`, `src/lib/org-id.ts:7`, `src/lib/org-id.ts:8`, `src/lib/org-id.ts:9`, `src/lib/org-id.ts:11`, `src/lib/org-id.ts:12`, `src/lib/org-id.ts:13`, `src/lib/org-id.ts:14`, `src/lib/org-id.ts:15`

```text
// The org id's wire format, in ONE place.
// `orgId` is a uuid column on the backend, and the org-guard that is mounted on
// every declared route admits nothing else: shape first (`z.string().uuid()`,
// F:/InferenceAndTrain/src/modules/org-guard/service.ts:87,131-138 →
// 400 core.INVALID_ARGUMENT), membership second (403 org.NOT_A_MEMBER). So a
// value that is not a uuid is not "an org you cannot see" — it is a request
// that cannot be answered, on EVERY org-scoped call, and the console must not
// send it.
// Two consumers, one rule: the store drops a stale persisted id on
// rehydration (src/stores/org.ts) and the telemetry envelope omits it
// (src/lib/report.ts). The mock mirrors the same admission on its own side of
// the seam (mock/handlers/util.ts), since mock/ stays runtime-decoupled from
// src/.
```
