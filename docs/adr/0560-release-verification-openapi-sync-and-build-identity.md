---
status: accepted
date: 2026-12-04
consolidates:
  - "0061"
  - "0062"
  - "0063"
  - "0064"
  - "0065"
  - "0066"
---

# Frontend ADR-0560: Release verification, OpenAPI sync, and build identity

## Context

This domain record consolidates ADR-0061 through ADR-0066. The originals were extracted from source comments on 2026-11-28. Full pre-consolidation bodies and extracted source-comment appendices were removed from the working tree and remain in git history.

## Decision

- **ADR-0061 — Release only a clean HEAD build.** Require a clean working tree and build current HEAD before release.
- **ADR-0062 — Verification runs again at release time.** Run verification again immediately before building a release.
- **ADR-0063 — Dry run and apply share one cutover implementation.** Use the same cut() implementation for printed plans and real execution.
- **ADR-0064 — Live release verification.** Verify live version identity and readiness after cutover.
- **ADR-0065 — OpenAPI synchronization and public filtering.** Mirror backend bytes to root, filter public YAML/JSON to /api/v1/*, /health, /ready, bearer auth and transitive components, preserve order, place schemes under components, and compare regenerated artifacts in check mode.
- **ADR-0066 — Observable build identity across release surfaces.** Pass SOURCE_COMMIT into the build and reuse it for version.json, footer and client-event reports; fall back to git HEAD locally and verify identity plus absence of mock keys before release.

## Consequences

- **ADR-0061:** Uncommitted or divergent work cannot be silently shipped.
- **ADR-0062:** Releases cannot rely only on earlier checks; failures stop before artifacts are produced.
- **ADR-0063:** Preview cannot diverge from execution; safety fixes apply to both modes in one place.
- **ADR-0064:** Tag/restart mistakes or unhealthy upstreams fail the release instead of going unnoticed.
- **ADR-0065:** Backend changes flow through one regeneration path; manual edits drift and check mode needs the backend or BACKEND_ROOT.
- **ADR-0066:** Runtime and telemetry identify one commit; inconsistent SOURCE_COMMIT breaks traceability, and dry runs must not validate stale dist as the new build.

