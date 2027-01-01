import { act } from 'react'
import { createRoot } from 'react-dom/client'
import type { ReactElement } from 'react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { QueryClientProvider } from '@tanstack/react-query'
import { MemoryRouter } from 'react-router-dom'
import { ToastProvider } from '@/components/ui/toast'
import { useAuth } from '@/stores/auth'
import { flush, flushTask, makeQueryClient, ORG, resetOrg, seedOrg } from '@/test/testkit'
import { OrgMembers } from './OrgMembers'
import { addMember, fetchOrgMembers, fetchOrgSummary } from '@/lib/resources/members'
import type * as membersModule from '@/lib/resources/members'

vi.mock('react-i18next', async () => {
  const actual = await vi.importActual<Record<string, unknown>>('react-i18next')
  return { ...actual, useTranslation: () => ({ t: (key: string) => key }) }
})

vi.mock('@/lib/resources/members', async (importOriginal) => {
  const actual = await importOriginal<typeof membersModule>()
  return {
    ...actual,
    fetchOrgSummary: vi.fn(),
    fetchOrgMembers: vi.fn(),
    addMember: vi.fn(),
    updateMemberRole: vi.fn(),
    removeMember: vi.fn(),
  }
})

const USER_ID = '11111111-1111-4111-8111-111111111111'
const mounted: Array<() => void> = []

async function mount() {
  const container = document.createElement('div')
  document.body.appendChild(container)
  const root = createRoot(container)
  const tree: ReactElement = (
    <QueryClientProvider client={makeQueryClient()}>
      <ToastProvider>
        <MemoryRouter>
          <OrgMembers />
        </MemoryRouter>
      </ToastProvider>
    </QueryClientProvider>
  )
  await act(async () => root.render(tree))
  await flush()
  await flushTask()
  mounted.push(() => act(() => {
    root.unmount()
    container.remove()
  }))
  return container
}

function setInputValue(input: HTMLInputElement, value: string) {
  const setter = Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value')!.set!
  act(() => {
    setter.call(input, value)
    input.dispatchEvent(new Event('input', { bubbles: true }))
  })
}

beforeEach(() => {
  vi.clearAllMocks()
  localStorage.clear()
  resetOrg()
  seedOrg()
  useAuth.setState({ user: { id: USER_ID, email: 'owner@example.com', name: 'Owner' }, loading: false })
  vi.mocked(fetchOrgSummary).mockResolvedValue({ org: ORG, memberCount: 1, myRole: 'owner' })
  vi.mocked(fetchOrgMembers).mockResolvedValue([])
  vi.mocked(addMember).mockResolvedValue({ userId: USER_ID, role: 'member', joinedAt: '2026-12-06T00:00:00.000Z', user: null })
})

afterEach(() => {
  for (const unmount of mounted.splice(0)) unmount()
  resetOrg()
  useAuth.setState({ user: null, loading: true })
})

describe('OrgMembers invite validation', () => {
  it('rejects a non-UUID id inline and keeps the submit button disabled', async () => {
    const container = await mount()
    const input = container.querySelector<HTMLInputElement>('#member-user-id')!
    const submit = [...container.querySelectorAll('button')].find((button) => button.textContent === 'members.invite')!

    setInputValue(input, 'abc')

    expect(input.getAttribute('aria-invalid')).toBe('true')
    expect(container.textContent).toContain('members.errors.invalidUserId')
    expect(submit.disabled).toBe(true)
    act(() => input.closest('form')!.dispatchEvent(new Event('submit', { bubbles: true, cancelable: true })))
    expect(addMember).not.toHaveBeenCalled()
  })

  it('enables and submits a valid UUID', async () => {
    const container = await mount()
    const input = container.querySelector<HTMLInputElement>('#member-user-id')!
    const submit = [...container.querySelectorAll('button')].find((button) => button.textContent === 'members.invite')!

    setInputValue(input, USER_ID)

    expect(input.getAttribute('aria-invalid')).toBeNull()
    expect(submit.disabled).toBe(false)
    await act(async () => submit.click())
    expect(addMember).not.toHaveBeenCalled()
    expect(document.querySelector('#confirm-desc')?.textContent).toContain(USER_ID)
    const confirm = [...document.querySelectorAll<HTMLButtonElement>('[role="dialog"] button')].find(b => b.textContent === 'common.confirm')!
    await act(async () => confirm.click())
    await flush()
    await flushTask()
    expect(addMember).toHaveBeenCalledWith(ORG.id, USER_ID, 'member')
  })
})
