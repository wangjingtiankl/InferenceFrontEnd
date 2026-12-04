---
doc-type: archive
status: point-in-time
archived-from: docs/adr/0063-dry-run-and-apply-share-one-cutover-implementation.md
source-status: accepted
source-date: 2026-11-28
source-body-sha256: 3f206e413c1aaa78a56d677253bc102a06f266998ffe108443b46385ab51d8eb
---

# Frontend ADR-0063: Dry run and apply share one cutover implementation

## Context

A duplicated apply path previously omitted --no-deps and could restart backend dependencies.

## Decision

Use the same cut() implementation for printed plans and real execution.

## Consequences

Preview cannot diverge from execution; safety fixes apply to both modes in one place.

See [archived source comments](archive/source-comments/0063-dry-run-and-apply-share-one-cutover-implementation.md).
