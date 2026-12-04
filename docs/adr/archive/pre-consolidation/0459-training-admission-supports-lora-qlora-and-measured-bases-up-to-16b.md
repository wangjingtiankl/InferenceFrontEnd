---
doc-type: archive
status: point-in-time
archived-from: docs/adr/0459-training-admission-supports-lora-qlora-and-measured-bases-up-to-16b.md
source-status: accepted
source-date: 2026-11-28
source-body-sha256: da8a5a62cde69923b2d229bdff7364f3e3e2dcedefb9708bce68697408aa3db8
---

# Frontend ADR-0459: Training admission supports LoRA/QLoRA and measured bases up to 16B

## Context

training constants, useJobForm, and tests define picker order and trainable base admission.

## Decision

Offer LoRA then QLoRA in the current picker while tolerating older methods in historical rows. Treat parameterCount as billions and require a positive measured value no greater than 16B; hide undetected bases rather than guessing VRAM.

## Consequences

The form does not invent hardware capability, unsupported methods are not offered, and old jobs remain renderable.

See [archived source comments](archive/source-comments/0459-training-admission-supports-lora-qlora-and-measured-bases-up-to-16b.md).
