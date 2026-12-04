---
doc-type: archive
status: point-in-time
archived-from: docs/adr/0125-gateway-key-storage-and-safe-navigation-urls.md
source-status: accepted
source-date: 2026-11-28
source-body-sha256: 380cdac5f96986006d52f7d47f1b94c9eb9c87b20dfc2db4d00f11f5644e8a37
---

# Frontend ADR-0125: Gateway key storage and safe navigation URLs

## Context

Gateway keys are bearer credentials separate from the session cookie, and server-provided strings can become navigation targets.

## Decision

Store keys only in sessionStorage under one per-org registry key, write them only through explicit save/create flows, tolerate unavailable storage, and allow navigation targets only when they parse as plain HTTP or HTTPS URLs.

## Consequences

Keys die with the tab and do not persist in localStorage, org slots remain isolated, and javascript:, data:, vbscript:, and malformed targets render inert.

See [archived source comments](archive/source-comments/0125-gateway-key-storage-and-safe-navigation-urls.md).
