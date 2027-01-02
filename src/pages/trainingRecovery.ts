export type TrainingFailureKind = 'oom' | 'quota' | 'wait' | 'retry' | 'generic'

export function classifyTrainingFailure(error: string | null | undefined): TrainingFailureKind {
  const text = (error ?? '').toLowerCase()
  if (!text) return 'generic'
  if (/outofmemory|cuda.*memory|显存|内存不足/.test(text) || /(?:^|[^a-z])oom(?:[^a-z]|$)/.test(text)) return 'oom'
  if (/quota|balance|insufficient|credit|余额|配额|额度不足/.test(text)) return 'quota'
  if (/resource|capacity|scheduling|unavailable|暂缺|无可用资源|资源不足/.test(text)) return 'wait'
  if (/timeout|timed out|超时|connection|network|upstream|temporarily/.test(text)) return 'retry'
  return 'generic'
}
