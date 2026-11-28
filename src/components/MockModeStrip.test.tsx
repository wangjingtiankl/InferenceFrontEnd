import { act } from 'react'
import { createRoot } from 'react-dom/client'
import type { Root } from 'react-dom/client'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { MockModeStrip } from '@/components/MockModeStrip'

vi.mock('react-i18next', () => ({
  useTranslation: () => ({ t: (k: string) => k }),
}))

let mockMode = true
vi.mock('@/lib/mockMode', () => ({
  get MOCK_MODE() {
    return mockMode
  },
}))

;(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true

let container: HTMLDivElement
let root: Root

beforeEach(() => {
  container = document.createElement('div')
  document.body.appendChild(container)
  root = createRoot(container)
})

afterEach(() => {
  act(() => root.unmount())
  container.remove()
})

function render(): string {
  act(() => {
    root.render(<MockModeStrip />)
  })
  return container.textContent ?? ''
}

describe('MOCK MODE 提示条', () => {
  it('mock 在服务时:条子出现,文案来自 layout.mockMode', () => {
    mockMode = true
    expect(render()).toContain('layout.mockMode')
    expect(container.querySelector('[role="status"]')).not.toBeNull()
    expect(container.querySelector('[aria-hidden="true"]')).not.toBeNull()
  })

  it('mock 不在服务时:什么都不渲染(生产构建与测试运行都是干净的 chrome)', () => {
    mockMode = false
    expect(render()).toBe('')
    expect(container.querySelector('[role="status"]')).toBeNull()
  })
})
