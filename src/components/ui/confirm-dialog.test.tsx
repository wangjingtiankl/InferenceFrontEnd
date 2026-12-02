import { act } from 'react'
import { createRoot } from 'react-dom/client'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { flushTask } from '@/test/testkit'
import { ConfirmDialog, CONFIRM_TOKEN } from './confirm-dialog'

vi.mock('react-i18next', async () => {
  const actual = await vi.importActual<Record<string, unknown>>('react-i18next')
  return { ...actual, useTranslation: () => ({ t: (k: string) => `«${k}»` }) }
})

type Props = {
  open: boolean
  onConfirm: () => void
  onOpenChange?: (open: boolean) => void
  useDefaultLabels?: boolean
  variant?: 'destructive' | 'default'
  requirePhrase?: string
  loading?: boolean
}

async function renderDialog(props: Props) {
  const container = document.createElement('div')
  document.body.appendChild(container)
  const root = createRoot(container)
  const tree = (p: Props) => (
    <ConfirmDialog
      open={p.open}
      onOpenChange={p.onOpenChange ?? (() => {})}
      title="title"
      description="description"
      confirmText={p.useDefaultLabels ? undefined : 'Confirm'}
      cancelText={p.useDefaultLabels ? undefined : 'Cancel'}
      variant={p.variant}
      requirePhrase={p.requirePhrase}
      loading={p.loading}
      onConfirm={p.onConfirm}
    />
  )
  await act(async () => {
    root.render(tree(props))
  })
  await flushTask()
  return {
    rerender: async (p: Props) => {
      await act(async () => {
        root.render(tree(p))
      })
      await flushTask()
    },
    unmount: async () => {
      await act(async () => {
        root.unmount()
      })
    },
  }
}

function dialog(): HTMLElement {
  const el = document.querySelector('[role="dialog"]')
  if (!el) throw new Error('no dialog rendered')
  return el as HTMLElement
}

function buttonByText(scope: ParentNode, text: string): HTMLButtonElement {
  const btn = Array.from(scope.querySelectorAll('button')).find((b) => b.textContent === text)
  if (!btn) throw new Error(`no button "${text}"`)
  return btn as HTMLButtonElement
}

function phraseInput(): HTMLInputElement | null {
  return dialog().querySelector<HTMLInputElement>('#confirm-phrase')
}

function typeInto(input: HTMLInputElement, value: string) {
  const setter = Object.getOwnPropertyDescriptor(window.HTMLInputElement.prototype, 'value')?.set
  setter?.call(input, value)
  input.dispatchEvent(new Event('input', { bubbles: true }))
}

async function pressEnter() {
  await act(async () => {
    document.dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter', bubbles: true }))
  })
}

afterEach(() => {
  document.body.innerHTML = ''
})

describe('ConfirmDialog — tier 2 (the modal plus the consequence)', () => {
  it('the confirm button is live and a click confirms', async () => {
    const onConfirm = vi.fn()
    const { unmount } = await renderDialog({ open: true, onConfirm })

    const confirm = buttonByText(dialog(), 'Confirm')
    expect(confirm.disabled).toBe(false)
    await act(async () => {
      confirm.click()
    })
    expect(onConfirm).toHaveBeenCalledTimes(1)

    await unmount()
  })

  it('tier 2 has no token field at all', async () => {
    const { unmount } = await renderDialog({ open: true, onConfirm: vi.fn() })
    expect(phraseInput()).toBeNull()
    await unmount()
  })

  it('a non-destructive tier does not wear the danger colours', async () => {
    const { unmount } = await renderDialog({ open: true, onConfirm: vi.fn(), variant: 'default' })
    expect(dialog().querySelector('[class*="danger"]')).toBeNull()
    await unmount()
  })
})

