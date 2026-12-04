---
doc-type: archive
status: point-in-time
archived-from: docs/adr/0278-notification-polling-shares-the-shell-cadence.md
source-status: accepted
source-date: 2026-11-28
source-body-sha256: 4ff203b884978d31683f9c27fd24d6d9cb6a78f942969f886a7c2813e4fc21c7
---

# Frontend ADR-0278: Notification polling shares the shell cadence

## Context

The top-bar unread badge is a lightweight companion to HealthProbe.

## Decision

Poll notifications every 30 seconds to match the shell probe rhythm.

## Consequences

The header maintains a predictable request cadence.

See [archived source comments](archive/source-comments/0278-notification-polling-shares-the-shell-cadence.md).
