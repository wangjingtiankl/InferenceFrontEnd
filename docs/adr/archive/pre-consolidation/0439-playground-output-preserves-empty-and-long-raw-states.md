---
doc-type: archive
status: point-in-time
archived-from: docs/adr/0439-playground-output-preserves-empty-and-long-raw-states.md
source-status: accepted
source-date: 2026-11-28
source-body-sha256: 6fcb0891b324bc41be7a3817e18ea4dea1ddca95bca77f70385d7e7f149f54f3
---

# Frontend ADR-0439: Playground output preserves empty and long raw states

## Context

OutputTerminal renders streamed answer text, placeholders, and optional raw diagnostics.

## Decision

Keep an explicit placeholder for empty output and collapse long raw content without dropping the ability to inspect it.

## Consequences

The terminal remains readable during startup and after large responses while diagnostics stay available.

See [archived source comments](archive/source-comments/0439-playground-output-preserves-empty-and-long-raw-states.md).
