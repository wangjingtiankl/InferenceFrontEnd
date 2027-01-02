export const MAX_PREVIEW_BYTES = 2 * 1024 * 1024

export type SampleAnalysis = {
  invalidLine: number | null
  missingFields: number
}

export function splitCompleteLines(text: string, atEof: boolean): string[] {
  const parts = text.split('\n')
  const kept = atEof ? parts : parts.slice(0, -1)
  return kept
    .map((line) => (line.endsWith('\r') ? line.slice(0, -1) : line))
    .filter((line) => line.trim().length > 0)
}

function hasTextFields(value: unknown): boolean {
  if (!value || typeof value !== 'object') return false
  const row = value as Record<string, unknown>
  return (
    typeof row.input === 'string' &&
    row.input.trim().length > 0 &&
    typeof row.output === 'string' &&
    row.output.trim().length > 0
  )
}

export function analyzeJsonlLines(lines: string[]): SampleAnalysis {
  let invalidLine: number | null = null
  let missingFields = 0
  for (let i = 0; i < lines.length; i++) {
    let parsed: unknown
    try {
      parsed = JSON.parse(lines[i] ?? '')
    } catch {
      if (invalidLine === null) invalidLine = i + 1
      continue
    }
    if (!hasTextFields(parsed)) missingFields += 1
  }
  return { invalidLine, missingFields }
}

export function analyzeCsvLines(lines: string[]): SampleAnalysis {
  const header = (lines[0] ?? '')
    .split(',')
    .map((col) => col.trim().replace(/^"|"$/g, '').toLowerCase())
  const missingFields = header.includes('input') && header.includes('output') ? 0 : 1
  return { invalidLine: null, missingFields }
}
