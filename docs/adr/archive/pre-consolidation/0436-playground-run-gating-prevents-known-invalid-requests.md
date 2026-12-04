---
doc-type: archive
status: point-in-time
archived-from: docs/adr/0436-playground-run-gating-prevents-known-invalid-requests.md
source-status: accepted
source-date: 2026-11-28
source-body-sha256: eed0289a80d537a58812c0c1b01e6980d4099190f88a300e1e9967bfb2c91f33
---

# Frontend ADR-0436: Playground run gating prevents known-invalid requests

## Context

ConfigCard determines when the Run action may submit inference.

## Decision

Disable Run until required configuration is valid and no known deployment or form blocker exists.

## Consequences

The client avoids requests that can only fail and reserves server errors for genuine runtime conditions.

See [archived source comments](archive/source-comments/0436-playground-run-gating-prevents-known-invalid-requests.md).
