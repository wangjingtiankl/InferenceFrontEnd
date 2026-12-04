---
doc-type: archive
status: point-in-time
archived-from: docs/adr/0158-apierror-uses-a-flattened-envelope.md
source-status: accepted
source-date: 2026-11-28
source-body-sha256: 11574e921cbf378e34ed28c569243c27960030bcb2c1d02f8780a98bfebaa2e8
---

# Frontend ADR-0158: ApiError uses a flattened envelope

## Context

ErrorEnvelope is the post-classification shape, not the raw nested backend body.

## Decision

Flatten code, message, and details after unwrapping; take status from HTTP and keep details unknown.

## Consequences

All error consumers receive one stable shape while the classifier retains ownership of wire dialects.

See [archived source comments](archive/source-comments/0158-apierror-uses-a-flattened-envelope.md).
