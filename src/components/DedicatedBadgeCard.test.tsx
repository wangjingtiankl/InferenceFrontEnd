import { afterEach, describe, expect, it, vi } from 'vitest'
import { act } from 'react'
import { createRoot } from 'react-dom/client'
import { DedicatedPublicSummaryCard } from './DedicatedBadgeCard'
import type { DedicatedProfilePublicSummary } from '@/types/api'
import type * as reactI18next from 'react-i18next'

vi.mock('react-i18next', async (importOriginal) => {
  const actual = await importOriginal<typeof reactI18next>()
  return {
    ...actual,
    useTranslation: () => ({
      t: (k: string, o?: Record<string, unknown>) =>
        typeof o?.context === 'string' ? `«${k}:${o.context}»` : `«${k}»`,
    }),
  }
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
    expect(text).toContain('400 ms')
    expect(text).not.toContain('0.4 s')
    expect(text).not.toContain('tok/s')
    expect(text).not.toContain('undefined')
  })

  it('shows TTFT in seconds with the ms value kept, qualified by measured context', async () => {
    const container = await mountCard({
      badge: 'dedicated',
      dedicatedTier: 'dedicated-pro',
      verifiedSingleStreamTps: 120.8,
      verifiedTtftMs: 57920,
      verifiedContextTokens: 262144,
      verifiedConcurrency: 1,
    })
    const text = container.textContent ?? ''
    expect(text).toContain('57.9 s')
    expect(text).toContain('57,920 ms')
    expect(text).toContain('«dedicated.metrics.ttftAt:256k»')
    expect(text).toContain('«dedicated.metrics.tpsAt:256k»')
    expect(text).toContain('262,144 tokens')
  })

  it('keeps the base TTFT label when no measured context is present', async () => {
    const container = await mountCard({ badge: 'dedicated', dedicatedTier: 'dedicated-pro', verifiedTtftMs: 57920 })
    const text = container.textContent ?? ''
    expect(text).toContain('57.9 s')
    expect(text).toContain('57,920 ms')
    expect(text).toContain('«dedicated.metrics.ttft»')
    expect(text).not.toContain('ttftAt')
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
