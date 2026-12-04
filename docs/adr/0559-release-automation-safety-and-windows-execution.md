---
status: accepted
date: 2026-12-04
consolidates:
  - "0055"
  - "0056"
  - "0057"
  - "0058"
  - "0059"
  - "0060"
---

# Frontend ADR-0559: Release automation safety and Windows execution

## Context

This domain record consolidates ADR-0055 through ADR-0060. The originals were extracted from source comments on 2026-11-28; their full bodies remain in the pre-consolidation archive, and source-comment appendices remain in the separate source-comment archive.

## Decision

- **ADR-0055 — Release automation addresses invisible production drift.** Provide one explicit, attributable release command instead of an undocumented manual sequence.
- **ADR-0056 — Release dry run is the safe default.** Print exact operations by default and require --apply for real mutation.
- **ADR-0057 — Clear old console chunks before image copy.** Run rm -rf /console/* before copying new dist into the caddy layer.
- **ADR-0058 — Console cutover does not rebuild backend dependencies.** Recreate only caddy with docker compose up -d --no-deps caddy and leave backend images/config, remote .env and Caddyfile unchanged.
- **ADR-0059 — Production flags are centralized in release code.** Keep the prod build flag list in source-controlled release code.
- **ADR-0060 — Windows command execution boundaries.** Use shell only for Windows pnpm and never for ssh, scp or curl.

## Consequences

- **ADR-0055:** Future releases have a repeatable path tied to a verified build rather than an unknown latest image. See [archived source comments](archive/source-comments/0055-release-automation-addresses-invisible-production-drift.md).
- **ADR-0056:** Operators can review first; printed plans must stay faithful to apply behavior. See [archived source comments](archive/source-comments/0056-release-dry-run-is-the-safe-default.md).
- **ADR-0057:** Each release contains only current chunks; skipping cleanup reintroduces stale code and misleading scans. See [archived source comments](archive/source-comments/0057-clear-old-console-chunks-before-image-copy.md).
- **ADR-0058:** Blast radius stays on console artifacts; omitted --no-deps can unexpectedly restart dependencies. See [archived source comments](archive/source-comments/0058-console-cutover-does-not-rebuild-backend-dependencies.md).
- **ADR-0059:** Every production flag has an owner; one-off overrides should not become de facto configuration. See [archived source comments](archive/source-comments/0059-production-flags-are-centralized-in-release-code.md).
- **ADR-0060:** This avoids ENOENT/.cmd failures without corrupting remote quotes; launching changes must preserve the split. See [archived source comments](archive/source-comments/0060-windows-command-execution-boundaries.md).

## Sources

- [ADR-0055 — Release automation addresses invisible production drift](archive/pre-consolidation/0055-release-automation-addresses-invisible-production-drift.md)
- [ADR-0056 — Release dry run is the safe default](archive/pre-consolidation/0056-release-dry-run-is-the-safe-default.md)
- [ADR-0057 — Clear old console chunks before image copy](archive/pre-consolidation/0057-clear-old-console-chunks-before-image-copy.md)
- [ADR-0058 — Console cutover does not rebuild backend dependencies](archive/pre-consolidation/0058-console-cutover-does-not-rebuild-backend-dependencies.md)
- [ADR-0059 — Production flags are centralized in release code](archive/pre-consolidation/0059-production-flags-are-centralized-in-release-code.md)
- [ADR-0060 — Windows command execution boundaries](archive/pre-consolidation/0060-windows-command-execution-boundaries.md)
