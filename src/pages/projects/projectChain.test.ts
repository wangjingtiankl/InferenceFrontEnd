import { describe, it, expect } from 'vitest'
import { deriveProjectChain, type ProjectChainInput } from './projectChain'

const empty: ProjectChainInput = {
  trainingTotal: 0,
  trainingCompleted: 0,
  trainingActive: 0,
  evalTotal: 0,
  evalCompleted: 0,
  evalActive: 0,
  deployTotal: 0,
  deployReady: 0,
}

describe('deriveProjectChain', () => {
  it('fresh project starts at the dataset step', () => {
    const chain = deriveProjectChain(empty)
    expect(chain.next).toBe('dataset')
    expect(chain.training).toBe('todo')
    expect(chain.eval).toBe('todo')
    expect(chain.serve).toBe('todo')
  })

  it('running training keeps next at training', () => {
    const chain = deriveProjectChain({ ...empty, trainingTotal: 1, trainingActive: 1 })
    expect(chain.training).toBe('active')
    expect(chain.next).toBe('training')
  })

  it('completed training moves next to eval', () => {
    const chain = deriveProjectChain({ ...empty, trainingTotal: 1, trainingCompleted: 1 })
    expect(chain.training).toBe('done')
    expect(chain.next).toBe('eval')
  })

  it('completed eval moves next to go-live even while another training runs', () => {
    const chain = deriveProjectChain({
      ...empty,
      trainingTotal: 2,
      trainingCompleted: 1,
      trainingActive: 1,
      evalTotal: 1,
      evalCompleted: 1,
    })
    expect(chain.eval).toBe('done')
    expect(chain.next).toBe('serve')
  })

  it('any attributed deployment completes the chain next step', () => {
    const chain = deriveProjectChain({ ...empty, deployTotal: 1, deployReady: 0 })
    expect(chain.serve).toBe('active')
    expect(chain.next).toBe('done')
  })

  it('ready deployment marks serve done', () => {
    const chain = deriveProjectChain({ ...empty, deployTotal: 1, deployReady: 1 })
    expect(chain.serve).toBe('done')
  })

  it('failed-only eval is active, not done', () => {
    const chain = deriveProjectChain({ ...empty, evalTotal: 1 })
    expect(chain.eval).toBe('active')
  })
})
