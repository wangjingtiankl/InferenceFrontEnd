import { describe, expect, it } from 'vitest'
import { classifyExample, summarizePairedExamples } from './exampleVerdict'

describe('classifyExample', () => {
  it('candidate passes and base fails is improved', () => {
    expect(classifyExample(1, 0)).toBe('improved')
  })

  it('candidate fails and base passes is regressed', () => {
    expect(classifyExample(0, 1)).toBe('regressed')
  })

  it('equal scores are tied', () => {
    expect(classifyExample(1, 1)).toBe('tied')
    expect(classifyExample(0, 0)).toBe('tied')
  })

  it('missing base leg is candidate-only, never improved or tied', () => {
    expect(classifyExample(1, undefined)).toBe('candidate-only')
    expect(classifyExample(0, undefined)).toBe('candidate-only')
  })
})

describe('summarizePairedExamples', () => {
  it('keeps the direction of change and ignores candidate-only examples', () => {
    const unpaired = { candidateScore: 1, baseScore: undefined }
    expect(summarizePairedExamples([unpaired, { candidateScore: 0, baseScore: 1 }]).net).toBe('-1')
    expect(summarizePairedExamples([unpaired, { candidateScore: 1, baseScore: 0 }]).net).toBe('+1')
  })
  it('counts only rows both legs scored', () => {
    const summary = summarizePairedExamples([
      { candidateScore: 1, baseScore: 0 },
      { candidateScore: 0, baseScore: 1 },
      { candidateScore: 1, baseScore: 1 },
      { candidateScore: 0, baseScore: 0 },
      { candidateScore: 1, baseScore: undefined },
      { candidateScore: 0, baseScore: undefined },
    ])
    expect(summary).toEqual({ improved: 1, tied: 2, regressed: 1, usable: 4, net: '0' })
  })

  it('empty input yields zero usable', () => {
    expect(summarizePairedExamples([])).toEqual({ improved: 0, tied: 0, regressed: 0, usable: 0, net: '0' })
  })
})
