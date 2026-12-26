import { act } from 'react'
import { createRoot } from 'react-dom/client'
import { afterEach, describe, expect, it } from 'vitest'
import { Button } from './button'

const mounted: Array<() => void> = []

function mount(node: React.ReactNode) {
  const container = document.createElement('div')
  document.body.appendChild(container)
  const root = createRoot(container)
  act(() => {
    root.render(node)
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

describe('Button destructive variants', () => {
  it('destructive-outline is a weak red outline, not the solid danger fill', () => {
    const container = mount(<Button variant="destructive-outline">Revoke</Button>)
    const button = container.querySelector('button')!
    expect(button.className).toContain('border-enterprise-danger')
    expect(button.className).toContain('text-enterprise-danger')
    expect(button.className).toContain('bg-transparent')
    expect(button.className).not.toContain('bg-enterprise-danger text-enterprise-on-accent')
  })

  it('destructive stays the solid fill reserved for final confirmation', () => {
    const container = mount(<Button variant="destructive">Confirm revoke</Button>)
    const button = container.querySelector('button')!
    expect(button.className).toContain('bg-enterprise-danger')
    expect(button.className).toContain('text-enterprise-on-accent')
  })
})
