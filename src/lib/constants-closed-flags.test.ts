// 构建期关闭开关的烘焙 —— VITE_AUTH_CLOSED 与 VITE_REGISTRATION_CLOSED 各管各的。
//
// 事故形态（2026-10-25）：线上后端只关了注册（AUTH_REGISTRATION_OPEN=false），控制台
// 侧若把两枚开关接成同一枚，就会出现两种坏法 —— 都关（登录也被关掉，老客户登不进去）
// 或都不关（注册表单照旧挂在墙上）。所以这里钉住的是**接线**，不是文案：环境变量的值
// 到常量的那一步，两个开关各自独立。
//
// 动态 import 是故意的：常量的值在模块求值时就被烘焙，静态 import 会把未设开关的
// 那一刻定死 —— 想测「设了开关之后」只能重新求值一次模块（边界用例）。
import { afterEach, describe, expect, it, vi } from 'vitest'

afterEach(() => {
  vi.unstubAllEnvs()
  vi.resetModules()
})

async function loadFlags() {
  vi.resetModules()
  return import('@/lib/constants')
}

describe('关闭开关的烘焙', () => {
  it('VITE_REGISTRATION_CLOSED 只关注册，登录开关不受影响', async () => {
    vi.stubEnv('VITE_REGISTRATION_CLOSED', 'true')
    const { AUTH_CLOSED, REGISTRATION_CLOSED } = await loadFlags()

    expect(REGISTRATION_CLOSED).toBe(true)
    expect(AUTH_CLOSED, '注册关闭不等于登录关闭').toBe(false)
  })

  it('VITE_AUTH_CLOSED 仍然连登录一起关', async () => {
    vi.stubEnv('VITE_AUTH_CLOSED', 'true')
    const { AUTH_CLOSED, REGISTRATION_CLOSED } = await loadFlags()

    expect(AUTH_CLOSED).toBe(true)
    expect(REGISTRATION_CLOSED, '登录全关时不必再单独关注册').toBe(false)
  })

  it('都没设时两枚开关都是关（默认开着注册与登录）', async () => {
    const { AUTH_CLOSED, REGISTRATION_CLOSED } = await loadFlags()

    expect(AUTH_CLOSED).toBe(false)
    expect(REGISTRATION_CLOSED).toBe(false)
  })
})
