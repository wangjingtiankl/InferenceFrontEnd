---
doc-type: archive
status: point-in-time
archived-from: docs/adr/0083-native-control-theming-and-clipping-contract.md
source-status: accepted
source-date: 2026-11-28
source-body-sha256: 64350b94e790d7511568bacd91cf2c7042920b7477941ac356a942f2a9a8089e
---

# Frontend ADR-0083: Native control theming and clipping contract

## Context

Native select/file controls clash with themes and intrinsic line boxes can clip at the shared input height.

## Decision

Use appearance:none and token gradients for select arrows, theme file-selector-button surfaces, and tune line height to Input h-10/py-2.

## Consequences

Input sizing or token changes require rechecking native control clipping and contrast.

See [archived source comments](archive/source-comments/0083-native-control-theming-and-clipping-contract.md).
