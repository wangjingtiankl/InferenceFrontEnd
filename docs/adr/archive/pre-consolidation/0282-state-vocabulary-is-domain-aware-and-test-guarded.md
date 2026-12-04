---
doc-type: archive
status: point-in-time
archived-from: docs/adr/0282-state-vocabulary-is-domain-aware-and-test-guarded.md
source-status: accepted
source-date: 2026-11-28
source-body-sha256: 3ed733f53b03eb8bc0da4a4d704735324058f21649de1e63bfcae03c3f7072f4
---

# Frontend ADR-0282: State vocabulary is domain-aware and test-guarded

## Context

Deployment and training share words such as failed and provisioning but need different meaning.

## Decision

Keep STATE_CONFIG canonical, resolve ambiguous states by domain, preserve training_hold warning and cancellation neutrality, and guard enum/config/locale alignment.

## Consequences

New wire states cannot silently fall back to raw tokens or gray badges, and training work never wears deployment wording.

See [archived source comments](archive/source-comments/0282-state-vocabulary-is-domain-aware-and-test-guarded.md).
