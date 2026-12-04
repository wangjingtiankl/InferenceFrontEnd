---
doc-type: archive
status: point-in-time
archived-from: docs/adr/0226-pinned-announcements-are-the-only-layout-level-interruption.md
source-status: accepted
source-date: 2026-11-28
source-body-sha256: 9b897b2a71383820a6e96b248db3fcd676f36b821b28929214f3a92749df7f16
---

# Frontend ADR-0226: Pinned announcements are the only Layout-level interruption

## Context

Most announcement content belongs to Dashboard or landing, while an operator-pinned item may interrupt the console.

## Decision

Reserve the Layout banner for pinned entries, persist dismissal by announcement id, reuse the public cache, and accept only filtered console-relative action paths.

## Consequences

New pinned announcements can appear, dismissed ones do not nag, and ordinary announcements stay in their own surfaces.

See [archived source comments](archive/source-comments/0226-pinned-announcements-are-the-only-layout-level-interruption.md).
