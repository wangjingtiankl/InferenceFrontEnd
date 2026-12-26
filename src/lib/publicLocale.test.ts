import { describe, expect, it } from 'vitest'
import {
  EN_PREFIX,
  PUBLIC_PATHS,
  enRedirectTarget,
  isEnPublicPath,
  isPublicPath,
  localizedPublicPath,
  toEnPath,
  toZhPath,
  urlLocale,
} from './publicLocale'

describe('PUBLIC_PATHS ↔ 英文变体往返', () => {
  it('每个 zh 公开路径都有英文变体，且往返映射封闭', () => {
    for (const p of PUBLIC_PATHS) {
      expect(toEnPath(p)).toBe(p === '/' ? EN_PREFIX : `${EN_PREFIX}${p}`)
      expect(toZhPath(toEnPath(p))).toBe(p)
    }
  })
})

describe('isPublicPath / isEnPublicPath', () => {
  it('zh 公开路径、/en 变体都是公开页', () => {
    for (const p of PUBLIC_PATHS) expect(isPublicPath(p)).toBe(true)
    expect(isPublicPath('/en/login')).toBe(true)
  })

  it('/en 前缀只认完整段（/en-x 不算）', () => {
    expect(isEnPublicPath('/en')).toBe(true)
    expect(isEnPublicPath('/en/login')).toBe(true)
    expect(isEnPublicPath('/en/')).toBe(true)
    expect(isEnPublicPath('/en-x')).toBe(false)
    expect(isEnPublicPath('/enterprise')).toBe(false)
  })

  it('控制台路由不是公开页', () => {
    expect(isPublicPath('/dashboard')).toBe(false)
    expect(isPublicPath('/models')).toBe(false)
  })

  it('每个公开路径的 /en 变体都是公开页（含裸 /en 与 /en/）', () => {
    for (const p of PUBLIC_PATHS) expect(isPublicPath(toEnPath(p))).toBe(true)
    expect(isPublicPath('/en')).toBe(true)
    expect(isPublicPath('/en/')).toBe(true)
  })

  it('/en 前缀的控制台与未知路径不是公开页', () => {
    expect(isPublicPath('/en/dashboard')).toBe(false)
    expect(isPublicPath('/en/deployments')).toBe(false)
    expect(isPublicPath('/en/training/abc')).toBe(false)
    expect(isPublicPath('/en/no-such-page')).toBe(false)
    expect(isPublicPath('/en-x')).toBe(false)
  })
})

describe('urlLocale', () => {
  it('/en/* 强制 en，其余交给用户偏好（null）', () => {
    expect(urlLocale('/en')).toBe('en')
    expect(urlLocale('/en/login')).toBe('en')
    expect(urlLocale('/')).toBeNull()
    expect(urlLocale('/login')).toBeNull()
    expect(urlLocale('/dashboard')).toBeNull()
  })
})

describe('enRedirectTarget', () => {
  it('去一段 /en 前缀并保留 search 与 hash', () => {
    expect(enRedirectTarget('/en/dashboard', '?a=1', '#h')).toBe('/dashboard?a=1#h')
    expect(enRedirectTarget('/en/dashboard')).toBe('/dashboard')
    expect(enRedirectTarget('/en')).toBe('/')
    expect(enRedirectTarget('/en/')).toBe('/')
    expect(enRedirectTarget('/en/', '?a=1', '#h')).toBe('/?a=1#h')
  })

  it('/en/en/models 一次去一段、两跳收敛到 /models', () => {
    const first = enRedirectTarget('/en/en/models')
    expect(first).toBe('/en/models')
    expect(first === null ? null : enRedirectTarget(first)).toBe('/models')
  })

  it('协议相对、反斜杠、空白与编码前导斜杠目标一律拒绝', () => {
    expect(enRedirectTarget('/en//evil.com')).toBeNull()
    expect(enRedirectTarget('/en///x')).toBeNull()
    expect(enRedirectTarget('/en/\\x')).toBeNull()
    expect(enRedirectTarget('/en/\\evil.com')).toBeNull()
    expect(enRedirectTarget('/en/%2f%2fevil.com')).toBeNull()
    expect(enRedirectTarget('/en/%2F%2Fevil.com')).toBeNull()
    expect(enRedirectTarget('/en/%5cevil.com')).toBeNull()
    expect(enRedirectTarget('/en/dash board')).toBeNull()
    expect(enRedirectTarget('/en/dashboard', '?next=\\evil')).toBeNull()
  })

  it('深层编码斜杠保留，非 /en 输入拒绝', () => {
    expect(enRedirectTarget('/en/models/a%2fb')).toBe('/models/a%2fb')
    expect(enRedirectTarget('/dashboard')).toBeNull()
    expect(enRedirectTarget('/enterprise/dashboard')).toBeNull()
    expect(enRedirectTarget('//evil.com')).toBeNull()
    expect(enRedirectTarget('')).toBeNull()
  })

  it('所有放行目标都是单斜杠开头且不含反斜杠或空白', () => {
    const allowed = [
      enRedirectTarget('/en/dashboard', '?a=1', '#h'),
      enRedirectTarget('/en/en/models'),
      enRedirectTarget('/en/models/a%2fb'),
      enRedirectTarget('/en'),
    ]
    for (const target of allowed) {
      expect(target).not.toBeNull()
      expect(target?.startsWith('//')).toBe(false)
      expect(target).toMatch(/^\/[^\s\\]*$/)
    }
  })
})

describe('localizedPublicPath', () => {
  it('英文页上的公开目标映射到 /en 变体', () => {
    expect(localizedPublicPath('/en', '/login')).toBe('/en/login')
    expect(localizedPublicPath('/en/login', '/register')).toBe('/en/register')
    expect(localizedPublicPath('/en/privacy', '/')).toBe('/en')
  })

  it('zh 页与控制台上的公开目标保持原样', () => {
    expect(localizedPublicPath('/', '/login')).toBe('/login')
    expect(localizedPublicPath('/login', '/terms')).toBe('/terms')
    expect(localizedPublicPath('/dashboard', '/login')).toBe('/login')
  })

  it('控制台目标永远原样返回', () => {
    expect(localizedPublicPath('/en', '/dashboard')).toBe('/dashboard')
    expect(localizedPublicPath('/', '/deployments?new=1')).toBe('/deployments?new=1')
  })
})
