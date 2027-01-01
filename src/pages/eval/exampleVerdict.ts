export type ExampleVerdict = 'improved' | 'regressed' | 'tied' | 'candidate-only'

export function classifyExample(candidateScore: number, baseScore: number | undefined): ExampleVerdict {
  if (baseScore === undefined) return 'candidate-only'
  if (candidateScore === 1 && baseScore !== 1) return 'improved'
  if (candidateScore !== 1 && baseScore === 1) return 'regressed'
  return 'tied'
}

export function summarizePairedExamples(
  rows: Array<{ candidateScore: number; baseScore: number | undefined }>,
) {
  let improved = 0
  let tied = 0
  let regressed = 0
  let usable = 0
  for (const row of rows) {
    const verdict = classifyExample(row.candidateScore, row.baseScore)
    if (verdict === 'candidate-only') continue
    usable += 1
    if (verdict === 'improved') improved += 1
    else if (verdict === 'regressed') regressed += 1
    else tied += 1
  }
  const delta = improved - regressed
  return { improved, tied, regressed, usable, net: delta > 0 ? `+${delta}` : String(delta) }
}
