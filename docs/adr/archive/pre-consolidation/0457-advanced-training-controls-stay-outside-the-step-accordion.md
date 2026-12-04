---
doc-type: archive
status: point-in-time
archived-from: docs/adr/0457-advanced-training-controls-stay-outside-the-step-accordion.md
source-status: accepted
source-date: 2026-11-28
source-body-sha256: b96162f1128f3251b9581a2fa86df07ab30c3d96885608fa8f655eae24f7846e
---

# Frontend ADR-0457: Advanced training controls stay outside the step accordion

## Context

JobForm places advanced controls and manual-ID/state-filter fallbacks after the step accordion.

## Decision

Keep advanced disclosures outside the accordion so editing a step cannot unmount user-entered advanced state; obsolete machine wording does not change this current layout constraint.

## Consequences

Selections survive step transitions and narrow/mobile form changes.

See [archived source comments](archive/source-comments/0457-advanced-training-controls-stay-outside-the-step-accordion.md).
