---
doc-type: archive
status: point-in-time
archived-from: docs/adr/0435-playground-mobile-controls-reopen-after-deployment-fetch-failure.md
source-status: accepted
source-date: 2026-11-28
source-body-sha256: 81f2c8464a232ced11eec1d0ea725b640dc72db87841e92245f56aabd29451e5
---

# Frontend ADR-0435: Playground mobile controls reopen after deployment-fetch failure

## Context

ConfigCard hides detailed controls in a mobile disclosure and fetches available deployments.

## Decision

Auto-open mobile controls once per deployment-fetch failure so Retry is reachable. Use React’s render-time reset idiom to open in the same commit while preserving the user’s ability to close the panel.

## Consequences

A failed deployment fetch cannot strand mobile users behind hidden controls, and reopening does not create a permanent forced-open state.

See [archived source comments](archive/source-comments/0435-playground-mobile-controls-reopen-after-deployment-fetch-failure.md).
