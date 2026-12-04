---
doc-type: archive
status: point-in-time
archived-from: docs/adr/0289-native-button-semantics-define-keyboard-and-double-submit-safety.md
source-status: accepted
source-date: 2026-11-28
source-body-sha256: b3ea02ebdaad0f791c19d917c22bab5b414e96ec20b270fd56e23745cf8c4172
---

# Frontend ADR-0289: Native button semantics define keyboard and double-submit safety

## Context

The confirmation button must support keyboard users and prevent repeated destructive requests.

## Decision

Use a native submit button for Enter, Space, and assistive semantics, and disable it whenever the gate is incomplete or a mutation is pending.

## Consequences

Keyboard operation matches platform behavior and the backend receives one submission.

See [archived source comments](archive/source-comments/0289-native-button-semantics-define-keyboard-and-double-submit-safety.md).
