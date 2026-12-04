---
doc-type: archive
status: point-in-time
archived-from: docs/adr/0242-serverless-estimate-and-create-enforce-the-white-label-operator-contract.md
source-status: accepted
source-date: 2026-11-28
source-body-sha256: 9a619d2f08d857164d07f8212b9a0a91eecf5530dda50baa5c0f8ebd41e46c70
---

# Frontend ADR-0242: Serverless estimate and create enforce the white-label operator contract

## Context

Tenants can request a free estimate, but metered creation is operator-roster gated.

## Decision

Consume only the four-field estimate, require a detected available version, understand the wrapper and pending sentinel, start explicitly, poll the created deployment, and fail closed on eligibility while loading.

## Consequences

No GPU field reaches the tenant UI, unsellable versions create no row, and unauthorized users never see a doomed submit.

See [archived source comments](archive/source-comments/0242-serverless-estimate-and-create-enforce-the-white-label-operator-contract.md).