describe('ConfirmDialog — tier 3 (the typed token)', () => {
  it('the confirm button stays disabled until the token is typed', async () => {
    const onConfirm = vi.fn()
    const { unmount } = await renderDialog({
      open: true,
      onConfirm,
      variant: 'destructive',
      requirePhrase: CONFIRM_TOKEN.revoke,
    })

    const input = phraseInput()
    expect(input).not.toBeNull()
    expect(buttonByText(dialog(), 'Confirm').disabled).toBe(true)

    await act(async () => {
      typeInto(input!, 'nope')
    })
    expect(buttonByText(dialog(), 'Confirm').disabled).toBe(true)

    await act(async () => {
      typeInto(input!, CONFIRM_TOKEN.revoke)
    })
    const confirm = buttonByText(dialog(), 'Confirm')
    expect(confirm.disabled).toBe(false)
    await act(async () => {
      confirm.click()
    })
    expect(onConfirm).toHaveBeenCalledTimes(1)

    await unmount()
  })

  it('Enter cannot skip the gate — and confirms once the token matches', async () => {
    const onConfirm = vi.fn()
    const { unmount } = await renderDialog({
      open: true,
      onConfirm,
      variant: 'destructive',
      requirePhrase: CONFIRM_TOKEN.cancel,
    })

    const input = phraseInput()!
    input.focus()
    await act(async () => {
      typeInto(input, 'nope')
    })
    await pressEnter()
    expect(onConfirm).not.toHaveBeenCalled()

    await act(async () => {
      typeInto(input, CONFIRM_TOKEN.cancel)
    })
    await pressEnter()
    expect(onConfirm).toHaveBeenCalledTimes(1)

    await unmount()
  })

  it('the token resets when the dialog opens again', async () => {
    const onConfirm = vi.fn()
    const props: Props = {
      open: true,
      onConfirm,
      variant: 'destructive',
      requirePhrase: CONFIRM_TOKEN.revoke,
    }
    const { rerender, unmount } = await renderDialog(props)

    const input = phraseInput()!
    await act(async () => {
      typeInto(input, CONFIRM_TOKEN.revoke)
    })
    expect(buttonByText(dialog(), 'Confirm').disabled).toBe(false)

    await rerender({ ...props, open: false })
    await rerender({ ...props, open: true })

    expect(phraseInput()?.value).toBe('')
    expect(buttonByText(dialog(), 'Confirm').disabled).toBe(true)

    await unmount()
  })

  it('the reopened dialog never commits the old token — not even for one frame', async () => {
    const onConfirm = vi.fn()
    const props: Props = {
      open: true,
      onConfirm,
      variant: 'destructive',
      requirePhrase: CONFIRM_TOKEN.revoke,
    }
    const { rerender, unmount } = await renderDialog(props)

    const input = phraseInput()!
    await act(async () => {
      typeInto(input, CONFIRM_TOKEN.revoke)
    })
    expect(buttonByText(dialog(), 'Confirm').disabled).toBe(false)

    const assigned: string[] = []
    const proto = window.HTMLInputElement.prototype
    const desc = Object.getOwnPropertyDescriptor(proto, 'value')!
    const original = desc.set!
    Object.defineProperty(proto, 'value', {
      ...desc,
      set(v: string) {
        assigned.push(v)
        original.call(this, v)
      },
    })

    try {
      await rerender({ ...props, open: false })
      await rerender({ ...props, open: true })
      await flushTask()
    } finally {
      Object.defineProperty(proto, 'value', desc)
    }

    expect(assigned).not.toContain(CONFIRM_TOKEN.revoke)
    expect(phraseInput()?.value).toBe('')
    expect(buttonByText(dialog(), 'Confirm').disabled).toBe(true)

    await unmount()
  })

  it('an EMPTY token fails closed — the gate never unlocks on a blank phrase', async () => {
    const onConfirm = vi.fn()
    const { unmount } = await renderDialog({
      open: true,
      onConfirm,
      variant: 'destructive',
      requirePhrase: '',
    })

    expect(buttonByText(dialog(), 'Confirm').disabled).toBe(true)
    const input = phraseInput()!
    await act(async () => {
      typeInto(input, '   ')
    })
    expect(buttonByText(dialog(), 'Confirm').disabled).toBe(true)
    await pressEnter()
    expect(onConfirm).not.toHaveBeenCalled()

    await unmount()
  })

  it('uses i18n defaults when labels are omitted and blocks Escape/backdrop dismissal while loading', async () => {
    const onOpenChange = vi.fn()
    const { unmount } = await renderDialog({
      open: true,
      onConfirm: vi.fn(),
      onOpenChange,
      useDefaultLabels: true,
      loading: true,
    })

    expect(buttonByText(dialog(), '«common.confirm»').disabled).toBe(true)
    expect(buttonByText(dialog(), '«common.cancel»').disabled).toBe(true)

    await act(async () => {
      document.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true }))
    })
    const backdrop = document.querySelector<HTMLButtonElement>('[aria-label="«common.close»"]')
    await act(async () => {
      backdrop?.click()
    })
    expect(onOpenChange).not.toHaveBeenCalled()

    await unmount()
  })
})
