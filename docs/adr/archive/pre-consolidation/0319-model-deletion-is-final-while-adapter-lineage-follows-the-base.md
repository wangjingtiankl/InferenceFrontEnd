---
doc-type: archive
status: point-in-time
archived-from: docs/adr/0319-model-deletion-is-final-while-adapter-lineage-follows-the-base.md
source-status: accepted
source-date: 2026-11-28
source-body-sha256: a2be96d9e7b1484e6103e26420887c73cc57425a957bdc6fcec9bd50428c9b59
---

# Frontend ADR-0319: Model deletion is final while adapter lineage follows the base

## Context

Model detail combines soft deletion, validation polling, adapter-base selection, and lifecycle presentation. The platform retains deleted rows but publishes no restore route, and adapter detection is inherited from an admitted base version.

## Decision

Delete is hidden after deletion, uses typed tier-3 confirmation, invalidates the model list, detail, and versions, and returns the operator to the list because no deleted-model screen remains. Copy states that lists and pickers lose the row while live deployments continue through version rows. Adapter pickers offer only available detected parents, matching backend admission, and imported weights enter through ModelScope rather than a local upload affordance.

## Consequences

The console must not imply byte destruction, cascade deletion, or undo; a second delete must not be offered; validation polling must continue while data is undefined; and adapter lineage must come from wire lineage plus inherited detection rather than a client-invented fact.

See [archived source comments](archive/source-comments/0319-model-deletion-is-final-while-adapter-lineage-follows-the-base.md).
