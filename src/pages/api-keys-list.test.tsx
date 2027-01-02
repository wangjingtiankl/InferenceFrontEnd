import { act } from 'react'
import { createRoot } from 'react-dom/client'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { MemoryRouter } from 'react-router-dom'
import { QueryClientProvider, type UseQueryResult } from '@tanstack/react-query'
import i18n from '@/i18n'
import { flush, makeQueryClient, resetOrg, seedOrg } from '@/test/testkit'
import { ToastProvider } from '@/components/ui/toast'
import type { ApiKey } from '@/types/api'
import { KeyListSection } from './api-keys/KeyListSection'

const KEY: ApiKey = {
  id: 'key-1',
  orgId: 'org-1',
  name: 'test-key',
  keyPrefix: 'sk_abc123456789',
  scopes: [],
  createdAt: '2026-01-01T00:00:00Z',
} as unknown as ApiKey

const mounted: Array<() => void> = []

async function mount(rows: ApiKey[] = [KEY]) {
  await i18n.changeLanguage('zh')
  const container = document.createElement('div')
  document.body.appendChild(container)
  const root = createRoot(container)
  const list = {
    data: rows,
    isLoading: false,
    isError: false,
    refetch: vi.fn(async () => undefined),
  } as unknown as UseQueryResult<ApiKey[], Error>
  act(() => {
    root.render(
      <QueryClientProvider client={makeQueryClient()}>
        <ToastProvider>
          <MemoryRouter>
            <KeyListSection
              keys={rows}
              list={list}
              storedKey={null}
              onStoredKeyRevoked={() => {}}
              onCreateClick={() => {}}
              onRotated={() => {}}
            />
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

beforeEach(() => {
  seedOrg()
})

afterEach(() => {
  while (mounted.length) mounted.pop()!()
  resetOrg()
  document.body.innerHTML = ''
})

describe('ApiKeys row actions', () => {
  it('prefix visibility is an icon button with an aria-label and title, never a bare ** glyph', async () => {
    const container = await mount()
    const show = container.querySelector<HTMLButtonElement>(
      `button[aria-label="${i18n.t('keys.showKeyAria')}"]`,
    )
    expect(show).not.toBeNull()
    expect(show!.getAttribute('title')).toBe(i18n.t('keys.show'))
    expect(show!.getAttribute('aria-pressed')).toBe('false')
    expect(show!.textContent?.trim()).toBe('')
    expect(show!.querySelector('svg')).not.toBeNull()

    await act(async () => {
      show!.click()
    })
    const hide = container.querySelector<HTMLButtonElement>(
      `button[aria-label="${i18n.t('keys.hideKeyAria')}"]`,
    )
    expect(hide).not.toBeNull()
    expect(hide!.getAttribute('title')).toBe(i18n.t('keys.hide'))
    expect(hide!.getAttribute('aria-pressed')).toBe('true')
  })

  it('default key scope ** renders the localized full-access label, never a bare ** badge', async () => {
    const scoped: ApiKey = { ...KEY, scopes: ['**'] } as unknown as ApiKey
    const container = await mount([scoped])

    expect(container.textContent).toContain(i18n.t('keys.scope.all'))
    const bareStars = Array.from(container.querySelectorAll('*')).filter(
      (el) => el.children.length === 0 && el.textContent?.trim() === '**',
    )
    expect(bareStars).toHaveLength(0)
  })

  it('single-star scope also renders the localized full-access label', async () => {
    const scoped: ApiKey = { ...KEY, scopes: ['*'] } as unknown as ApiKey
    const container = await mount([scoped])

    expect(container.textContent).toContain(i18n.t('keys.scope.all'))
    const bareStars = Array.from(container.querySelectorAll('*')).filter(
      (el) => el.children.length === 0 && el.textContent?.trim() === '*',
    )
    expect(bareStars).toHaveLength(0)
  })

  it('revoke trigger is the weak red outline, quieter than the solid confirm fill', async () => {
    const container = await mount()
    const revoke = Array.from(container.querySelectorAll('button')).find(
      (b) => b.textContent?.trim() === i18n.t('keys.revoke'),
    )
    expect(revoke).toBeDefined()
    expect(revoke!.className).toContain('border-enterprise-danger')
    expect(revoke!.className).toContain('text-enterprise-danger')
    expect(revoke!.className).not.toContain('bg-enterprise-danger text-enterprise-on-accent')
  })
})
