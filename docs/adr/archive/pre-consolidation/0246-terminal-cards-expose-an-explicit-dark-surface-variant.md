---
doc-type: archive
status: point-in-time
archived-from: docs/adr/0246-terminal-cards-expose-an-explicit-dark-surface-variant.md
source-status: accepted
source-date: 2026-11-28
source-body-sha256: 4e2e4411efc01a4144423d4e4312652d22ef9eb21e0335cdf1a4b50f7127be00
---

# Frontend ADR-0246: Terminal cards expose an explicit dark-surface variant

## Context

Most cards use the Enterprise Black default, while code and stream blocks sometimes need a darker terminal field.

## Decision

Keep TerminalCard defaults unchanged and require the explicit terminal surface variant for dark fallback content.

## Consequences

Existing cards do not drift and callers make the darker choice deliberately.

See [archived source comments](archive/source-comments/0246-terminal-cards-expose-an-explicit-dark-surface-variant.md).
