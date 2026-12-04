---
doc-type: archive
status: point-in-time
archived-from: docs/adr/0024-resolve-remotion-composition-per-language.md
source-status: accepted
source-date: 2026-11-28
source-body-sha256: a416e44000040c6c56e1a8244f3b00f173aced8025dd486d6dceca1e7e9b3a0b
---

# Frontend ADR-0024: Resolve Remotion composition per language

## Context

selectComposition bakes resolved props and renderMedia prefers them over separate input props.

## Decision

Call selectComposition separately for zh and en while sharing bundle and footage.

## Consequences

Reusing a zh-resolved composition makes English output byte-identical; per-language resolution is required.

See [archived source comments](archive/source-comments/0024-resolve-remotion-composition-per-language.md).
