---
doc-type: archive
status: point-in-time
archived-from: docs/adr/0054-hook-installation-is-optional-outside-git-checkouts.md
source-status: accepted
source-date: 2026-11-28
source-body-sha256: e085aaf4cb68c116052b380637084b7eb2f739c5ab92e8a32f76d6aa9e8aaa7b
---

# Frontend ADR-0054: Hook installation is optional outside git checkouts

## Context

prepare runs in Docker builds that intentionally omit .git and git.

## Decision

Make install-hooks.mjs a successful no-op without git/a checkout while configuring hooks in normal clones.

## Consequences

Container installs do not fail for unavailable hooks; local repos still receive the pre-push gate.

See [archived source comments](archive/source-comments/0054-hook-installation-is-optional-outside-git-checkouts.md).
