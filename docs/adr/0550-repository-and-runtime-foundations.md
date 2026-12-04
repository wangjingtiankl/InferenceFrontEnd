---
status: accepted
date: 2026-12-04
consolidates:
  - "0001"
  - "0002"
  - "0003"
  - "0004"
  - "0005"
  - "0006"
---

# Frontend ADR-0550: Repository and runtime foundations

## Context

This domain record consolidates ADR-0001 through ADR-0006. The originals were extracted from source comments on 2026-11-28; their full bodies remain in the pre-consolidation archive, and source-comment appendices remain in the separate source-comment archive.

## Decision

- **ADR-0001 — Keep prose decisions out of first-party code comments.** First-party source and configuration code must not contain prose comments. Authors must express intent through names, types, tests, and ADRs. The comment policy applies to tracked and untracked, non-ignored files in `src/`, `mock/`, `scripts/`, `demo/`, public markup, and first-party configuration. `scripts/check-comments.mjs` is the comment lint rule and runs through `pnpm lint` and `pnpm verify`. It: - parses JavaScript/TypeScript syntax so comment-like text in strings, templates, regexes, and JSX text is ignored; - extracts CSS, HTML/SVG, YAML/TOML, shell, Docker, nginx, and environment/config comments; - excludes generated OpenAPI/rate-card artifacts, lockfiles, dependencies, build output, and local scratch files; - exempts only tool-required directives such as shebangs, type/lint suppressions, coverage ignores, source-map directives, syntax directives, and license/generated markers; - stores reviewed comment fingerprints per file in `.comment-baseline.json`; - rejects a fingerprint that is new to its file or exceeds the reviewed duplicate count; - permits baseline entries to disappear without requiring a baseline edit. The baseline may shrink. Raising it is allowed only after a complete comment review, never to silence an individual new comment. The `/delete-comment` skill owns the repeatable review workflow. When an inline comment is classified as a Decision Record, its rationale moves to a local ADR with source references to the pre-cleanup commit. When it is classified as an Excuse, the comment is removed and the still-existing hack receives a remediation issue. Tautologies and stale comments are simply removed.
- **ADR-0002 — Deterministic agent toolchain pins.** Pin Node 22 and pnpm 11 in .agent/mise.toml for agent workers.
- **ADR-0003 — Standalone demo project boundary.** Exclude demo/ from the root Docker context and sever upward pnpm workspace lookup with a demo workspace marker.
- **ADR-0004 — API origin and transport prefix contract.** Use an empty VITE_API_BASE for same-origin proxying; a separate API origin requires credentialed CORS.
- **ADR-0005 — Mock runtime state and demo credentials.** Use VITE_MOCK=true, expect state to reset on dev-server restart, and use the seeded account/key only for mock or demo work.
- **ADR-0006 — Closed-auth UI flag is build-time state.** Bake the flag into the client, hide the relevant entries, render maintenance notices, and leave existing sessions alone.

## Consequences

- **ADR-0001:** - New prose comments fail lint before they reach the repository. - Non-obvious decisions remain discoverable without coupling documentation to implementation line numbers. - Existing tool suppressions remain visible and reviewable as directives rather than prose. - Comment fingerprints add a small machine-maintained baseline; an exact-content ratchet was chosen over a count-only ratchet so replacing one comment with another cannot hide debt. - The initial cleanup removes comment-only lines but does not change runtime behavior. Any hack exposed by an Excuse is tracked separately rather than fixed opportunistically.
- **ADR-0002:** Changing the pin is an explicit toolchain decision and must be checked against Docker and pnpm policy. See [archived source comments](archive/source-comments/0002-deterministic-agent-toolchain-pins.md).
- **ADR-0003:** Root production installs stay isolated; demo commands must run from demo/ and retain the marker and lockfile. See [archived source comments](archive/source-comments/0003-standalone-demo-project-boundary.md).
- **ADR-0004:** Including /api doubles the path; split origins must keep cookie credentials and CORS aligned. See [archived source comments](archive/source-comments/0004-api-origin-and-transport-prefix-contract.md).
- **ADR-0005:** Mock mutations are not durable and demo credentials are not production credentials. See [archived source comments](archive/source-comments/0005-mock-runtime-state-and-demo-credentials.md).
- **ADR-0006:** The flag does not secure the API; changes require a rebuild and backend authorization remains authoritative. See [archived source comments](archive/source-comments/0006-closed-auth-ui-flag-is-build-time-state.md).

## Sources

- [ADR-0001 — Keep prose decisions out of first-party code comments](archive/pre-consolidation/0001-comment-policy-and-ratchet.md)
- [ADR-0002 — Deterministic agent toolchain pins](archive/pre-consolidation/0002-deterministic-agent-toolchain-pins.md)
- [ADR-0003 — Standalone demo project boundary](archive/pre-consolidation/0003-standalone-demo-project-boundary.md)
- [ADR-0004 — API origin and transport prefix contract](archive/pre-consolidation/0004-api-origin-and-transport-prefix-contract.md)
- [ADR-0005 — Mock runtime state and demo credentials](archive/pre-consolidation/0005-mock-runtime-state-and-demo-credentials.md)
- [ADR-0006 — Closed-auth UI flag is build-time state](archive/pre-consolidation/0006-closed-auth-ui-flag-is-build-time-state.md)
