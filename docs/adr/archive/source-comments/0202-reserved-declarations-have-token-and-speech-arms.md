---
doc-type: archive
status: point-in-time
archived-from: docs/adr/0202-reserved-declarations-have-token-and-speech-arms.md
source-status: accepted
source-date: 2026-11-28
source-body-sha256: 456969d5b7c4a1b760612a5de12a5d611a94c299e82728a7a8e208146c8194cf
---

# Frontend ADR-0202: Reserved declarations have token and speech arms

## Context

ReservedLlmDeclaration, ReservedSpeechDeclaration, and ReservedDeclarationInput define the buyer-facing usage contract.

## Decision

Let the model version determine the arm, use speedTps plus context for tokens and speedRtf without context for speech, and treat field presence rather than a kind flag as the discriminant.

## Consequences

Callers cannot submit a context axis for speech or accidentally select an arm that disagrees with the version.

## Source comments

Line numbers and verbatim comments refer to the pre-cleanup tree at

`005d5f7ae46e25cffee9bc90bdc0f65b28ff82e5`.

### `src/lib/resources/reservedEndpoints.ts:35`, `src/lib/resources/reservedEndpoints.ts:41`, `src/lib/resources/reservedEndpoints.ts:49`, `src/lib/resources/reservedEndpoints.ts:62`

```text
/** The token arm's declaration (ADR-0052). The model names its own size bucket
 *  and its own native window; neither is an input — and the served arithmetic
 *  is the platform's choice (ADR-0052 decision 6), never the buyer's. */
/** Tokens per second promised to ONE stream. */
/** The speech arm's declaration (ADR-0084). A speech request is a clip, not a
 *  growing prompt: the promise is real-time factor per stream and there is no
 *  context axis — a `contextLength` on this body is a caller bug, not a
 *  declaration. The arm is the VERSION's fact, never the request's. */
/** What a buyer states — the arm follows the version's own family (ADR-0084).
 *  The wire carries no `declarationKind`: `speedRtf` versus `speedTps` is the
 *  discriminant, and the console reads the arm off the MENU the same way. */
```
