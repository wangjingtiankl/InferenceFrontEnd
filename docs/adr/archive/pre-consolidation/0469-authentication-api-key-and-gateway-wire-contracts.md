---
doc-type: archive
status: point-in-time
archived-from: docs/adr/0469-authentication-api-key-and-gateway-wire-contracts.md
source-status: accepted
source-date: 2026-11-28
source-body-sha256: 34a7fec8c539f782f41f5b6854a474c82166331ca70e5f470b0a18aeddf0d804
---

# Frontend ADR-0469: Authentication API key and gateway wire contracts

## Context

Mock authentication must preserve backend key, OTP, scope, and error-envelope behavior.

## Decision

API keys use sk_ with the first eight characters as keyPrefix and no prefix alias. Empty scopes deny all. Phone OTPs are consumed on verify and retained for resend throttling; devCode replaces SMS only in the mock. Framework auth failures use the SaasKit envelope, while Anthropic streaming forwards OpenAI-compatible chunks.

## Consequences

Console auth and gateway clients see production-compatible shapes and cannot succeed in the mock with credentials or scopes production rejects.

See [archived source comments](archive/source-comments/0469-authentication-api-key-and-gateway-wire-contracts.md).
