---
doc-type: archive
status: point-in-time
archived-from: docs/adr/0529-version-registration-is-lora-adapter-only-and-inherits-base-detection-facts.md
source-status: accepted
source-date: 2026-11-28
source-body-sha256: 420864c1de7b8440bcfc87f1cf065a588b104b2ca596ed0d649569176149b275
---

# Frontend ADR-0529: Version registration is LoRA-adapter-only and inherits base detection facts

## Context

Session registration accepts adapters, not arbitrary weights; operator escape hatch is retired.

## Decision

Only blobs + fine_tune + parentVersionId is legal; manifest is server-assembled and unknown blob means upload never completed. Adapter needs available detected same-model parent and inherits detection verbatim, keeping base detectedAt. Synchronous detection makes born version available.

## Consequences

Unsupported bodies are refused and adapter facts reflect the base, not a new measurement.

## Source comments

Line numbers and verbatim comments refer to the pre-cleanup tree at

`005d5f7ae46e25cffee9bc90bdc0f65b28ff82e5`.

### `mock/handlers/registry/models.ts:123`, `mock/handlers/registry/models.ts:124`, `mock/handlers/registry/models.ts:125`, `mock/handlers/registry/models.ts:126`, `mock/handlers/registry/models.ts:127`, `mock/handlers/registry/models.ts:128`, `mock/handlers/registry/models.ts:147`, `mock/handlers/registry/models.ts:148`, `mock/handlers/registry/models.ts:164`, `mock/handlers/registry/models.ts:165`, `mock/handlers/registry/models.ts:166`, `mock/handlers/registry/models.ts:167`, `mock/handlers/registry/models.ts:168`, `mock/handlers/registry/models.ts:169`, `mock/handlers/registry/models.ts:170`, `mock/handlers/registry/models.ts:183`, `mock/handlers/registry/models.ts:184`, `mock/handlers/registry/models.ts:195`, `mock/handlers/registry/models.ts:196`

```text
// ADR-0051: the ONLY version shape a session may register is a LoRA
// adapter — { blobs, lineageType:'fine_tune', parentVersionId } — with the
// manifest assembled server-side. A weight body (a manifestUri-only body,
// or lineageType upload/absent) is a schema 400 for EVERY session: the
// backend retired the operator escape hatch together with the shape it
// gated, so there is no second legal body to accept here.
// Mirror backend semantics: the manifest is assembled from storage —
// an unknown blob means the upload flow's PUT/complete leg never ran.
// ADR-0045 adapter path (mirrors backend T1): fine_tune versions are BYO
// LoRA adapters — they require an available, detected parent of THIS
// model and inherit its detectionResult verbatim (adapter manifests hold
// only safetensors, detection cannot run on them). The manifest/upload
// machinery itself stays — operator-only on the real backend.
// An adapter version inherits its base's detection verbatim (detection
// cannot run on an adapter manifest) — the backend's ADR-0045 rule.
// Detection runs synchronously (composition with detectionDeps): version is
// born `available` with detectionResult filled, per the real module.
// The inherited fact keeps the BASE's date (the backend's rule: a copy never
// stamps the copy time).
```
