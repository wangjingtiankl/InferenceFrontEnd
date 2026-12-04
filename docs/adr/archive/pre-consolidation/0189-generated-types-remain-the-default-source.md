---
doc-type: archive
status: point-in-time
archived-from: docs/adr/0189-generated-types-remain-the-default-source.md
source-status: accepted
source-date: 2026-11-28
source-body-sha256: febda1b84fb4bd493fe64555632181e48bf4497598be0045e767236f42bc4c7f
---

# Frontend ADR-0189: Generated types remain the default source

## Context

Contracts and invoices import generated schemas and reject parallel hand-maintained shapes.

## Decision

Use generated OpenAPI types wherever schemas exist and document only the narrow places where the console must refine or constrain them.

## Consequences

Backend schema changes flow into the console without maintaining a second unchecked contract.

See [archived source comments](archive/source-comments/0189-generated-types-remain-the-default-source.md).
