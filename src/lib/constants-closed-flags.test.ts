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
