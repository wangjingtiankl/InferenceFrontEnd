import { act } from 'react'
import { createRoot } from 'react-dom/client'
import type { ReactElement } from 'react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { MemoryRouter } from 'react-router-dom'
import { QueryClientProvider } from '@tanstack/react-query'
import { makeQueryClient, seedOrg, resetOrg, flush, flushTask } from '@/test/testkit'
import { Audit } from './Audit'
import type { AuditEntry, AuditFilters } from '@/lib/resources/audit'

vi.mock('react-i18next', async () => {
  const actual = await vi.importActual<Record<string, unknown>>('react-i18next')
  return {
    ...actual,
    useTranslation: () => ({
      t: (k: string, o?: Record<string, unknown>) =>
        o ? `${k}(${Object.entries(o).map(([n, v]) => `${n}=${String(v)}`).join(',')})` : k,
    }),
  }
})

const state = vi.hoisted(() => ({
  entries: [] as unknown[],
  pageSize: 50,
  calls: [] as Array<{ cursor?: string; action?: string }>,
  gate: null as null | Promise<void>,
}))

vi.mock('@/lib/resources/audit', async (importOriginal) => {
  const actual = await importOriginal<typeof import('@/lib/resources/audit')>()
  return {
    ...actual,
    fetchAuditEntries: vi.fn(
      async (
        _orgId: string,
        filters?: AuditFilters,
        opts?: { limit?: number; cursor?: string },
      ) => {
        const items = state.entries as AuditEntry[]
        const action = filters?.action
        const matching = action
          ? action.endsWith('.*')
            ? items.filter((i) => i.action.startsWith(action.slice(0, -1)))
            : items.filter((i) => i.action === action)
          : items
        const start = opts?.cursor ? matching.findIndex((i) => i.id === opts.cursor) + 1 : 0
        const page = matching.slice(start, start + state.pageSize)
        const nextCursor =
          start + state.pageSize < matching.length ? (page[page.length - 1]?.id ?? null) : null
        state.calls.push({ cursor: opts?.cursor, action })
        if (opts?.cursor && state.gate) await state.gate
        return { entries: page, total: matching.length - start, nextCursor }
      },
    ),
  }
})

function entry(id: string, action: string): AuditEntry {
  return {
    id,
    orgId: 'org-1',
    actorId: 'usr-1',
    action,
    resourceType: 'member',
    resourceId: null,
    details: null,
    createdAt: new Date(Date.now() - 3600_000).toISOString(),
  } as AuditEntry
}

const mounted: Array<() => void> = []

function mount() {
  const container = document.createElement('div')
  document.body.appendChild(container)
  const root = createRoot(container)
  const tree: ReactElement = (
    <QueryClientProvider client={makeQueryClient()}>
      <MemoryRouter initialEntries={['/audit']}>
        <Audit />
      </MemoryRouter>
    </QueryClientProvider>
  )
  act(() => {
    root.render(tree)
  })
  const unmount = () =>
    act(() => {
      root.unmount()
      container.remove()
    })
  mounted.push(unmount)
  return {
    container,
    text: () => container.textContent ?? '',
    rows: () => container.querySelectorAll('tbody tr'),
    unmount,
  }
}

async function settle() {
  await flush()
  await flushTask()
}

function buttonByText(container: HTMLElement, needle: string): HTMLButtonElement | null {
  return (
    [...container.querySelectorAll('button')].find((b) => (b.textContent ?? '').includes(needle)) ?? null
  )
}

function inputById(container: HTMLElement, id: string): HTMLInputElement {
  const el = container.querySelector<HTMLInputElement>(`#${id}`)
  if (!el) throw new Error(`no input #${id}`)
  return el
}

function typeInto(input: HTMLInputElement, value: string) {
  const setter = Object.getOwnPropertyDescriptor(window.HTMLInputElement.prototype, 'value')?.set
  setter?.call(input, value)
  input.dispatchEvent(new Event('input', { bubbles: true }))
}

