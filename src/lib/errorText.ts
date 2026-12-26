export const ERROR_TEXT_MAX_CHARS = 240

export function truncateErrorText(text: string, maxChars = ERROR_TEXT_MAX_CHARS): string {
  const collapsed = text.replace(/\s+/g, ' ').trim()
  if (collapsed.length <= maxChars) return collapsed
  return `${collapsed.slice(0, maxChars).trimEnd()}…`
}

export function errorTextFromUnknown(value: unknown): string | null {
  if (typeof value === 'string') {
    const truncated = truncateErrorText(value)
    return truncated ? truncated : null
  }
  if (value && typeof value === 'object' && 'message' in value) {
    const message = (value as { message?: unknown }).message
    if (typeof message === 'string') {
      const truncated = truncateErrorText(message)
      return truncated ? truncated : null
    }
  }
  return null
}
