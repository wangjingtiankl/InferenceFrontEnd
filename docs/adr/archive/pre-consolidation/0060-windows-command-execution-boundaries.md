---
doc-type: archive
status: point-in-time
archived-from: docs/adr/0060-windows-command-execution-boundaries.md
source-status: accepted
source-date: 2026-11-28
source-body-sha256: 6c371320d4d548ad0100b11f09793c532f4645717f6d87d4614a5e5d1b2498e3
---

# Frontend ADR-0060: Windows command execution boundaries

## Context

pnpm is a .cmd on Windows while ssh/scp/curl are executables whose remote quoting must remain untouched.

## Decision

Use shell only for Windows pnpm and never for ssh, scp or curl.

## Consequences

This avoids ENOENT/.cmd failures without corrupting remote quotes; launching changes must preserve the split.

See [archived source comments](archive/source-comments/0060-windows-command-execution-boundaries.md).
