---
doc-type: archive
status: point-in-time
archived-from: docs/adr/0529-version-registration-is-lora-adapter-only-and-inherits-base-detection-facts.md
source-status: accepted
source-date: 2026-11-28
source-body-sha256: 9369f3e4dab149b1eebb8518f0a09163fa2798a96ba774510f018f9502b9e857
---

# Frontend ADR-0529: Version registration is LoRA-adapter-only and inherits base detection facts

## Context

Session registration accepts adapters, not arbitrary weights; operator escape hatch is retired.

## Decision

Only blobs + fine_tune + parentVersionId is legal; manifest is server-assembled and unknown blob means upload never completed. Adapter needs available detected same-model parent and inherits detection verbatim, keeping base detectedAt. Synchronous detection makes born version available.

## Consequences

Unsupported bodies are refused and adapter facts reflect the base, not a new measurement.

See [archived source comments](archive/source-comments/0529-version-registration-is-lora-adapter-only-and-inherits-base-detection-facts.md).
