---
doc-type: archive
status: point-in-time
archived-from: docs/adr/0202-reserved-declarations-have-token-and-speech-arms.md
source-status: accepted
source-date: 2026-11-28
source-body-sha256: 95617595c4f0a04686bdc2efe4b9819896600f71e9286f7ab211ca8a5a4888dc
---

# Frontend ADR-0202: Reserved declarations have token and speech arms

## Context

ReservedLlmDeclaration, ReservedSpeechDeclaration, and ReservedDeclarationInput define the buyer-facing usage contract.

## Decision

Let the model version determine the arm, use speedTps plus context for tokens and speedRtf without context for speech, and treat field presence rather than a kind flag as the discriminant.

## Consequences

Callers cannot submit a context axis for speech or accidentally select an arm that disagrees with the version.

See [archived source comments](archive/source-comments/0202-reserved-declarations-have-token-and-speech-arms.md).
