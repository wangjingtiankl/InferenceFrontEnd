---
doc-type: archive
status: point-in-time
archived-from: docs/adr/0347-translation-test-doubles-preserve-resolved-key-semantics.md
source-status: accepted
source-date: 2026-11-28
source-body-sha256: 93f65c0e64eeffa688404eb15dbc670785452474972bf3ad4de87bbd7b814864
---

# Frontend ADR-0347: Translation test doubles preserve resolved-key semantics

## Context

These suites need deterministic copy assertions while retaining the real i18n initialization used by stores. A bare missing-key echo can be mistaken for unresolved translation and trigger fallback.

## Decision

Stub only the hook with readable resolved-key markers and preserve interpolation where assertions need the supplied figures.

## Consequences

Tests can assert keys and parameters without changing locale-store initialization or accidentally exercising missing-key fallback.

## Source comments

Line numbers and verbatim comments refer to the pre-cleanup tree at

`005d5f7ae46e25cffee9bc90bdc0f65b28ff82e5`.

### `src/pages/billing/useWallet.test.tsx:23`, `src/pages/billing/useWallet.test.tsx:24`, `src/pages/billing/useWallet.test.tsx:25`

```text
// The real module stays real (the locale store calls initReactI18next); only
// the hook is stubbed, to echo keys with their interpolated params — so an
// assertion can name both the string shown and the figures it was handed.
```

### `src/pages/deployments/StepReservedDeclaration.test.tsx:33`, `src/pages/deployments/StepReservedDeclaration.test.tsx:34`, `src/pages/deployments/StepReservedDeclaration.test.tsx:35`, `src/pages/deployments/StepReservedDeclaration.test.tsx:36`

```text
// Partial mock — stores/locale pulls the real initReactI18next, so the i18n
// instance still initializes; only the hook is stubbed to echo keys. The «»
// wrapper keeps the key readable while telling `explainError`'s `tr()` that
// the key RESOLVED (a bare key echo means "missing" and degrades to fallback).
```
