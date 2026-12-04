---
doc-type: archive
status: point-in-time
archived-from: docs/adr/0143-dynamic-i18n-keys-retain-autocomplete-safely.md
source-status: accepted
source-date: 2026-11-28
source-body-sha256: 2ebefa4945f685e2e9333c9431fe168ef4a04a4a670e8b7f0df97d2a7a4e14e9
---

# Frontend ADR-0143: Dynamic i18n keys retain autocomplete safely

## Context

The i18next module augmentation in src/i18n/types.d.ts.

## Decision

Allow dynamic keys while preserving known-key autocomplete, enforce strict runtime checks in tests, and keep export {} so the declaration augments rather than replaces i18next.

## Consequences

Dynamic runtime keys remain usable without disabling editor completion or replacing the upstream module types.

See [archived source comments](archive/source-comments/0143-dynamic-i18n-keys-retain-autocomplete-safely.md).
