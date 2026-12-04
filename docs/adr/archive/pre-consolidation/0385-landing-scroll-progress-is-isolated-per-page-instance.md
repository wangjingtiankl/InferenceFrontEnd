---
doc-type: archive
status: point-in-time
archived-from: docs/adr/0385-landing-scroll-progress-is-isolated-per-page-instance.md
source-status: accepted
source-date: 2026-11-28
source-body-sha256: 73ec2f182ea33322a8f01c7f1e4a4124c5cdc029e04b387bc96110120d58b1b1
---

# Frontend ADR-0385: Landing scroll progress is isolated per page instance

## Context

chrome.tsx updates the top progress indicator from document scrolling.

## Decision

Install the scroll listener only in the shared landing chrome, update CSS custom state directly, and clean it up on unmount.

## Consequences

Section components do not compete over global scroll state and repeated mounts do not leak listeners.

See [archived source comments](archive/source-comments/0385-landing-scroll-progress-is-isolated-per-page-instance.md).
