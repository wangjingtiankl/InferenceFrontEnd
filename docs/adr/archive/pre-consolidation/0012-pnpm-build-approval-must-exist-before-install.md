---
doc-type: archive
status: point-in-time
archived-from: docs/adr/0012-pnpm-build-approval-must-exist-before-install.md
source-status: accepted
source-date: 2026-11-28
source-body-sha256: 88b3bf0ca91cc2904d12a4adc527f5511850fb5ce9fbdafe9d214ef14e8cd176
---

# Frontend ADR-0012: pnpm build approval must exist before install

## Context

pnpm 11 enforces allowBuilds during install, and the root workspace file policy approves esbuild.

## Decision

Copy pnpm-workspace.yaml into the builder before pnpm install.

## Consequences

Omitting or reordering the policy file can hard-fail Docker installs; build-script policy changes belong in that file.

See [archived source comments](archive/source-comments/0012-pnpm-build-approval-must-exist-before-install.md).
