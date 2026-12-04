---
doc-type: archive
status: point-in-time
archived-from: docs/adr/0284-confirmation-tests-preserve-real-i18n-and-use-the-native-input-setter.md
source-status: accepted
source-date: 2026-11-28
source-body-sha256: 053a1a13a3374e447dec9ca26da1c8d034fece637bd195dfa817c52a35d13d7f
---

# Frontend ADR-0284: Confirmation tests preserve real i18n and use the native input setter

## Context

The suite must assert selected copy keys and trigger React synthetic input change.

## Decision

Stub only useTranslation while keeping the real module, and set values through the native prototype setter.

## Consequences

Assertions identify chosen keys and token tests exercise the browser event path.

See [archived source comments](archive/source-comments/0284-confirmation-tests-preserve-real-i18n-and-use-the-native-input-setter.md).
