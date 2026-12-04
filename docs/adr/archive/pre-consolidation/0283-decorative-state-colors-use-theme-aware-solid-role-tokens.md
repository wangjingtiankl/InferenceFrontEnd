---
doc-type: archive
status: point-in-time
archived-from: docs/adr/0283-decorative-state-colors-use-theme-aware-solid-role-tokens.md
source-status: accepted
source-date: 2026-11-28
source-body-sha256: d7eea9840958f5aad91889586136af6cbc67877797ddaf55cf178e6bb985d4c6
---

# Frontend ADR-0283: Decorative state colors use theme-aware solid role tokens

## Context

Charts and legend dots need badge semantics but cannot reuse text classes.

## Decision

Resolve decorative fills to -solid CSS role tokens instead of duplicating literals.

## Consequences

Inline chart colors follow the active theme and stay aligned with badges.

See [archived source comments](archive/source-comments/0283-decorative-state-colors-use-theme-aware-solid-role-tokens.md).
