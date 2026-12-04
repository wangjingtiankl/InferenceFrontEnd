---
doc-type: archive
status: point-in-time
archived-from: docs/adr/0438-playground-keys-ui-shares-one-organization-scoped-component.md
source-status: accepted
source-date: 2026-11-28
source-body-sha256: 9cfdc5bb4d559ab0bc1359425a6e5ff782e451b0ac12f1d5cb7d5b74cfa20c21
---

# Frontend ADR-0438: Playground keys UI shares one organization-scoped component

## Context

KeysTab renders gateway-key management inside the Playground.

## Decision

Reuse the shared key-management component so organization selection and key mutations have one owner.

## Consequences

Playground and API-key pages cannot drift in masking, revocation, or tenant scoping.

See [archived source comments](archive/source-comments/0438-playground-keys-ui-shares-one-organization-scoped-component.md).
