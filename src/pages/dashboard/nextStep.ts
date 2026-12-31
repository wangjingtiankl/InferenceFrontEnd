import { PLAYGROUND_ENTRY_STATES } from '@/lib/states'
import { deploymentTermExpired } from '@/lib/deploymentView'
import { compareOutputUrl } from '../training/outputLinks'
import type { Deployment, EvalRun, TrainingJob } from '@/types/api'

type Job = Pick<TrainingJob, 'id' | 'state' | 'createdAt' | 'outputVersionId' | 'baseVersionId'>
type Run = Pick<EvalRun, 'id' | 'state' | 'createdAt'>
type Service = Pick<Deployment, 'id' | 'name' | 'state' | 'createdAt' | 'billingMode' | 'reservedUntil' | 'reservedDuration'>

export function latest<T extends { createdAt: string }>(records: readonly T[]): T | undefined {
  let result: T | undefined
  for (const record of records) {
    if (!result || record.createdAt > result.createdAt) result = record
  }
  return result
}

export type NextStep = {
  kind: 'training' | 'eval' | 'run' | 'review' | 'service' | 'playground'
  to: string
}

export function deriveNextStep(job?: Job, run?: Run, service?: Service): NextStep | undefined {
  if (service && (!run || service.createdAt > run.createdAt) && (!job || service.createdAt > job.createdAt)) {
    return PLAYGROUND_ENTRY_STATES.has(service.state) && !deploymentTermExpired(service)
      ? { kind: 'playground', to: `/playground?deployment=${encodeURIComponent(service.name)}` }
      : { kind: 'service', to: `/deployments/${service.id}` }
  }
  if (run && (!job || run.createdAt >= job.createdAt)) {
    return { kind: run.state === 'completed' ? 'review' : 'run', to: `/eval/${run.id}` }
  }
  if (!job) return undefined
  if (job.state !== 'completed' || !job.outputVersionId) return { kind: 'training', to: `/training/${job.id}` }
  return { kind: 'eval', to: compareOutputUrl(job.outputVersionId, job.baseVersionId, job) }
}
