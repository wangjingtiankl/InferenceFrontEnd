import { act } from 'react'
import { createRoot } from 'react-dom/client'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { MemoryRouter, Route, Routes } from 'react-router-dom'
import { QueryClientProvider } from '@tanstack/react-query'
import i18n from '@/i18n'
import { flush, makeQueryClient, resetOrg, seedOrg } from '@/test/testkit'
import { useAuth } from '@/stores/auth'
import { ToastProvider } from '@/components/ui/toast'
import { Layout } from './Layout'

vi.mock('@/lib/resources/announcements', async (importOriginal) => {
  const actual = await importOriginal<typeof import('@/lib/resources/announcements')>()
  return { ...actual, fetchPublicAnnouncements: vi.fn(async () => []) }
})

vi.mock('@/lib/resources/notifications', async (importOriginal) => {
  const actual = await importOriginal<typeof import('@/lib/resources/notifications')>()
  return { ...actual, fetchInbox: vi.fn(async () => ({ messages: [], unreadTotal: 0 })) }
})

vi.mock('@/lib/resources/contracts', async (importOriginal) => {
  const actual = await importOriginal<typeof import('@/lib/resources/contracts')>()
  return { ...actual, fetchBalance: vi.fn(async () => ({ balance: null, grantCents: 0 })) }
})

vi.mock('@/lib/resources/deployments', async (importOriginal) => {
  const actual = await importOriginal<typeof import('@/lib/resources/deployments')>()
  return { ...actual, fetchDeployments: vi.fn(async () => ({ deployments: [] })) }
})

vi.mock('@/lib/resources/training', async (importOriginal) => {
  const actual = await importOriginal<typeof import('@/lib/resources/training')>()
  return {
    ...actual,
    fetchTrainingJobs: vi.fn(async () => ({ jobs: [] })),
    fetchTrainingLimits: vi.fn(async () => null),
  }
})

const mounted: Array<() => void> = []

async function mount() {
  await i18n.changeLanguage('zh')
  const container = document.createElement('div')
  document.body.appendChild(container)
  const root = createRoot(container)
  act(() => {
    root.render(
      <QueryClientProvider client={makeQueryClient()}>
        <ToastProvider>
          <MemoryRouter initialEntries={['/dashboard']}>
            <Routes>
              <Route element={<Layout />}>
                <Route path="dashboard" element={<p>dash</p>} />
              </Route>
            </Routes>
          </MemoryRouter>
        </ToastProvider>
      </QueryClientProvider>,
    )
  })
  await flush()
  mounted.push(() =>
    act(() => {
      root.unmount()
      container.remove()
    }),
  )
  return container
}

describe('Layout desktop sidebar', () => {
  beforeEach(() => {
    seedOrg()
    act(() => {
      useAuth.setState({ user: { id: 'u1', email: 'a@b.c', name: 'Tester' }, loading: false })
    })
  })

  afterEach(() => {
    while (mounted.length) mounted.pop()!()
    resetOrg()
    act(() => {
      useAuth.setState({ user: null, loading: false })
    })
  })

  it('uses compact rail rows with a scroll fallback so account entries sit high in the rail', async () => {
    const container = await mount()

    const aside = container.querySelector('aside')
    expect(aside).not.toBeNull()
    const nav = aside?.querySelector('nav')
    expect(nav?.className).toContain('overflow-y-auto')

    const billing = Array.from(aside?.querySelectorAll('a') ?? []).find((a) => a.getAttribute('href') === '/billing')
    expect(billing).toBeDefined()
    expect(billing?.className).toContain('h-9')
    expect(billing?.className).not.toContain('h-10')

    const membersBefore = Array.from(aside?.querySelectorAll('a') ?? []).find((a) => a.getAttribute('href') === '/members')
    expect(membersBefore).toBeUndefined()
    const toggles = Array.from(aside?.querySelectorAll('button[aria-expanded]') ?? [])
    const accountToggle = toggles[toggles.length - 1]
    await act(async () => {
      accountToggle?.dispatchEvent(new MouseEvent('click', { bubbles: true }))
    })
    const members = Array.from(aside?.querySelectorAll('a') ?? []).find((a) => a.getAttribute('href') === '/members')
    expect(members).toBeDefined()
    expect(members?.className).toContain('h-9')
  })

  it('exposes no admin entry in the desktop rail', async () => {
    const container = await mount()
    const aside = container.querySelector('aside')
    const hrefs = Array.from(aside?.querySelectorAll('a') ?? []).map((a) => a.getAttribute('href') ?? '')
    expect(hrefs.some((h) => h.startsWith('/admin'))).toBe(false)
  })
})
