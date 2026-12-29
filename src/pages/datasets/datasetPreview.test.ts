import { describe, expect, it } from 'vitest'
import { analyzeCsvLines, analyzeJsonlLines, splitCompleteLines } from './datasetPreview'

const validRow = JSON.stringify({ input: 'q', output: 'a' })

describe('splitCompleteLines', () => {
  it('keeps the final line at EOF even without a trailing newline', () => {
    expect(splitCompleteLines(`${validRow}\n${validRow}`, true)).toEqual([validRow, validRow])
  })

  it('drops the trailing partial segment when more bytes follow', () => {
    expect(splitCompleteLines(`${validRow}\n{"input":"cut`, false)).toEqual([validRow])
  })

  it('returns nothing when the first line has not completed yet', () => {
    const longLine = JSON.stringify({ input: 'x'.repeat(70_000), output: 'y' })
    expect(splitCompleteLines(longLine.slice(0, 65_536), false)).toEqual([])
    expect(splitCompleteLines(longLine, true)).toEqual([longLine])
  })

  it('strips CR endings and skips blank lines', () => {
    expect(splitCompleteLines(`${validRow}\r\n\r\n${validRow}\r\n`, true)).toEqual([validRow, validRow])
  })
})

describe('analyzeJsonlLines', () => {
  it('accepts a single valid line longer than the 64KB chunk', () => {
    const longLine = JSON.stringify({ input: 'x'.repeat(70_000), output: 'y' })
    expect(analyzeJsonlLines([longLine])).toEqual({ invalidLine: null, missingFields: 0 })
  })

  it('names the first invalid JSON line and counts missing text fields', () => {
    const lines = [validRow, '{not json', JSON.stringify({ input: 'q' }), '"plain"']
    expect(analyzeJsonlLines(lines)).toEqual({ invalidLine: 2, missingFields: 2 })
  })

  it('treats empty-string fields as missing', () => {
    const lines = [JSON.stringify({ input: '  ', output: 'a' })]
    expect(analyzeJsonlLines(lines).missingFields).toBe(1)
  })
})

describe('analyzeCsvLines', () => {
  it('accepts a header carrying input and output in any case', () => {
    expect(analyzeCsvLines(['"Input","Output"', 'q,a'])).toEqual({ invalidLine: null, missingFields: 0 })
    expect(analyzeCsvLines([' Input , Output ', 'q,a']).missingFields).toBe(0)
  })

  it('flags a header without both columns', () => {
    expect(analyzeCsvLines(['prompt,target', 'q,a']).missingFields).toBe(1)
    expect(analyzeCsvLines([]).missingFields).toBe(1)
  })
})
