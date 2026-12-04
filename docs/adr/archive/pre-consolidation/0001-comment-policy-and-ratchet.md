---
doc-type: archive
status: point-in-time
archived-from: docs/adr/0001-comment-policy-and-ratchet.md
source-status: accepted
source-date: 2026-11-28
source-body-sha256: 47665e338f3de6e7da1122e9a46e2a04f9c788bb0f5ac727ac1700a208813a7b
---

# ADR-0001: Keep prose decisions out of first-party code comments

## Context

The repository accumulated comments that repeated code, described removed implementations, normalized workarounds, or preserved non-obvious decisions inline. Inline decisions were easy to lose during refactors and encouraged implementation-specific explanations to spread.

A blanket comment deletion is unsafe: tool directives carry executable meaning, generated artifacts are owned elsewhere, and some comments contain the only record of a compatibility or product constraint.

## Decision

First-party source and configuration code must not contain prose comments. Authors must express intent through names, types, tests, and ADRs. The comment policy applies to tracked and untracked, non-ignored files in `src/`, `mock/`, `scripts/`, `demo/`, public markup, and first-party configuration.

`scripts/check-comments.mjs` is the comment lint rule and runs through `pnpm lint` and `pnpm verify`. It:

- parses JavaScript/TypeScript syntax so comment-like text in strings, templates, regexes, and JSX text is ignored;
- extracts CSS, HTML/SVG, YAML/TOML, shell, Docker, nginx, and environment/config comments;
- excludes generated OpenAPI/rate-card artifacts, lockfiles, dependencies, build output, and local scratch files;
- exempts only tool-required directives such as shebangs, type/lint suppressions, coverage ignores, source-map directives, syntax directives, and license/generated markers;
- stores reviewed comment fingerprints per file in `.comment-baseline.json`;
- rejects a fingerprint that is new to its file or exceeds the reviewed duplicate count;
- permits baseline entries to disappear without requiring a baseline edit.

The baseline may shrink. Raising it is allowed only after a complete comment review, never to silence an individual new comment. The `/delete-comment` skill owns the repeatable review workflow.

When an inline comment is classified as a Decision Record, its rationale moves to a local ADR with source references to the pre-cleanup commit. When it is classified as an Excuse, the comment is removed and the still-existing hack receives a remediation issue. Tautologies and stale comments are simply removed.

## Consequences

- New prose comments fail lint before they reach the repository.
- Non-obvious decisions remain discoverable without coupling documentation to implementation line numbers.
- Existing tool suppressions remain visible and reviewable as directives rather than prose.
- Comment fingerprints add a small machine-maintained baseline; an exact-content ratchet was chosen over a count-only ratchet so replacing one comment with another cannot hide debt.
- The initial cleanup removes comment-only lines but does not change runtime behavior. Any hack exposed by an Excuse is tracked separately rather than fixed opportunistically.

## Initial cleanup follow-ups

The first audit removed 29 Excuse comments and filed one issue per distinct underlying hack:

| Issue | Remediation |
|---|---|
| [#81](https://github.com/wangjingtiankl/InferenceFrontEnd/issues/81) | Surface demo process-cleanup failures |
| [#82](https://github.com/wangjingtiankl/InferenceFrontEnd/issues/82) | Report unexpected demo focus-capture failures |
| [#83](https://github.com/wangjingtiankl/InferenceFrontEnd/issues/83) | Detect bare three-digit CSS colors |
| [#84](https://github.com/wangjingtiankl/InferenceFrontEnd/issues/84) | Add balance-entry kind to OpenAPI |
| [#85](https://github.com/wangjingtiankl/InferenceFrontEnd/issues/85) | Stop silently truncating organization members |
| [#86](https://github.com/wangjingtiankl/InferenceFrontEnd/issues/86) | Remove mock seeded markers at the data source |
| [#87](https://github.com/wangjingtiankl/InferenceFrontEnd/issues/87) | Remove the token-checker-only Playground output wrapper |
| [#88](https://github.com/wangjingtiankl/InferenceFrontEnd/issues/88) | Make expert-mode persistence failures observable |
| [#89](https://github.com/wangjingtiankl/InferenceFrontEnd/issues/89) | Hard-delete deployment rows in mock DELETE |
| [#90](https://github.com/wangjingtiankl/InferenceFrontEnd/issues/90) | Stop pinning demo transitions with future timestamps |
| [#91](https://github.com/wangjingtiankl/InferenceFrontEnd/issues/91) | Enforce org-admin authorization on mock member mutations |
| [#92](https://github.com/wangjingtiankl/InferenceFrontEnd/issues/92) | Derive mock storage charges from storage records |
| [#93](https://github.com/wangjingtiankl/InferenceFrontEnd/issues/93) | Re-admit training-resume spend and GPU capacity |

## Alternatives considered

A count-only baseline is smaller but allows comment substitution. A generic `no-warning-comments` rule cannot distinguish decisions from excuses or implement a per-file reviewed baseline. Keeping decisions inline was rejected because it makes the lint ban incomplete and preserves the coupling this policy removes.
