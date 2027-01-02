import { act } from 'react'
import { createRoot } from 'react-dom/client'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { MemoryRouter } from 'react-router-dom'
import { QueryClientProvider } from '@tanstack/react-query'
import i18n from '@/i18n'
import { flush, makeQueryClient, resetOrg, seedOrg } from '@/test/testkit'
import { useAuth } from '@/stores/auth'
import { ToastProvider } from '@/components/ui/toast'
import { TopBar, maskPhoneLabel } from './TopBar'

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
          <MemoryRouter>
            <TopBar />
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

function userTrigger(container: HTMLElement): HTMLButtonElement {
  const trigger = container.querySelector<HTMLButtonElement>(
    `button[aria-label="${i18n.t('layout.userMenu.label')}"]`,
  )
  expect(trigger).not.toBeNull()
  return trigger!
}

beforeEach(() => {
  seedOrg()
})

afterEach(() => {
  while (mounted.length) mounted.pop()!()
  resetOrg()
  act(() => {
    useAuth.setState({ user: null, loading: false })
  })
  document.body.innerHTML = ''
})

describe('maskPhoneLabel', () => {
  it('masks the middle four digits of an 11-digit mainland phone', () => {
    expect(maskPhoneLabel('13912349000')).toBe('139****9000')
  })

  it('leaves names, emails, and other lengths unchanged', () => {
    expect(maskPhoneLabel('Tester')).toBe('Tester')
    expect(maskPhoneLabel('a@b.c')).toBe('a@b.c')
    expect(maskPhoneLabel('1391234900')).toBe('1391234900')
    expect(maskPhoneLabel(undefined)).toBeUndefined()
  })

  it('masks E.164 +86 numbers, with or without space/hyphen separators', () => {
    expect(maskPhoneLabel('+8613912349000')).toBe('+86 139****9000')
    expect(maskPhoneLabel('+86 13912349000')).toBe('+86 139****9000')
    expect(maskPhoneLabel('+86-139-1234-9000')).toBe('+86 139****9000')
    expect(maskPhoneLabel('+44 20 7946 0958')).toBe('+44 20 7946 0958')
  })
})

describe('TopBar account label', () => {
  it('shows a masked phone and a tooltip that never exposes the synthetic @phone.local email', async () => {
    act(() => {
      useAuth.setState({ user: { id: 'u1', email: '13912349000@phone.local' }, loading: false })
    })
    const container = await mount()

    expect(container.textContent).toContain('139****9000')
    expect(container.textContent).not.toContain('13912349000')
    const trigger = userTrigger(container)
    expect(trigger.getAttribute('title')).not.toContain('@phone.local')
    expect(trigger.getAttribute('title')).not.toContain('13912349000')
  })

  it('masks an E.164 phone from a synthetic @phone.local email everywhere it shows', async () => {
    act(() => {
      useAuth.setState({ user: { id: 'u1', email: '+8613912349000@phone.local' }, loading: false })
    })
    const container = await mount()

    expect(container.textContent).toContain('+86 139****9000')
    expect(container.textContent).not.toContain('13912349000')
    const trigger = userTrigger(container)
    expect(trigger.getAttribute('title')).not.toContain('@phone.local')
    expect(trigger.getAttribute('title')).not.toContain('13912349000')
  })

  it('masks an E.164 phone carried as the account name', async () => {
    act(() => {
      useAuth.setState({ user: { id: 'u1', email: 'a@b.c', name: '+8613912349000' }, loading: false })
    })
    const container = await mount()

    expect(container.textContent).toContain('+86 139****9000')
    expect(container.textContent).not.toContain('13912349000')
    expect(userTrigger(container).getAttribute('title')).toBe('a@b.c')
  })

  it('keeps a real email in the tooltip when the account has one', async () => {
    act(() => {
      useAuth.setState({ user: { id: 'u1', email: 'a@b.c', name: 'Tester' }, loading: false })
    })
    const container = await mount()

    expect(container.textContent).toContain('Tester')
    expect(userTrigger(container).getAttribute('title')).toBe('a@b.c')
  })

  it('org picker aligns with neighbouring controls: text-sm on desktop, clear of the arrow', async () => {
    act(() => {
      useAuth.setState({ user: { id: 'u1', email: 'a@b.c', name: 'Tester' }, loading: false })
    })
    const container = await mount()
    const select = container.querySelector<HTMLSelectElement>(`select[aria-label="${i18n.t('layout.selectOrg')}"]`)
    expect(select).not.toBeNull()
    expect(select!.className).toContain('text-base')
    expect(select!.className).toContain('sm:text-sm')
    expect(select!.className).not.toContain('[font-size:1rem]')
    expect(select!.className).toContain('pr-8')
  })
})
