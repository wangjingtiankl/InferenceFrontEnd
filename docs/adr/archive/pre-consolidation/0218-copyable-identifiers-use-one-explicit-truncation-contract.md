---
doc-type: archive
status: point-in-time
archived-from: docs/adr/0218-copyable-identifiers-use-one-explicit-truncation-contract.md
source-status: accepted
source-date: 2026-11-28
source-body-sha256: 053f3b8c437d8608833326556490bc5314a12eb51804c6a283587f4220fb906c
---

# Frontend ADR-0218: Copyable identifiers use one explicit truncation contract

## Context

Long deployment, evaluator, and version identifiers must remain recognizable in constrained UI.

## Decision

Use an ellipsis for head truncation, preserve head and tail for middle truncation, and always expose the complete value in the title.

## Consequences

Users can distinguish partial identifiers without mistaking them for complete values.

See [archived source comments](archive/source-comments/0218-copyable-identifiers-use-one-explicit-truncation-contract.md).
