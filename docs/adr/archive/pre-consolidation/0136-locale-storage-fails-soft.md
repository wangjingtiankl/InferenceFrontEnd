---
doc-type: archive
status: point-in-time
archived-from: docs/adr/0136-locale-storage-fails-soft.md
source-status: accepted
source-date: 2026-11-28
source-body-sha256: 038b6d7c4c605fd322b3801cdad55fd1f32c29977160303904ca97dc0a0ffb64
---

# Frontend ADR-0136: Locale storage fails soft

## Context

Initial locale resolution and locale synchronization catch localStorage failures.

## Decision

Treat unavailable storage, including SSR and private-mode failures, as a missing preference rather than a startup or rendering error.

## Consequences

The application still resolves a navigator or fallback locale when persistence is unavailable.

See [archived source comments](archive/source-comments/0136-locale-storage-fails-soft.md).
