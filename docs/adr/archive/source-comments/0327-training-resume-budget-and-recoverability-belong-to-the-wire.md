---
doc-type: archive
status: point-in-time
archived-from: docs/adr/0327-training-resume-budget-and-recoverability-belong-to-the-wire.md
source-status: accepted
source-date: 2026-11-28
source-body-sha256: edfbb6b4295a9a1503cd1b048d6e60d2131eb6af5dc057fea6f5870f2066c8ca
---

# Frontend ADR-0327: Training resume budget and recoverability belong to the wire

## Context

Training detail displays a tenant job projection and invokes shared resume and cancel actions. Older UI code invented resume fields, a cap of three, and recoverability from error text.

## Decision

The required job.resume pair is the exact count and limit admitted by the backend and the only client-side button gate. Recoverability and resource verdicts come from backend error codes, never job.error text, and the tenant view contains job facts and the frozen spec allow-list rather than machine fields or runner bookkeeping. Count translation options use current and max so unrelated count-key analysis does not misclassify them.

## Consequences

The console must assert no cap of its own, must render quota, non-recoverable, limit, and missing-checkpoint refusals through the taxonomy, must not expose hidden training machine data, and must preserve the wire-derived resumedFrom identity without leaking stored source-job fields.

## Source comments

Line numbers and verbatim comments refer to the pre-cleanup tree at

`005d5f7ae46e25cffee9bc90bdc0f65b28ff82e5`.

### `src/pages/training-detail-resume.test.tsx:1`, `src/pages/training-detail-resume.test.tsx:2`, `src/pages/training-detail-resume.test.tsx:3`, `src/pages/training-detail-resume.test.tsx:4`, `src/pages/training-detail-resume.test.tsx:5`, `src/pages/training-detail-resume.test.tsx:7`, `src/pages/training-detail-resume.test.tsx:8`, `src/pages/training-detail-resume.test.tsx:9`, `src/pages/training-detail-resume.test.tsx:10`, `src/pages/training-detail-resume.test.tsx:11`, `src/pages/training-detail-resume.test.tsx:12`, `src/pages/training-detail-resume.test.tsx:13`, `src/pages/training-detail-resume.test.tsx:14`, `src/pages/training-detail-resume.test.tsx:16`, `src/pages/training-detail-resume.test.tsx:17`, `src/pages/training-detail-resume.test.tsx:18`, `src/pages/training-detail-resume.test.tsx:19`, `src/pages/training-detail-resume.test.tsx:73`, `src/pages/training-detail-resume.test.tsx:150`, `src/pages/training-detail-resume.test.tsx:158`, `src/pages/training-detail-resume.test.tsx:159`, `src/pages/training-detail-resume.test.tsx:160`, `src/pages/training-detail-resume.test.tsx:161`, `src/pages/training-detail-resume.test.tsx:177`, `src/pages/training-detail-resume.test.tsx:178`, `src/pages/training-detail-resume.test.tsx:179`, `src/pages/training-detail-resume.test.tsx:214`

