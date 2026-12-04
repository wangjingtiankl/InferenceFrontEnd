---
doc-type: archive
status: point-in-time
archived-from: docs/adr/0324-organization-member-controls-fail-closed-behind-a-ui-role-gate.md
source-status: accepted
source-date: 2026-11-28
source-body-sha256: 12a90343ed17c3c8d332b2b434e881d679bd445c6fd44ba028e77f274d765a3c
---

# Frontend ADR-0324: Organization member controls fail closed behind a UI role gate

## Context

The backend member mutation routes currently authenticate the caller but do not enforce the caller role. The console therefore owns the only role gate for invitations, role changes, and removals.

## Decision

Only owner or admin roles render mutation controls; other members receive a read-only table. Owners are locked against role change and removal, users cannot remove themselves, role changes confirm before mutating, and destructive removals use danger styling plus confirmation. Locked rows omit inoperative buttons and explain the lock through the badge title.

## Consequences

The UI gate is a necessary security and UX constraint rather than a temporary excuse, must fail closed while role data is unavailable, and should retain its semantics after backend enforcement lands. Backend errors continue to flow through the member error taxonomy.

See [archived source comments](archive/source-comments/0324-organization-member-controls-fail-closed-behind-a-ui-role-gate.md).
