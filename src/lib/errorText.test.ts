import { describe, expect, it } from 'vitest'
import { ERROR_TEXT_MAX_CHARS, errorTextFromUnknown, truncateErrorText } from './errorText'

describe('truncateErrorText', () => {
  it('keeps short errors intact', () => {
    expect(truncateErrorText('CUDA out of memory')).toBe('CUDA out of memory')
  })

  it('collapses whitespace and trims', () => {
    expect(truncateErrorText('  line one\n\n  line\ttwo  ')).toBe('line one line two')
  })

  it('truncates long errors with an ellipsis', () => {
    const long = 'x'.repeat(ERROR_TEXT_MAX_CHARS + 50)
    const out = truncateErrorText(long)
    expect(out.length).toBe(ERROR_TEXT_MAX_CHARS + 1)
    expect(out.endsWith('…')).toBe(true)
  })

  it('returns empty string for blank input', () => {
    expect(truncateErrorText('   \n ')).toBe('')
  })
})

describe('errorTextFromUnknown', () => {
  it('extracts and truncates string errors', () => {
    expect(errorTextFromUnknown('boom')).toBe('boom')
    expect(errorTextFromUnknown('   ')).toBeNull()
  })

  it('extracts message from object errors', () => {
    expect(errorTextFromUnknown({ message: 'kaboom' })).toBe('kaboom')
    expect(errorTextFromUnknown({ message: 42 })).toBeNull()
  })

  it('returns null when there is no error text', () => {
    expect(errorTextFromUnknown(null)).toBeNull()
    expect(errorTextFromUnknown(undefined)).toBeNull()
    expect(errorTextFromUnknown({})).toBeNull()
  })
})
