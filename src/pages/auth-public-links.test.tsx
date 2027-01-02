import { act } from 'react'
import { createRoot } from 'react-dom/client'
import type { ReactElement } from 'react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { MemoryRouter } from 'react-router-dom'
import { QueryClientProvider } from '@tanstack/react-query'
import i18n from '@/i18n'
import { flush, makeQueryClient, resetOrg, seedOrg } from '@/test/testkit'
import { AuthClosedNotice } from '@/components/AuthClosedNotice'
import { Register } from './Register'
import { Login } from './Login'

vi.mock('@/components/PhoneAuthForm', () => ({ PhoneAuthForm: () => null }))

if (typeof window !== 'undefined' && !window.matchMedia) {
  window.matchMedia = ((query: string) => ({
    matches: false,
    media: query,
    onchange: null,
    addListener: () => {},
    removeListener: () => {},
    dispatchEvent: () => false,
  })) as never
}

const mounted: Array<() => void> = []

async function mountAt(path: string, element: ReactElement) {
  const container = document.createElement('div')
  document.body.appendChild(container)
  const root = createRoot(container)
  await act(async () => {
    root.render(
      <QueryClientProvider client={makeQueryClient()}>
        <MemoryRouter initialEntries={[path]}>{element}</MemoryRouter>
      </QueryClientProvider>,
    )
  })
  await flush()
  const unmount = () =>
    act(() => {
      root.unmount()
      container.remove()
    })
  mounted.push(unmount)
  return { container, unmount }
}

function backHomeHref(container: HTMLElement): string | null | undefined {
  const label = i18n.t('auth.closedBackHome')
  const link = [...container.querySelectorAll('a')].find((a) => a.textContent?.trim() === label)
  return link?.getAttribute('href')
}

beforeEach(() => {
  seedOrg()
  localStorage.clear()
})

afterEach(() => {
  while (mounted.length) mounted.pop()!()
  resetOrg()
  document.body.innerHTML = ''
})

describe('auth public links keep the URL locale', () => {
  it('english auth-closed page links home to /en, not /', async () => {
    const { container } = await mountAt('/en/login', <AuthClosedNotice />)
    expect(backHomeHref(container)).toBe('/en')
    const hrefs = [...container.querySelectorAll('a')].map((a) => a.getAttribute('href'))
    expect(hrefs).toContain('/en')
    expect(hrefs).not.toContain('/')
  })

  it('chinese auth-closed page links home to /', async () => {
    const { container } = await mountAt('/login', <AuthClosedNotice />)
    expect(backHomeHref(container)).toBe('/')
  })

  it('login page has exactly one h1, the form title', async () => {
    const { container } = await mountAt('/login', <Login />)
    const headings = [...container.querySelectorAll('h1')]
    expect(headings).toHaveLength(1)
    expect(headings[0]?.textContent?.trim()).toBe(i18n.t('auth.loginTitle'))
  })

  it('register page has exactly one h1, the form title', async () => {
    const { container } = await mountAt('/register', <Register />)
    const headings = [...container.querySelectorAll('h1')]
    expect(headings).toHaveLength(1)
    expect(headings[0]?.textContent?.trim()).toBe(i18n.t('auth.registerTitle'))
  })

  it('register need-help is a button that opens the contact modal', async () => {
    const { container } = await mountAt('/register', <Register />)
    const label = i18n.t('auth.needHelp')
    const button = [...container.querySelectorAll('button')].find((b) => b.textContent?.trim() === label)
    expect(button).toBeDefined()
    expect(document.getElementById('contact-modal-title')).toBeNull()

    await act(async () => {
      button!.click()
    })
    await flush()

    expect(document.getElementById('contact-modal-title')?.textContent).toBe(i18n.t('landing.contact.title'))
  })
})
