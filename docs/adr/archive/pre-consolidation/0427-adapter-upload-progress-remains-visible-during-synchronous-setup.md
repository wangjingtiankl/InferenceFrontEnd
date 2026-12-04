---
doc-type: archive
status: point-in-time
archived-from: docs/adr/0427-adapter-upload-progress-remains-visible-during-synchronous-setup.md
source-status: accepted
source-date: 2026-11-28
source-body-sha256: 9cfccd62ff4b22f8ecedb663bcccf2455ba4c5ae1d91e71f9752b3cdda2ec5f5
---

# Frontend ADR-0427: Adapter upload progress remains visible during synchronous setup

## Context

AdapterUploadCard transitions from local file validation into adapter creation.

## Decision

Yield or expose progress before synchronous ZIP/metadata setup so the interface does not appear frozen.

## Consequences

Users receive feedback while local adapter processing runs and can distinguish processing from network failure.

See [archived source comments](archive/source-comments/0427-adapter-upload-progress-remains-visible-during-synchronous-setup.md).
