---
doc-type: archive
status: point-in-time
archived-from: docs/adr/0050-generated-files-are-excluded-from-token-debt.md
source-status: accepted
source-date: 2026-11-28
source-body-sha256: c1e79012eede2cb7d6beb52751a2907c282865a34f99f0e281698583232c3a52
---

# Frontend ADR-0050: Generated files are excluded from token debt

## Context

Generated OpenAPI artifacts are backend-owned and linter-ignored; scoring them would make backend changes look like frontend debt.

## Decision

Exclude generated files from the token guard for the same reason as the linter.

## Consequences

Type regeneration must not increase the frontend baseline; hand-written source remains fully checked.

See [archived source comments](archive/source-comments/0050-generated-files-are-excluded-from-token-debt.md).
