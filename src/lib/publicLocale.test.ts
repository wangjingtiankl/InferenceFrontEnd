import { describe, expect, it } from 'vitest'
import {
  EN_PREFIX,
  EN_PUBLIC_PATHS,
  PUBLIC_PATHS,
  isEnPublicPath,
  isPublicPath,
  localizedPublicPath,
  toEnPath,
  toZhPath,
  urlLocale,
} from './publicLocale'

describe('PUBLIC_PATHS ↔ EN_PUBLIC_PATHS 配对', () => {
  it('每个 zh 公开路径都有英文变体，且往返映射封闭', () => {
    expect(EN_PUBLIC_PATHS).toEqual(PUBLIC_PATHS.map((p) => (p === '/' ? EN_PREFIX : `${EN_PREFIX}${p}`)))
    for (const p of PUBLIC_PATHS) {
      expect(toZhPath(toEnPath(p))).toBe(p)
    }
  })
})

describe('isPublicPath / isEnPublicPath', () => {
  it('zh 公开路径、/en 变体都是公开页', () => {
    for (const p of PUBLIC_PATHS) expect(isPublicPath(p)).toBe(true)
    for (const p of EN_PUBLIC_PATHS) expect(isPublicPath(p)).toBe(true)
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
    expect(localizedPublicPath('/', '/deployments?selectGpu=1')).toBe('/deployments?selectGpu=1')
  })
})
