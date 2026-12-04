---
doc-type: archive
status: point-in-time
archived-from: docs/adr/0072-dark-fallbacks-for-legacy-white-and-code-surfaces.md
source-status: accepted
source-date: 2026-11-28
source-body-sha256: 3b56f276289845732915a64d0a518aef8020b52987b3b09a966744f6796ec916
---

# Frontend ADR-0072: Dark fallbacks for legacy white and code surfaces

## Context

Some components still use bg-white or inverse code treatments, and code must remain dark/readable.

## Decision

Map legacy white to semantic surfaces and keep code blocks dark while allowing explicit component overrides.

## Consequences

Legacy classes remain usable without per-file migration; explicit dark:bg-white can override intentionally.

See [archived source comments](archive/source-comments/0072-dark-fallbacks-for-legacy-white-and-code-surfaces.md).
