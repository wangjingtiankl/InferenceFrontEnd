import type { TFunction } from 'i18next'

export const industries = ['contracts', 'support', 'erp', 'finance'] as const
export type Industry = typeof industries[number]
export const outcomes = ['win', 'loss', 'tie'] as const
export type Outcome = typeof outcomes[number]

export function readTrial(search: string) {
  const params = new URLSearchParams(search)
  const industry = industries.find(id => id === params.get('case')) ?? (params.has('case') || params.has('q') ? 'support' : 'contracts')
  const question = outcomes.find((_, i) => String(i + 1) === params.get('q')) ?? 'win'
  return { industry, question }
}

export function trialLink(industry: Industry, question?: Outcome) {
  const url = new URL(window.location.pathname, window.location.origin)
  url.searchParams.set('case', industry)
  if (question) url.searchParams.set('q', String(outcomes.indexOf(question) + 1))
  url.hash = question ? 'trial' : 'evaluation'
  return url.href
}

export function example(t: TFunction, industry: Industry, outcome: Outcome) {
  const key = `landing.trial.${industry}.${outcome}`
  const base = t(`${key}.base`)
  const tuned = outcome === 'tie' ? base : t(`${key}.tuned`)
  return {
    outcome, base, tuned, title: t(`${key}.title`), question: t(`${key}.question`),
    input: t(`${key}.input`), evidence: t(`${key}.evidence`), why: t(`${key}.why`),
    correct: outcome === 'win' ? tuned : base,
  }
}

export function downloadText(name: string, text: string, extension: 'txt' | 'jsonl' = 'txt') {
  const url = URL.createObjectURL(new Blob([text], { type: 'text/plain;charset=utf-8' }))
  const link = document.createElement('a')
  link.href = url
  link.download = `Togence-${name}.${extension}`
  link.click()
  window.setTimeout(() => URL.revokeObjectURL(url), 1000)
}
