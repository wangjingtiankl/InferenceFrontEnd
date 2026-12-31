import { describe, it } from 'node:test'
import assert from 'node:assert/strict'
import { managedByConsolidation, renderConsolidated, sectionOf, slugify, titleOf } from './generate-consolidated-adrs.mjs'

const body = `# Frontend ADR-0001: Keep decisions out of comments

## Context

A non-obvious constraint.

## Decision

Move the rationale into an ADR.

## Consequences

Code stays readable.

## Sources

- [ADR-0001](archive/pre-consolidation/0001-example.md)
`

describe('consolidated ADR generation', () => {
  it('extracts titles and decision sections without source appendices', () => {
    assert.equal(titleOf(body, 'fallback'), 'Keep decisions out of comments')
    assert.equal(sectionOf(body, 'Decision'), 'Move the rationale into an ADR.')
    assert.equal(sectionOf(body, 'Missing'), '')
    assert.equal(slugify('Reserved purchase and renewal'), 'reserved-purchase-and-renewal')
  })

  it('detects superseded and renamed records but leaves later independent decisions intact', () => {
    assert.equal(managedByConsolidation('0549-old.md'), true)
    assert.equal(managedByConsolidation('0641-renamed.md'), true)
    assert.equal(managedByConsolidation('0642-console-information-architecture-and-project-chain.md'), false)
    assert.equal(managedByConsolidation('README.md'), false)
  })

  it('renders lineage, decisions, consequences, and archive links', () => {
    const rendered = renderConsolidated(
      [1, 1, 'Comment policy'],
      0,
      [{
        number: '0001',
        file: '0001-example.md',
        archive: 'archive/pre-consolidation/0001-example.md',
        title: 'Keep decisions out of comments',
        decision: 'Move the rationale into an ADR.',
        consequences: 'Code stays readable.',
      }],
    )
    assert.equal(rendered.number, '0550')
    assert.match(rendered.text, /consolidates:\n  - "0001"/)
    assert.match(rendered.text, /## Context/)
    assert.match(rendered.text, /Move the rationale into an ADR/)
    assert.match(rendered.text, /Code stays readable/)
    assert.match(rendered.text, /archive\/pre-consolidation\/0001-example\.md/)
  })
})
