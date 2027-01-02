import { act } from 'react'
import { createRoot } from 'react-dom/client'
import { afterEach, describe, expect, it } from 'vitest'
import { PhoneAuthForm } from './PhoneAuthForm'

const mounted: Array<() => void> = []

function mount() {
  const container = document.createElement('div')
  document.body.appendChild(container)
  const root = createRoot(container)
  act(() => {
    root.render(<PhoneAuthForm mode="login" onDone={() => {}} />)
  })
  mounted.push(() =>
    act(() => {
      root.unmount()
      container.remove()
    }),
  )
  return container
}

afterEach(() => {
  while (mounted.length) mounted.pop()!()
  document.body.innerHTML = ''
})

describe('PhoneAuthForm card controls', () => {
  it('submit shares the rounded-control radius with the inputs and the send-code button', () => {
    const container = mount()
    const submit = container.querySelector<HTMLButtonElement>('button[type="submit"]')
    expect(submit).not.toBeNull()
    expect(submit!.className).toContain('!rounded-control')

    const phone = container.querySelector<HTMLInputElement>('#phone')
    expect(phone).not.toBeNull()
    expect(phone!.className).toContain('rounded-control')
  })

  it('disabled submit keeps the shared disabled tokens instead of disappearing', () => {
    const container = mount()
    const submit = container.querySelector<HTMLButtonElement>('button[type="submit"]')!
    expect(submit.disabled).toBe(true)
    expect(submit.className).toContain('disabled:bg-enterprise-raised')
    expect(submit.className).toContain('disabled:text-enterprise-subtle')
    expect(submit.className).toContain('disabled:border-enterprise-border')
  })
})
