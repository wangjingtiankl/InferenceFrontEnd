---
doc-type: archive
status: point-in-time
archived-from: docs/adr/0148-optimistic-locale-changes-roll-back-as-one-unit.md
source-status: accepted
source-date: 2026-11-28
source-body-sha256: d4dbd7e12668ab54230f270fe072c29a67a977abebef9066641239af241c77fb
---

# Frontend ADR-0148: Optimistic locale changes roll back as one unit

## Context

useLocale updates the store and DOM optimistically around i18next.changeLanguage.

## Decision

If the language change rejects, restore the previous store value, document language, and persisted preference when the change was user-initiated.

## Consequences

The visible DOM, Zustand state, storage, and i18next cannot disagree after a failed change.

See [archived source comments](archive/source-comments/0148-optimistic-locale-changes-roll-back-as-one-unit.md).
