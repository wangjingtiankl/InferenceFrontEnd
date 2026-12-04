---
doc-type: archive
status: point-in-time
archived-from: docs/adr/0450-training-wizard-blocks-advancement-until-required-choices-are-valid.md
source-status: accepted
source-date: 2026-11-28
source-body-sha256: 5cdd7d20c515a46c677c537a4d5f8f2f74446bb95066a8b5550f307536bf39a2
---

# Frontend ADR-0450: Training wizard blocks advancement until required choices are valid

## Context

JobForm advances through base model, version, and dataset steps.

## Decision

Require a valid selection before advancing a step and keep step validation independent from submit-time mutation errors.

## Consequences

Users cannot skip required inputs and fixing a step does not clear unrelated server errors.

See [archived source comments](archive/source-comments/0450-training-wizard-blocks-advancement-until-required-choices-are-valid.md).
