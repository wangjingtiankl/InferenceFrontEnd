---
doc-type: archive
status: point-in-time
archived-from: docs/adr/0479-reserved-speech-declaration-arm.md
source-status: accepted
source-date: 2026-11-28
source-body-sha256: 66056924527eee13d77ae26fcf9d45b879c178c6e8109fcd936a567c34096225
---

# Frontend ADR-0479: Reserved speech declaration arm

## Context

The reserved face supports token and speech declarations selected from detected model family.

## Decision

The speech arm uses RTF and concurrency, has no contexts key, and that absence is its wire discriminant. Measured ASR can be quoted; unmeasured TTS returns an empty menu with a speech-shaped refusal. Mixed or wrong-arm bodies are rejected, and counterfactuals never cross arms.

## Consequences

The console can distinguish arms without caller-supplied machine choice and never invents a sale for an unmeasured checkpoint.

See [archived source comments](archive/source-comments/0479-reserved-speech-declaration-arm.md).