beforeEach(() => {
  state.entries = []
  state.pageSize = 50
  state.calls = []
  state.gate = null
  localStorage.clear()
  resetOrg()
  seedOrg()
})

afterEach(() => {
  while (mounted.length) mounted.pop()!()
  localStorage.clear()
})

describe('Audit trail', () => {
  it('renders the rows with their action, actor and resource', async () => {
    state.entries = [entry('01JAUDIT0000000000000000001', 'member.added')]

    const { container, text } = mount()
    await settle()

    expect(text()).toContain('audit.title')
    expect(container.querySelectorAll('tbody tr')).toHaveLength(1)
    expect(text()).toContain('member.added')
    expect(text()).toContain('audit.count(count=1)')
    expect(text()).not.toContain('common.errorTitle')
  })

  it('the header count is the FIRST page total — it does not shrink with the walk', async () => {
    state.pageSize = 2
    state.entries = [1, 2, 3, 4].map((n) => entry(`01JAUDIT000000000000000000${n}`, `member.e${n}`))

    const { container, text } = mount()
    await settle()
    expect(text()).toContain('audit.count(count=4)')

    const more = buttonByText(container, 'audit.loadMore')
    expect(more).not.toBeNull()
    await act(async () => {
      more!.click()
    })
    await settle()

    expect(container.querySelectorAll('tbody tr')).toHaveLength(4)
    expect(text()).toContain('audit.count(count=4)')
  })

  it('walks the keyset — load more asks for the rows after the last id', async () => {
    state.pageSize = 2
    state.entries = [1, 2, 3].map((n) => entry(`01JAUDIT000000000000000000${n}`, `member.e${n}`))

    const { container } = mount()
    await settle()
    expect(state.calls[0]!.cursor).toBeUndefined()

    await act(async () => {
      buttonByText(container, 'audit.loadMore')!.click()
    })
    await settle()

    expect(state.calls[1]!.cursor).toBe('01JAUDIT0000000000000000002')
    expect(container.querySelectorAll('tbody tr')).toHaveLength(3)
    expect(buttonByText(container, 'audit.loadMore')).toBeNull()
  })

  it('forwards the family.* filter to the wire — the page does not glob it itself', async () => {
    state.entries = [
      entry('01JAUDIT0000000000000000001', 'member.added'),
      entry('01JAUDIT0000000000000000002', 'POST /deployments'),
    ]

    const { container } = mount()
    await settle()

    const action = inputById(container, 'audit-action')
    await act(async () => {
      typeInto(action, 'member.*')
    })
    await act(async () => {
      buttonByText(container, 'audit.filters.apply')!.click()
    })
    await settle()

    expect(state.calls.at(-1)!.action).toBe('member.*')
    expect(container.querySelectorAll('tbody tr')).toHaveLength(1)
    expect(container.textContent).toContain('member.added')
  })

  it('drops a page whose walk changed under it — another filter set never lands under this header', async () => {
    state.pageSize = 2
    state.entries = [
      entry('01JAUDIT0000000000000000001', 'member.added'),
      entry('01JAUDIT0000000000000000002', 'member.removed'),
      entry('01JAUDIT0000000000000000003', 'POST /deployments'),
      entry('01JAUDIT0000000000000000004', 'POST /deployments'),
    ]

    const { container } = mount()
    await settle()
    expect(container.querySelectorAll('tbody tr')).toHaveLength(2)

    const gate = Promise.withResolvers<void>()
    state.gate = gate.promise
    await act(async () => {
      buttonByText(container, 'audit.loadMore')!.click()
    })
    await flush()

    const action = inputById(container, 'audit-action')
    await act(async () => {
      typeInto(action, 'member.*')
    })
    await act(async () => {
      buttonByText(container, 'audit.filters.apply')!.click()
    })
    await settle()

    expect(container.querySelectorAll('tbody tr')).toHaveLength(2)
    expect(container.textContent).toContain('member.added')

    await act(async () => {
      gate.resolve()
    })
    await settle()

    expect(container.querySelectorAll('tbody tr')).toHaveLength(2)
    expect(container.textContent).not.toContain('POST /deployments')
  })
})
