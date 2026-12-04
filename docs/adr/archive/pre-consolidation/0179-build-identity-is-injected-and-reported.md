---
doc-type: archive
status: point-in-time
archived-from: docs/adr/0179-build-identity-is-injected-and-reported.md
source-status: accepted
source-date: 2026-11-28
source-body-sha256: 715d69af098bf4d2a3a9eab3c90831ea3614e54d6f9b2a32122b6b93162b91de
---

# Frontend ADR-0179: Build identity is injected and reported

## Context

src/vite-env.d.ts declares the Vite-defined build identifier.

## Decision

Read SOURCE_COMMIT or the development fallback through the Vite define rather than computing identity in the browser.

## Consequences

The UI and client-event reports share the same deployed build identity.

See [archived source comments](archive/source-comments/0179-build-identity-is-injected-and-reported.md).
