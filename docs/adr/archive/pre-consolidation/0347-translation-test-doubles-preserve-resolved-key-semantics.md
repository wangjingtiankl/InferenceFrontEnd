---
doc-type: archive
status: point-in-time
archived-from: docs/adr/0347-translation-test-doubles-preserve-resolved-key-semantics.md
source-status: accepted
source-date: 2026-11-28
source-body-sha256: 3660af269d30f216c4db0c731d67909083c3e8f079042482f7738f7a393ccd62
---

# Frontend ADR-0347: Translation test doubles preserve resolved-key semantics

## Context

These suites need deterministic copy assertions while retaining the real i18n initialization used by stores. A bare missing-key echo can be mistaken for unresolved translation and trigger fallback.

## Decision

Stub only the hook with readable resolved-key markers and preserve interpolation where assertions need the supplied figures.

## Consequences

Tests can assert keys and parameters without changing locale-store initialization or accidentally exercising missing-key fallback.

See [archived source comments](archive/source-comments/0347-translation-test-doubles-preserve-resolved-key-semantics.md).
