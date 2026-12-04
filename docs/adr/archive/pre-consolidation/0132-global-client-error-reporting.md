---
doc-type: archive
status: point-in-time
archived-from: docs/adr/0132-global-client-error-reporting.md
source-status: accepted
source-date: 2026-11-28
source-body-sha256: 5d4185aa177214babcfa432c84c82aea4f2bb2160e4c2744b23c453f9d5d8781
---

# Frontend ADR-0132: Global client error reporting

## Context

The application entry installs global browser error reporters.

## Decision

Forward window.onerror and unhandledrejection to the client-event endpoint through the shared fire-and-forget, throttled, deduplicated reporter.

## Consequences

Client crashes outside React boundaries are observable without adding rendering work or duplicate event storms.

See [archived source comments](archive/source-comments/0132-global-client-error-reporting.md).
