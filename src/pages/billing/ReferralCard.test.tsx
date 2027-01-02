import { act } from 'react'
import { createRoot } from 'react-dom/client'
import type { ReactElement } from 'react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { QueryClientProvider } from '@tanstack/react-query'
import { flush, flushTask, makeQueryClient, resetOrg, seedOrg } from '@/test/testkit'
import { ReferralCard } from './ReferralCard'

const mocks = vi.hoisted(() => ({ fetchReferralState: vi.fn() }))

vi.mock('react-i18next', async () => {
  const actual = await vi.importActual<Record<string, unknown>>('react-i18next')
  return { ...actual, useTranslation: () => ({ t: (key: string) => `«${key}»` }) }
})

vi.mock('@/lib/resources/acquisition', async (importOriginal) => {
  const actual = await importOriginal<typeof import('@/lib/resources/acquisition')>()
  return { ...actual, fetchReferralState: mocks.fetchReferralState }
})

async function renderReferral(): Promise<{ root: { unmount: () => void }; container: HTMLElement }> {
  const container = document.createElement('div')
  document.body.appendChild(container)
  const root = createRoot(container)
  const tree: ReactElement = (
    <QueryClientProvider client={makeQueryClient()}>
      <ReferralCard />
    </QueryClientProvider>
  )
  await act(async () => {
    root.render(tree)
  })
  await flush()
  await flushTask()
  return { root, container }
}

beforeEach(() => {
  seedOrg()
  mocks.fetchReferralState.mockResolvedValue({ orgId: 'org-1', inviterOrgId: null, reward: null, inviterRewardCount: 0 })
})

afterEach(() => {
  resetOrg()
  document.body.innerHTML = ''
})

describe('ReferralCard — not-open state', () => {
  it('does not offer a copyable invite link while referral rewards are not open yet', async () => {
    const { root, container } = await renderReferral()

    expect(container.textContent).toContain('«billing.referral.description»')
    expect(container.textContent).toContain('«billing.referral.firstTopupNote»')
    expect(container.textContent).not.toContain('?ref=')
    expect(container.textContent).not.toContain('«billing.referral.copy»')
    expect(container.textContent).not.toContain('«billing.referral.copied»')
    await act(async () => root.unmount())
  })
})
