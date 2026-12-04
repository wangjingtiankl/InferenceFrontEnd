---
doc-type: archive
status: point-in-time
archived-from: docs/adr/0422-landing-navigation-links-share-one-styling-contract.md
source-status: accepted
source-date: 2026-11-28
source-body-sha256: a7549d4fbb5270134eae7308fd25082905784a3172dbde3be1f259a59d9c1898
---

# Frontend ADR-0422: Landing navigation links share one styling contract

## Context

shared.tsx defines reusable link classes for header and section actions.

## Decision

Use shared base, emphasis, and quiet link classes rather than divergent one-off color and hover rules.

## Consequences

Navigation hierarchy remains consistent as sections evolve.

See [archived source comments](archive/source-comments/0422-landing-navigation-links-share-one-styling-contract.md).
