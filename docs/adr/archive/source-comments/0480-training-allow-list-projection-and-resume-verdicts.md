---
doc-type: archive
status: point-in-time
archived-from: docs/adr/0480-training-allow-list-projection-and-resume-verdicts.md
source-status: accepted
source-date: 2026-11-28
source-body-sha256: 370638042d089f5600a9b4d04ae9192dffd33aaeab16f5675eaa23995b1428aa
---

# Frontend ADR-0480: Training allow-list projection and resume verdicts

## Context

Training responses expose tenant job declarations and derived status while keeping runner bookkeeping internal.

## Decision

The server accepts lora or qlora even though the wire enum lists more methods. Job responses are allow-list projections: framework, maxSteps, sourceJobId, resumeCount, oom, and progressStep stay internal. The tenant receives derived resume count/limit/resumedFrom. Resume verdict precedence includes OOM, resume limit, and checkpoint availability; OOM is a runner flag, not inferred from error text. Legacy out-of-scope methods remain renderable.

## Consequences

The console cannot depend on hidden runner fields or misclassify recoverability from message text.

## Source comments

Line numbers and verbatim comments refer to the pre-cleanup tree at

`005d5f7ae46e25cffee9bc90bdc0f65b28ff82e5`.

### `mock/contract-training.test.ts:11`, `mock/contract-training.test.ts:12`, `mock/contract-training.test.ts:13`, `mock/contract-training.test.ts:14`, `mock/contract-training.test.ts:15`, `mock/contract-training.test.ts:16`, `mock/contract-training.test.ts:54`, `mock/contract-training.test.ts:55`, `mock/contract-training.test.ts:127`, `mock/contract-training.test.ts:133`, `mock/contract-training.test.ts:153`, `mock/contract-training.test.ts:154`, `mock/contract-training.test.ts:161`, `mock/contract-training.test.ts:162`, `mock/contract-training.test.ts:179`, `mock/contract-training.test.ts:180`, `mock/contract-training.test.ts:181`, `mock/contract-training.test.ts:200`

```text
// The second half of the face: the job view is an ALLOW-LIST projection, so the
// runner bookkeeping (`resumeCount`, `oom`, `progressStep`, `spec.framework`…)
// stays in the row and the tenant gets the DERIVED `resume` pair instead; and
// the resume route answers with the backend's verdict codes, in its order.
// Both are what src/pages/TrainingDetail.tsx and src/lib/error-taxonomy.ts now
// read, so a drift here makes dev lie about prod.
// The wire enum still lists six methods; the SERVER accepts lora|qlora
// only. The mock used to take any of the six and train, so a client could
/** The row facts the runner keeps for itself. `sourceJobId` is listed because
 *  the console used to read it off the job as if it were wire — it never was;
 *  the continuation ships as `resume.resumedFrom`. */
/** A job parked in `failed`, with whatever row facts the verdict under test
   *  reads. Created per call so the scenarios never share state. */
// The budget the tenant spends ships as ONE derived pair — the console
// shows `count/limit` and asserts no cap of its own (ADR-0076).
// The tenant's spec is its own submission; framework/maxSteps are runner
// bookkeeping and stay in the row.
// The backend's `lastFailureOom` is a flag the runner stamps. A job that
// merely SOUNDS like an OOM in its error text resumes: the console must
// therefore never derive the verdict from the message (it used to).
// Both faults at once: the non-recoverable one is the answer.
```

### `mock/seed/training.ts:73`, `mock/seed/training.ts:74`

```text
// Pre-ADR-0045 history: the form offers lora/qlora only, but past rows may
// carry out-of-scope methods — the list renders their labels verbatim.
```
