---
doc-type: archive
status: point-in-time
archived-from: docs/adr/0515-training-creation-enforces-method-base-project-and-upstream-constraints.md
source-status: accepted
source-date: 2026-11-28
source-body-sha256: e63952ff67e299138bc67e0a3412de914d40ee546e37697855c522b6cdf50fb9
---

# Frontend ADR-0515: Training creation enforces method, base, project, and upstream constraints

## Context

Submission accepts a job declaration, not machine selection.

## Decision

Only lora/qlora; base <=16e9 params with detection, parameterCount in billions; project gate is 404/409. Unstaged hub bases train directly without pin; only backend reports unreachable upstream. Body card fields are ignored.

## Consequences

Unsupported jobs are refused and hub training follows the no-pin production flow.

See [archived source comments](archive/source-comments/0515-training-creation-enforces-method-base-project-and-upstream-constraints.md).
