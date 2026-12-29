export type ProjectChainInput = {
  trainingTotal: number
  trainingCompleted: number
  trainingActive: number
  evalTotal: number
  evalCompleted: number
  evalActive: number
  deployTotal: number
  deployReady: number
}

export type ChainStepState = 'done' | 'active' | 'todo'

export type ProjectNextId = 'dataset' | 'training' | 'eval' | 'serve' | 'done'

export type ProjectChain = {
  training: ChainStepState
  eval: ChainStepState
  serve: ChainStepState
  next: ProjectNextId
}

function step(done: boolean, active: boolean): ChainStepState {
  if (done) return 'done'
  if (active) return 'active'
  return 'todo'
}

export function deriveProjectChain(input: ProjectChainInput): ProjectChain {
  const training = step(
    input.trainingCompleted > 0,
    input.trainingActive > 0 || input.trainingTotal > 0,
  )
  const evalStep = step(
    input.evalCompleted > 0,
    input.evalActive > 0 || input.evalTotal > 0,
  )
  const serve = step(input.deployReady > 0, input.deployTotal > 0)

  let next: ProjectNextId
  if (input.deployTotal > 0) next = 'done'
  else if (input.evalCompleted > 0) next = 'serve'
  else if (input.trainingCompleted > 0) next = 'eval'
  else if (input.trainingTotal > 0) next = 'training'
  else next = 'dataset'

  return { training, eval: evalStep, serve, next }
}