```text
// TrainingDetail — the resume budget is the WIRE'S number (ADR-0052 §the
// training face: `trainingResumeView` derives `TrainingJob.resume = {count,
// limit, resumedFrom}`; openapi marks the block required), and the OOM verdict
// is the server's answer to the attempt, not something the page guesses out of
// `job.error`.
// The page used to read `job.sourceJobId`/`job.resumeCount`/`spec.maxResume*`
// — keys that never existed on the job wire (the real stored keys are
// `resumedFromJobId`/`resumeCount`, and ADR-0052 keeps them inside the
// platform) — with a hardcoded cap of 3 and a blanket "not enough resources"
// hint. Those were UI claims with no keeper (ADR-0076). Here they are pinned to
// the contract: the numbers come from `resume`, the disabled state follows the
// published budget, and the resource sentence only appears when the backend
// actually answers 409 NON_RECOVERABLE_FAILURE.
// Rendered through the console's own providers with the training fetchers
// stubbed at the resource seam and i18n marking keys («key»), so an assertion
// names the copy the console picked. Same convention as
// src/pages/deployment-detail-renew.test.tsx.
// The published spec view: the five frozen fields, nothing else.
// The button must not promise the thing the backend will refuse.
// The failure wording LOOKS terminal to a regex, and the page used to
// disable the button on it. Recoverability is the backend's call: it
// answers the attempt with 409 NON_RECOVERABLE_FAILURE, so the only
// client-side gate is the published budget.
// CopyableId truncates on screen and keeps the full id in the title — the
// row's subject is the job this one CONTINUED from, published as
// `resume.resumedFrom` (the stored `resumedFromJobId` never crosses the wire).
// Only the OOM verdict may say anything about resources.
```

### `src/pages/TrainingDetail.tsx:38`, `src/pages/TrainingDetail.tsx:39`, `src/pages/TrainingDetail.tsx:40`, `src/pages/TrainingDetail.tsx:41`, `src/pages/TrainingDetail.tsx:54`, `src/pages/TrainingDetail.tsx:55`, `src/pages/TrainingDetail.tsx:56`, `src/pages/TrainingDetail.tsx:57`, `src/pages/TrainingDetail.tsx:58`, `src/pages/TrainingDetail.tsx:59`, `src/pages/TrainingDetail.tsx:114`, `src/pages/TrainingDetail.tsx:115`, `src/pages/TrainingDetail.tsx:116`, `src/pages/TrainingDetail.tsx:117`, `src/pages/TrainingDetail.tsx:118`, `src/pages/TrainingDetail.tsx:119`, `src/pages/TrainingDetail.tsx:120`, `src/pages/TrainingDetail.tsx:121`, `src/pages/TrainingDetail.tsx:122`, `src/pages/TrainingDetail.tsx:143`, `src/pages/TrainingDetail.tsx:144`, `src/pages/TrainingDetail.tsx:145`, `src/pages/TrainingDetail.tsx:146`, `src/pages/TrainingDetail.tsx:147`, `src/pages/TrainingDetail.tsx:151`, `src/pages/TrainingDetail.tsx:152`, `src/pages/TrainingDetail.tsx:153`, `src/pages/TrainingDetail.tsx:154`, `src/pages/TrainingDetail.tsx:155`, `src/pages/TrainingDetail.tsx:161`, `src/pages/TrainingDetail.tsx:162`, `src/pages/TrainingDetail.tsx:217`, `src/pages/TrainingDetail.tsx:218`, `src/pages/TrainingDetail.tsx:248`, `src/pages/TrainingDetail.tsx:264`

```text
// GET /training/jobs/:id answers `{ job }` (the progress face is
// GET /observability/training/:jobId). The fetcher returns the payload whole
// so the raw viewer below keeps whatever the mock inlines; nothing rendered
// reads a sibling — see src/lib/resources/training.ts.
// cancel/resume run through the shared actions module — same mutations and
// hint classification as the training list: a resume failure renders the
// wire's VERDICT through the error taxonomy (quota / non-recoverable / limit /
// no-checkpoint), never a client-side guess over `job.error`. The resume
// button's own gate is the published budget (job.resume), §6.2. The cancel
// confirm dialog follows JobList's confirmCancelId flow.
// ADR-0052 §the training face: the tenant's wire carries the JOB — the base,
// the dataset, the method, the hyperparameters, and the DERIVED resume budget
// (`TrainingJob.resume`, required in openapi.yaml): the exact pair POST
// /training/jobs/{jobId}/resume admits against and refuses past (409
// RESUME_LIMIT_EXCEEDED). The job row has never carried `sourceJobId` or
// `resumeCount`, and the cap is the backend's config, not a client-side 3 —
// a number the wire does not publish is a number the UI does not own
// (ADR-0076). `spec` is the contract's loose map, widened only for the one
// nested field the frozen spec view really carries.
// The budget is the wire's derived pair (`job.resume`, ADR-0052 §the training
// face), read once and named for what the console does with it. Destructured
// rather than spelled `job.resume.count` inside the `t()` options below:
// `src/i18n/count-keys.test.ts` treats any bare `count` token in a translation
// call as a count-driven key, and this key's numbers are `current`/`max`.
// The button's gate is the wire pair alone. Whether a failure can be resumed
// at all is the backend's verdict, not a guess read out of `job.error`: an
// OOM answers the attempt with 409 training-lifecycle.NON_RECOVERABLE_FAILURE
// and the error taxonomy turns that code into the "not enough resources"
// copy (and 409 RESUME_LIMIT_EXCEEDED / 404 CHECKPOINT_NOT_FOUND into theirs).
// Hyperparameters ride the frozen spec view (`spec.hyperparameters`) or the
// job row's own field — nowhere the contract does not already say.
// Layout widens to 1650 at 2xl while BlueprintShell caps at 1280 — stretch the
// shell at 2xl so the content column doesn't leave a dead band on the right.
/* actions — 取消是危险动作，只走 ConfirmDialog；可取消窗口与列表行一致 */
/* stage — lifecycle first: for an active job the progress/stage area is the
            headline, so it renders ahead of the ID metadata card */
```
