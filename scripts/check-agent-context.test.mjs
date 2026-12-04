import { describe, it } from 'node:test'
import assert from 'node:assert/strict'
import { budgetViolations, measureContext, pointerViolations } from './check-agent-context.mjs'

describe('agent context budget', () => {
  it('accepts a canonical guide inside the line and UTF-8 byte caps', () => {
    const text = `${'x'.repeat(100)}\n`.repeat(20)
    assert.deepEqual(measureContext(text), { lines: 20, bytes: Buffer.byteLength(text, 'utf8') })
    assert.deepEqual(budgetViolations('AGENTS.md', text), [])
  })

  it('rejects line bloat with the approved scoped-doc fix', () => {
    const text = Array.from({ length: 81 }, () => 'x').join('\n')
    const violations = budgetViolations('AGENTS.md', text)
    assert.equal(violations.length, 1)
    assert.match(violations[0], /81 lines \(max 80\)/)
    assert.match(violations[0], /docs\/agents\/<topic>\.md/)
  })

  it('counts UTF-8 bytes instead of JavaScript string length', () => {
    const text = '环'.repeat(1366)
    const violations = budgetViolations('AGENTS.md', text)
    assert.equal(violations.length, 1)
    assert.match(violations[0], /UTF-8 bytes \(max 4096\)/)
    assert.match(violations[0], /on-demand docs\/agents\//)
  })

  it('requires secondary agent surfaces to point at the canonical guide', () => {
    assert.deepEqual(pointerViolations('.agent/worker-brief.md', 'Read AGENTS.md first.\n'), [])
    const violations = pointerViolations('.agent/worker-brief.md', 'Duplicated guidance.\n')
    assert.equal(violations.length, 1)
    assert.match(violations[0], /one source/)
    assert.match(violations[0], /Read AGENTS\.md first/)
  })
})
