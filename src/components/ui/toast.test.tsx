import { act } from 'react'
import { createRoot } from 'react-dom/client'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { ToastProvider, useToast } from './toast'

vi.mock('react-i18next', async () => {
  const actual = await vi.importActual<Record<string, unknown>>('react-i18next')
  return { ...actual, useTranslation: () => ({ t: (key: string) => key }) }
})

const mounted: Array<() => void> = []

function Trigger() {
  const { toast } = useToast()
  return <button onClick={() => toast({ variant: 'success', title: 'Saved' })}>show toast</button>
}

afterEach(() => {
  for (const unmount of mounted.splice(0)) unmount()
  document.body.innerHTML = ''
})

describe('ToastProvider accessibility', () => {
  it('keeps the live region unlabeled and announces each toast with its own role', () => {
    const container = document.createElement('div')
    document.body.appendChild(container)
    const root = createRoot(container)
    act(() => root.render(<ToastProvider><Trigger /></ToastProvider>))
    const liveRegion = document.querySelector<HTMLElement>('[aria-live="polite"]')!

    expect(liveRegion).not.toBeNull()
    expect(liveRegion.hasAttribute('aria-label')).toBe(false)
    act(() => container.querySelector('button')!.click())
    expect(document.querySelector('[role="status"]')?.textContent).toContain('Saved')

    mounted.push(() => act(() => {
      root.unmount()
      container.remove()
    }))
  })
})
