import { afterEach, describe, expect, it } from 'vitest'
import { applyLandingMeta } from './meta'

const originalTitle = document.title

afterEach(() => {
  document.title = originalTitle
  for (const selector of [
    'meta[name="description"]',
    'meta[property="og:title"]',
    'meta[property="og:description"]',
    'meta[property="og:locale"]',
    'meta[property="og:image"]',
    'meta[name="twitter:title"]',
    'meta[name="twitter:description"]',
    'meta[name="twitter:image"]',
  ]) {
    document.head.querySelector(selector)?.remove()
  }
})

describe('landing page metadata', () => {
  it('creates missing metadata and keeps the tab title in sync', () => {
    applyLandingMeta({ title: '模型你选，剩下的交给我们。', description: '中文描述', locale: 'zh' })

    expect(document.title).toBe('Togence — 模型你选，剩下的交给我们。')
    expect(document.head.querySelector('meta[name="description"]')?.getAttribute('content')).toBe('中文描述')
    expect(document.head.querySelector('meta[property="og:title"]')?.getAttribute('content')).toBe('模型你选，剩下的交给我们。')
    expect(document.head.querySelector('meta[property="og:description"]')?.getAttribute('content')).toBe('中文描述')
    expect(document.head.querySelector('meta[property="og:locale"]')?.getAttribute('content')).toBe('zh_CN')
    expect(document.head.querySelector('meta[property="og:image"]')?.getAttribute('content')).toBe('https://togence.com/og-card.png')
    expect(document.head.querySelector('meta[name="twitter:image"]')?.getAttribute('content')).toBe('https://togence.com/og-card.png')
  })

  it('updates existing metadata when the language changes', () => {
    applyLandingMeta({ title: '模型你选，剩下的交给我们。', description: '中文描述', locale: 'zh' })
    applyLandingMeta({ title: 'You pick the model, we take it from there.', description: 'English description', locale: 'en' })

    expect(document.title).toBe('Togence — You pick the model, we take it from there.')
    expect(document.head.querySelector('meta[name="description"]')?.getAttribute('content')).toBe('English description')
    expect(document.head.querySelector('meta[property="og:title"]')?.getAttribute('content')).toBe('You pick the model, we take it from there.')
    expect(document.head.querySelector('meta[property="og:description"]')?.getAttribute('content')).toBe('English description')
    expect(document.head.querySelector('meta[property="og:locale"]')?.getAttribute('content')).toBe('en_US')
    expect(document.head.querySelector('meta[property="og:image"]')?.getAttribute('content')).toBe('https://togence.com/og-card-en.png')
    expect(document.head.querySelector('meta[name="twitter:title"]')?.getAttribute('content')).toBe('You pick the model, we take it from there.')
    expect(document.head.querySelector('meta[name="twitter:image"]')?.getAttribute('content')).toBe('https://togence.com/og-card-en.png')
    expect(document.head.querySelectorAll('meta[name="description"]')).toHaveLength(1)
  })
})
