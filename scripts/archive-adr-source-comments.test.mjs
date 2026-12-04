import { describe, it } from 'node:test'
import assert from 'node:assert/strict'
import {
  activeText,
  archiveText,
  sha256,
  splitSourceAppendix,
} from './archive-adr-source-comments.mjs'

const adr = [
  '---',
  'status: accepted',
  'date: 2026-11-28',
  '---',
  '',
  '# Frontend ADR-0001: Example',
  '',
  '## Context',
  '',
  'A non-obvious constraint.',
  '',
  '## Decision',
  '',
  'Keep the decision here.',
  '',
  '## Consequences',
  '',
  'The code stays authoritative.',
  '',
  '## Source comments',
  '',
  '### `src/example.ts:1`',
  '',
  '```text',
  '// old comment',
  '```',
  '',
].join('\n')

describe('ADR source-comment archival', () => {
  it('splits a terminal appendix without losing the decision body', () => {
    const parts = splitSourceAppendix(adr)
    assert.ok(parts)
    assert.match(parts.decisionBody, /Keep the decision here/)
    assert.doesNotMatch(parts.decisionBody, /Source comments/)
    assert.match(parts.appendix, /old comment/)
  })

  it('rejects an appendix with later H2 sections', () => {
    const text = adr.replace('```\n', '```\n\n## Later decision\n')
    assert.throws(() => splitSourceAppendix(text), /final H2 section/)
  })

  it('leaves ADRs without source comments untouched', () => {
    assert.equal(splitSourceAppendix(adr.split('## Source comments')[0]), null)
  })

  it('round-trips the original body through the archive and points back from the active ADR', () => {
    const parts = splitSourceAppendix(adr)
    const archived = archiveText('0001-example.md', adr, parts)
    const body = archived.match(/^---\r?\n[\s\S]*?\r?\n---\r?\n?/)[0]
    const restored = archived.slice(body.length)
    assert.equal(sha256(restored), sha256(parts.body))
    const active = activeText('0001-example.md', parts)
    assert.match(active, /archive\/source-comments\/0001-example\.md/)
    assert.doesNotMatch(active, /old comment/)
  })
})
