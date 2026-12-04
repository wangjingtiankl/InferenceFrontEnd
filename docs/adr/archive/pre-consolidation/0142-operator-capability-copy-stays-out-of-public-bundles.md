---
doc-type: archive
status: point-in-time
archived-from: docs/adr/0142-operator-capability-copy-stays-out-of-public-bundles.md
source-status: accepted
source-date: 2026-11-28
source-body-sha256: d39ce15a40ed0b69dc6fd73c243bb3877d2e66831adb96c5e8552ce5ac4f8c1f
---

# Frontend ADR-0142: Operator capability copy stays out of public bundles

## Context

Public locale tests, the operator import-graph guard, and the Billing namespace registration test.

## Decision

Keep the card-hour ladder and its key names in the operator-only book, load it through the lazy Billing route, register its namespace, and verify public books contain neither values nor revealing keys.

## Consequences

Anonymous visitors cannot read the platform capability ladder, while the operator page cannot render raw pricing namespace keys.

See [archived source comments](archive/source-comments/0142-operator-capability-copy-stays-out-of-public-bundles.md).
