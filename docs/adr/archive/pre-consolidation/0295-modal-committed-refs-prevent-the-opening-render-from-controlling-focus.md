---
doc-type: archive
status: point-in-time
archived-from: docs/adr/0295-modal-committed-refs-prevent-the-opening-render-from-controlling-focus.md
source-status: accepted
source-date: 2026-11-28
source-body-sha256: e7f490ef38c79c28c440d96ee38c3a71c34bc48b70fa234675e160d5e2e065e2
---

# Frontend ADR-0295: Modal committed refs prevent the opening render from controlling focus

## Context

Focus and scroll effects must inspect the DOM that was actually committed.

## Decision

Mirror committed children/trigger/root into refs before any effect and keep title as the separate focusable exception.

## Consequences

Escape and initial focus operate on mounted elements, including empty-title dialogs.

See [archived source comments](archive/source-comments/0295-modal-committed-refs-prevent-the-opening-render-from-controlling-focus.md).
