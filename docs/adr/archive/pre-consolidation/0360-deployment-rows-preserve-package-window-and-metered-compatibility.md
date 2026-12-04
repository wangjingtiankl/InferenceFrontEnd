---
doc-type: archive
status: point-in-time
archived-from: docs/adr/0360-deployment-rows-preserve-package-window-and-metered-compatibility.md
source-status: accepted
source-date: 2026-11-28
source-body-sha256: 7244edf4ab66de735d6f2040a0dab3025343e42986df658971a89eb83ba0199c
---

# Frontend ADR-0360: Deployment rows preserve package-window and metered compatibility

## Context

Prepaid reserved endpoints remain keepWarm during a package window, while metered rows no longer carry idle-timeout machine facts.

## Decision

Let the package window govern reserved rows and do not invent idle-timeout or machine details for metered rows.

## Consequences

Legacy and current billing modes remain displayable without exposing obsolete machine facts.

See [archived source comments](archive/source-comments/0360-deployment-rows-preserve-package-window-and-metered-compatibility.md).
