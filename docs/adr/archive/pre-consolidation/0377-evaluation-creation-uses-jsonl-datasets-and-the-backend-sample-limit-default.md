---
doc-type: archive
status: point-in-time
archived-from: docs/adr/0377-evaluation-creation-uses-jsonl-datasets-and-the-backend-sample-limit-default.md
source-status: accepted
source-date: 2026-11-28
source-body-sha256: 1314bc5fef8b161bb905a6a844886ec703ef0c99d14c6d876ffb5f0e8d1cc63f
---

# Frontend ADR-0377: Evaluation creation uses JSONL datasets and the backend sample-limit default

## Context

EvalCreatePanel and useEvalCreate submit an evaluation job and build its dataset controls.

## Decision

Accept JSONL datasets only. Omit a blank positive sample limit so the backend default maxExamples of 200 applies instead of sending a guessed value.

## Consequences

Wire requests match the backend contract, users see the effective default, and malformed non-JSONL sources cannot be submitted.

See [archived source comments](archive/source-comments/0377-evaluation-creation-uses-jsonl-datasets-and-the-backend-sample-limit-default.md).
