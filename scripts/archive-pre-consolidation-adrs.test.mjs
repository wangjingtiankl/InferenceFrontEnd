import { describe, it } from 'node:test'
import assert from 'node:assert/strict'
import { archiveText, sha256 } from './archive-pre-consolidation-adrs.mjs'

const adr = `---
status: accepted
date: 2026-11-28
---

# Frontend ADR-0001: Example

## Context

Keep the original body recoverable.

## Decision

Consolidate only after archiving.

## Consequences

History remains reviewable.
`

describe('pre-consolidation ADR archive', () => {
  it('preserves the original body hash and source metadata', () => {
    const archived = archiveText('0001-example.md', adr)
    assert.match(archived, /archived-from: docs\/adr\/0001-example\.md/)
    assert.match(archived, /source-status: accepted/)
    assert.match(archived, /source-date: 2026-11-28/)
    const frontmatter = archived.match(/^---\r?\n[\s\S]*?\r?\n---\r?\n?/)[0]
    const body = archived.slice(frontmatter.length)
    assert.equal(sha256(body), sha256(adr.split(/^---\r?\n[\s\S]*?\r?\n---\r?\n?/)[1]))
  })
})
