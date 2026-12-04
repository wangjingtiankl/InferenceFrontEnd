---
doc-type: archive
status: point-in-time
archived-from: docs/adr/0037-boundary-anchored-api-proxy-contract.md
source-status: accepted
source-date: 2026-11-28
source-body-sha256: b9df0ba9e3dcc535cae6ccca7d20fc8e93d8393fe11d1dfac04fa31aa6f61ed9
---

# Frontend ADR-0037: Boundary-anchored API proxy contract

## Context

A bare Vite /api prefix previously swallowed the console /api-keys page; nginx already uses boundary-anchored routes.

## Decision

Mirror ^/api(?:[/?]|$), ^/health(?:[/?]|$) and ^/ready(?:[/?]|$) in Vite and preserve same-origin cookies or credentialed CORS.

## Consequences

Proxy changes require nginx and edge tests together; unanchored prefixes can send console pages to the backend.

See [archived source comments](archive/source-comments/0037-boundary-anchored-api-proxy-contract.md).
