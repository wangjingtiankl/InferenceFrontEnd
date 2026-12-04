---
doc-type: archive
status: point-in-time
archived-from: docs/adr/0030-first-paint-theme-bootstrap-and-legacy-key-compatibility.md
source-status: accepted
source-date: 2026-11-28
source-body-sha256: e1c138c46ebe21e2882444a9c59967f6e7489516f80bca04f7e6298933d28070
---

# Frontend ADR-0030: First-paint theme bootstrap and legacy key compatibility

## Context

Theme must be set before first paint, the public script cannot import the registry, and legacy theme data may remain.

## Decision

Load /theme-init.js as a classic head script, duplicate the registry key literally, and honor the legacy key until in-app migration.

## Consequences

Key changes require updating this standalone script; inlining would violate the current CSP.

See [archived source comments](archive/source-comments/0030-first-paint-theme-bootstrap-and-legacy-key-compatibility.md).
