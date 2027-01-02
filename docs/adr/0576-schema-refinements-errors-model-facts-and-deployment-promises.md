---
status: accepted
date: 2026-12-04
consolidates:
  - "0157"
  - "0158"
  - "0159"
  - "0160"
  - "0161"
  - "0162"
---

# Frontend ADR-0576: Schema refinements, errors, model facts, and deployment promises

## Context

This domain record consolidates ADR-0157 through ADR-0162. The originals were extracted from source comments on 2026-11-28. Full pre-consolidation bodies and extracted source-comment appendices were removed from the working tree and remain in git history.

## Decision

- **ADR-0157 — Hand refinements are limited to known schema looseness.** Keep a hand-written shape only where the generated schema is structurally looser than the console or omits an established wire fact, and document each divergence.
- **ADR-0158 — ApiError uses a flattened envelope.** Flatten code, message, and details after unwrapping; take status from HTTP and keep details unknown.
- **ADR-0159 — Detection results are required where the UI dereferences them.** Require family and confidence, preserve the wire null union, and leave genuinely optional detection metadata optional.
- **ADR-0160 — Model versions carry required detection and lineage facts.** Require the detection and lineage fields used by the console while aliasing the provenance fields now present in the spec.
- **ADR-0161 — Model provenance has explicit wire semantics.** Preserve nullable lineage for plain uploads, default provenance to upload, and encode hub identity as repoId@revision.
- **ADR-0162 — Reserved deployment stores the purchased usage promise.** Represent token and speech arms by field presence, with no explicit kind flag and no context axis for speech.

## Consequences

- **ADR-0157:** The console can type real wire guarantees without silently inventing fields or editing generated OpenAPI artifacts.
- **ADR-0158:** All error consumers receive one stable shape while the classifier retains ownership of wire dialects.
- **ADR-0159:** Confidence rendering cannot receive undefined from a response the UI assumes has been detected.
- **ADR-0160:** Version tables can render inherited detection and lineage without unchecked optional reads.
- **ADR-0161:** The UI can distinguish imported and uploaded versions without guessing from absent fields.
- **ADR-0162:** The row and quote use the same arm discrimination and cannot invent a speech context requirement.

