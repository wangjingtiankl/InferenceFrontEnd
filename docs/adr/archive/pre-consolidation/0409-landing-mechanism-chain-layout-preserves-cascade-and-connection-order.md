---
doc-type: archive
status: point-in-time
archived-from: docs/adr/0409-landing-mechanism-chain-layout-preserves-cascade-and-connection-order.md
source-status: accepted
source-date: 2026-11-28
source-body-sha256: 8d07db0daf6ef70f80157d9340d52c13452d19eb064ef6e9dafe48d2957feb58
---

# Frontend ADR-0409: Landing mechanism chain layout preserves cascade and connection order

## Context

mechanism.tsx positions the process chain and its visual connectors.

## Decision

Keep connector geometry in the component cascade and preserve source-to-target order instead of using absolute offsets that break at responsive sizes.

## Consequences

The chain remains legible and connected across breakpoints and translations.

See [archived source comments](archive/source-comments/0409-landing-mechanism-chain-layout-preserves-cascade-and-connection-order.md).
