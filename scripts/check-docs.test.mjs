import { describe, it } from 'node:test'
import assert from 'node:assert/strict'
import path from 'node:path'
import {
  adrIndexViolations,
  adrViolations,
  agentIndexViolations,
  budgetViolations,
  listMarkdown,
  measureText,
  normalizeWatchPaths,
  relativeDocPath,
  schemaViolations,
  watchPathExistenceViolations,
} from './check-docs.mjs'

const file = (relative) => path.resolve(relative)

describe('active documentation scope', () => {
  it('includes docs/agents and active ADRs only', () => {
    const files = listMarkdown().map(relativeDocPath)
    assert.ok(files.includes('docs/agents/conventions-and-testing.md'))
    assert.ok(files.some((entry) => /^docs\/adr\/\d{4}-.*\.md$/.test(entry)))
    assert.equal(files.some((entry) => entry.startsWith('docs/archive/')), false)
    assert.equal(files.some((entry) => entry.startsWith('docs/adr/archive/')), false)
  })
})

describe('documentation guard primitives', () => {
  it('normalizes watch-path arrays and comma-separated strings', () => {
    assert.deepEqual(normalizeWatchPaths(['src/lib/api.ts', ' src/lib/transport.ts ']), ['src/lib/api.ts', 'src/lib/transport.ts'])
    assert.deepEqual(normalizeWatchPaths('src/lib/api.ts, src/lib/transport.ts'), ['src/lib/api.ts', 'src/lib/transport.ts'])
    assert.deepEqual(normalizeWatchPaths(null), [])
  })

  it('validates existence of non-glob watch-paths only', () => {
    const fm = { 'watch-paths': ['src/lib/**', 'scripts/missing.mjs', 'scripts/exists.mjs'] }
    const violations = watchPathExistenceViolations(fm, (rel) => rel === 'scripts/exists.mjs')
    assert.deepEqual(violations, ['watch-path target not found: scripts/missing.mjs'])
  })

  it('counts UTF-8 bytes rather than JavaScript string length', () => {
    const measured = measureText('环'.repeat(10))
    assert.equal(measured.bytes, 30)
    assert.equal(measured.lines, 1)
  })
})

describe('active document schema', () => {
  it('accepts a minimal current guide without SHA stamps', () => {
    const fm = {
      'doc-type': 'guide',
      status: 'living',
      owner: 'src/lib/api.ts',
      trigger: 'editing transport',
    }
    assert.deepEqual(schemaViolations(file('docs/agents/transport.md'), 'body', fm), [])
  })

  it('names missing required fields', () => {
    const violations = schemaViolations(file('docs/agents/transport.md'), 'body', {})
    assert.equal(violations.length, 4)
    assert.ok(violations.some((entry) => entry.includes('doc-type')))
    assert.ok(violations.some((entry) => entry.includes('status')))
    assert.ok(violations.some((entry) => entry.includes('owner')))
    assert.ok(violations.some((entry) => entry.includes('trigger')))
  })

  it('flags point-in-time documents and hand-written reference indexes', () => {
    const pointInTime = schemaViolations(file('docs/brief.md'), 'body', { 'doc-type': 'change-spec', status: 'point-in-time' })
    assert.ok(pointInTime.some((entry) => entry.includes('git history')))
    const reference = schemaViolations(file('docs/key-files.md'), 'body', { 'doc-type': 'reference-index', status: 'living' })
    assert.ok(reference.some((entry) => entry.includes('generated or removed')))
  })
})

describe('documentation budgets', () => {
  it('enforces the canonical guide byte cap', () => {
    const violations = budgetViolations(file('AGENTS.md'), 'x'.repeat(4097))
    assert.equal(violations.length, 1)
    assert.match(violations[0], /4097 UTF-8 bytes \(max 4096\)/)
  })

  it('enforces scoped guide and ADR limits', () => {
    assert.ok(budgetViolations(file('docs/agents/transport.md'), 'x'.repeat(8193)).length > 0)
    assert.ok(budgetViolations(file('docs/adr/0001-example.md'), `${'x\n'.repeat(121)}`).length > 0)
  })
})

describe('ADR lifecycle and indexes', () => {
  it('requires decision sections and rejects active source appendices', () => {
    const text = ['## Context', '## Decision', '## Consequences', '## Source comments'].join('\n')
    const violations = adrViolations(file('docs/adr/0001-example.md'), text, { status: 'accepted' })
    assert.equal(violations.length, 1)
    assert.match(violations[0], /Source comments appendix/)
  })

  it('requires superseded ADRs to name a replacement', () => {
    const text = ['## Context', '## Decision', '## Consequences'].join('\n')
    const violations = adrViolations(file('docs/adr/0001-example.md'), text, { status: 'superseded' })
    assert.ok(violations.some((entry) => entry.includes('superseded-by')))
  })

  it('finds scoped guides missing from AGENTS.md', () => {
    const violations = agentIndexViolations('Read docs/agents/transport.md.', [file('docs/agents/transport.md'), file('docs/agents/product.md')])
    assert.equal(violations.length, 1)
    assert.match(violations[0].message, /docs\/agents\/product\.md/)
  })

  it('finds missing, duplicate, and dangling ADR index entries', () => {
    const first = file('docs/adr/0001-one.md')
    const duplicate = file('docs/adr/0001-two.md')
    const index = {
      entries: [
        { number: '0001', file: '0001-one.md' },
        { number: '0002', file: '0002-missing.md' },
      ],
    }
    const violations = adrIndexViolations(index, [first, duplicate])
    assert.ok(violations.some((entry) => entry.message.includes('duplicate ADR number 0001')))
    assert.ok(violations.some((entry) => entry.message.includes('missing from docs/adr/index.json')))
    assert.ok(violations.some((entry) => entry.message.includes('missing active file')))
  })
})
