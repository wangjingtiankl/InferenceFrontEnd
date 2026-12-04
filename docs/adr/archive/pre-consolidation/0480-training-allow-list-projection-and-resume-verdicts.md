---
doc-type: archive
status: point-in-time
archived-from: docs/adr/0480-training-allow-list-projection-and-resume-verdicts.md
source-status: accepted
source-date: 2026-11-28
source-body-sha256: a803ec0d4a74870dfd5cf68f38d84c8d6ec6d819e9577fe75b98631c596a6c00
---

# Frontend ADR-0480: Training allow-list projection and resume verdicts

## Context

Training responses expose tenant job declarations and derived status while keeping runner bookkeeping internal.

## Decision

The server accepts lora or qlora even though the wire enum lists more methods. Job responses are allow-list projections: framework, maxSteps, sourceJobId, resumeCount, oom, and progressStep stay internal. The tenant receives derived resume count/limit/resumedFrom. Resume verdict precedence includes OOM, resume limit, and checkpoint availability; OOM is a runner flag, not inferred from error text. Legacy out-of-scope methods remain renderable.

## Consequences

The console cannot depend on hidden runner fields or misclassify recoverability from message text.

See [archived source comments](archive/source-comments/0480-training-allow-list-projection-and-resume-verdicts.md).
