---
doc-type: archive
status: point-in-time
archived-from: docs/adr/0378-evaluation-deep-links-only-advance-wizard-state.md
source-status: accepted
source-date: 2026-11-28
source-body-sha256: 87b309798bc4a9025aaecd4fc69981c52f3c630d1be78450e4acb5160caaac82
---

# Frontend ADR-0378: Evaluation deep links only advance wizard state

## Context

useEvalCreate synchronizes a URL step with the local evaluation wizard.

## Decision

Apply a deep-linked step only as a forward transition; never let an older URL value move the form backward and erase entered data.

## Consequences

Back/forward navigation and stale links cannot silently reset later steps.

See [archived source comments](archive/source-comments/0378-evaluation-deep-links-only-advance-wizard-state.md).
