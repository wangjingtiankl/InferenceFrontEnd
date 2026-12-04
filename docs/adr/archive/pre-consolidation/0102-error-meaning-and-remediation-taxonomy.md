---
doc-type: archive
status: point-in-time
archived-from: docs/adr/0102-error-meaning-and-remediation-taxonomy.md
source-status: accepted
source-date: 2026-11-28
source-body-sha256: 08934390925056c8cf4be7375fbe73255d3f5c45b47056aadb48d95c8f2f44a5
---

# Frontend ADR-0102: Error meaning and remediation taxonomy

## Context

Many pages must interpret control-plane, gateway, synthetic, and malformed errors consistently without leaking wire codes or asserting facts the backend did not provide.

## Decision

Match exact code leaves with namespace and status disambiguation; use status only for unmapped codes; reserve message heuristics for genuinely codeless failures; require caller-provided translation for scoped copy; preserve legacy compatibility; and give each terminal or actionable failure copy that names its real remedy.

## Consequences

org.NOT_A_MEMBER and USER_NOT_FOUND resolve by the correct subject and status, resume errors do not become false OOM claims, codeless quota/upstream failures remain usable, and malformed inputs degrade safely.

See [archived source comments](archive/source-comments/0102-error-meaning-and-remediation-taxonomy.md).
