---
doc-type: archive
status: point-in-time
archived-from: docs/adr/0538-unmeasured-reserved-menus-return-a-platform-refusal-packet-and-arm-correct-easiest-decla.md
source-status: accepted
source-date: 2026-11-28
source-body-sha256: 7e05ef32c7ad197359621ed9b508413fe2dcca38e1df04f2f7c9217d16c906e1
---

# Frontend ADR-0538: Unmeasured reserved menus return a platform refusal packet and arm-correct easiest declaration

## Context

No measurements means no menu, but UI needs platform-owned recovery.

## Decision

Return empty matrix plus reasons/re-solved counterfactuals, not error. Start from easiest rung of version arm because no declaration exists. Speech omits contexts; token alone carries that discriminant.

## Consequences

Console renders verdict without inventing alternatives or quoting an empty menu.

See [archived source comments](archive/source-comments/0538-unmeasured-reserved-menus-return-a-platform-refusal-packet-and-arm-correct-easiest-decla.md).
