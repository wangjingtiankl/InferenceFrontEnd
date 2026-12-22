import { afterEach, describe, expect, it, vi } from 'vitest'
import { act } from 'react'
import { createRoot } from 'react-dom/client'
import { DedicatedPublicSummaryCard } from './DedicatedBadgeCard'
import type { DedicatedProfilePublicSummary } from '@/types/api'
import type * as reactI18next from 'react-i18next'

vi.mock('react-i18next', async (importOriginal) => {
  const actual = await importOriginal<typeof reactI18next>()
  return { ...actual, useTranslation: () => ({ t: (k: string) => `«${k}»` }) }
})

const mounted: Array<() => void> = []

async function mountCard(dedicated: DedicatedProfilePublicSummary) {
  const container = document.createElement('div')
  document.body.appendChild(container)
  const root = createRoot(container)
  await act(async () => root.render(<DedicatedPublicSummaryCard dedicated={dedicated} />))
  mounted.push(() =>
    act(() => {
      root.unmount()
      container.remove()
    }),
  )
  return container
}

describe('DedicatedPublicSummaryCard', () => {
  afterEach(() => {
    for (const unmount of mounted.splice(0)) unmount()
  })

  it('renders a diffusers summary without token-rate metrics', async () => {
    const container = await mountCard({ badge: 'dedicated', dedicatedTier: 'dedicated-pro', verifiedTtftMs: 400 })
    const text = container.textContent ?? ''
    expect(text).toContain('dedicated-pro')
    expect(text).toContain('400')
    expect(text).not.toContain('tok/s')
    expect(text).not.toContain('undefined')
  })

  it('never renders operator notes on the tenant surface', async () => {
    const container = await mountCard({
      badge: 'dedicated',
      dedicatedTier: 'dedicated-pro',
      notes: 'internal-dc-secret-pricing',
    })
    expect(container.textContent).not.toContain('internal-dc-secret')
    expect(container.innerHTML).not.toContain('internal-dc-secret')
  })

  it('renders a speech summary with no verified metrics', async () => {
    const container = await mountCard({ badge: 'dedicated', dedicatedTier: 'dedicated-pro' })
    const text = container.textContent ?? ''
    expect(text).toContain('dedicated.badge')
    expect(text).toContain('dedicated-pro')
    expect(text).not.toContain('tok/s')
    expect(text).not.toContain('undefined')
    expect(container.querySelector('dl')).toBeNull()
  })
})
