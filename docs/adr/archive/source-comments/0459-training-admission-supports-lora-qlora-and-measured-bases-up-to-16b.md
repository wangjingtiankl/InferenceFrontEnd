---
doc-type: archive
status: point-in-time
archived-from: docs/adr/0459-training-admission-supports-lora-qlora-and-measured-bases-up-to-16b.md
source-status: accepted
source-date: 2026-11-28
source-body-sha256: d50b5ba6cdede0b962f5aaa0f8d2335b2edd4855c730aee1ce5f765cda7c5303
---

# Frontend ADR-0459: Training admission supports LoRA/QLoRA and measured bases up to 16B

## Context

training constants, useJobForm, and tests define picker order and trainable base admission.

## Decision

Offer LoRA then QLoRA in the current picker while tolerating older methods in historical rows. Treat parameterCount as billions and require a positive measured value no greater than 16B; hide undetected bases rather than guessing VRAM.

## Consequences

The form does not invent hardware capability, unsupported methods are not offered, and old jobs remain renderable.

## Source comments

Line numbers and verbatim comments refer to the pre-cleanup tree at

`005d5f7ae46e25cffee9bc90bdc0f65b28ff82e5`.

### `src/pages/training/constants.ts:3`, `src/pages/training/constants.ts:4`, `src/pages/training/constants.ts:7`, `src/pages/training/constants.ts:12`

```text
// ADR-0045 decision 8: training is LoRA/QLoRA only — the picker's whole list.
// History rows may still carry sft/dpo/full_ft/ppo (training.methods.* stays).
/** Wire parameterCount is in BILLIONS (openapi example `7` = 7B; detection
 *  derives it from the checkpoint's own tensor shapes). ADR-0071: trainable
 *  bases are ≤16B — the bound the 48G card's LoRA/bf16 fit derives. */
/** ADR-0045 base admission: detection must exist and state a positive param
 *  count — missing detection hides the version rather than guessing VRAM. */
```

### `src/pages/training/useJobForm.test.tsx:1`, `src/pages/training/useJobForm.test.tsx:2`, `src/pages/training/useJobForm.test.tsx:3`, `src/pages/training/useJobForm.test.tsx:4`

```text
// useJobForm — ADR-0045 training-scope narrowing: the method picker offers
// LoRA/QLoRA only (lora default), and base-version options admit only
// `available` versions whose detection states a parameterCount ≤16 (wire unit
// is BILLIONS — a 16.5B base hides, a hub-imported detected base selects).
```

### `src/pages/training/useJobForm.ts:21`, `src/pages/training/useJobForm.ts:65`, `src/pages/training/useJobForm.ts:66`, `src/pages/training/useJobForm.ts:67`, `src/pages/training/useJobForm.ts:68`, `src/pages/training/useJobForm.ts:69`

```text
// ADR-0045: the picker offers LoRA/QLoRA only — lora is the default method.
// ADR-0045 base admission, bound ADR-0071: available AND detected ≤16B —
// missing detection
// hides the version (never guess). availableVersionCount keeps the raw
// available count so the form can distinguish "no versions at all" from
// "versions exist but none in training scope".
```
