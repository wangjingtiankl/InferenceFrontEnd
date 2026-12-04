---
doc-type: archive
status: point-in-time
archived-from: docs/adr/0453-training-errors-are-isolated-per-surface.md
source-status: accepted
source-date: 2026-11-28
source-body-sha256: a470f75301a9760484d7b1a203dd8f2fbdcd286efec90d018fbe9e0708483e2b
---

# Frontend ADR-0453: Training errors are isolated per surface

## Context

useJobActions exposes create, resume, stop, and retry failures; tests distinguish form errors from action failures.

## Decision

Keep each failure in its own slot. Form validation/state errors and job-action errors must not clear or overwrite one another.

## Consequences

A failed secondary action leaves the primary form error visible, and users can fix each issue independently.

See [archived source comments](archive/source-comments/0453-training-errors-are-isolated-per-surface.md).
