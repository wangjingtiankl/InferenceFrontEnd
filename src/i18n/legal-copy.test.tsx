import { act } from 'react'
import { createRoot } from 'react-dom/client'
import { MemoryRouter } from 'react-router-dom'
import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import { describe, expect, it } from 'vitest'
import type { ReactElement } from 'react'
import i18n from './index'
import en from '@/locales/en.json'
import zh from '@/locales/zh.json'
import { PrivacyPage, TermsPage } from '@/pages/legal'

const CJK = /[\u3000-\u303f\u3400-\u4dbf\u4e00-\u9fff\uf900-\ufaff\ufe30-\ufe4f\uff00-\uffef]/

const SRC = join(import.meta.dirname, '..')

type LegalDoc = typeof zh.legal.privacy

function collect(node: unknown, path: string, out: Array<[string, string]>): void {
  if (typeof node === 'string') out.push([path, node])
  else if (Array.isArray(node)) node.forEach((v, i) => collect(v, `${path}[${i}]`, out))
  else if (node && typeof node === 'object')
    for (const [k, v] of Object.entries(node as Record<string, unknown>)) collect(v, path ? `${path}.${k}` : k, out)
}

function legalText(src: Record<string, unknown>): string {
  const out: Array<[string, string]> = []
  collect(src.legal, 'legal', out)
  return out.map(([, text]) => text).join('\n')
}

const stripComments = (src: string) => src.replace(/\/\*[\s\S]*?\*\//g, '').replace(/^\s*\/\/.*$/gm, '')

function render(node: ReactElement): HTMLElement {
  const container = document.createElement('div')
  document.body.appendChild(container)
  const root = createRoot(container)
  act(() => {
    root.render(node)
  })
  return container
}

describe('legal copy lives in the locale', () => {
  it('en legal.* carries no CJK characters', () => {
    const out: Array<[string, string]> = []
    collect((en as Record<string, unknown>).legal, 'legal', out)
    expect(out.length, 'en 的 legal.* 几乎是空的').toBeGreaterThan(10)
    for (const [path, text] of out) expect(text, `en.${path} 还留着中文`).not.toMatch(CJK)
  })

  it('src/pages/legal.tsx holds no CJK outside comments', () => {
    const code = stripComments(readFileSync(join(SRC, 'pages/legal.tsx'), 'utf8'))
    expect(code, 'legal.tsx 里还有硬编码中文').not.toMatch(CJK)
  })

  it('zh and en keep the same clauses — nothing added, nothing dropped', () => {
    const shape = (doc: LegalDoc) =>
      doc.sections.map((s) => ({ items: s.items?.length ?? 0, paragraphs: s.paragraphs?.length ?? 0 }))
    for (const page of ['privacy', 'terms'] as const) {
      const zhDoc = zh.legal[page]
      const enDoc = en.legal[page]
      expect(enDoc.sections.length, `en 的 ${page} 条款节数对不上`).toBe(zhDoc.sections.length)
      expect(shape(enDoc), `en 的 ${page} 条款条数对不上`).toEqual(shape(zhDoc))
      expect(enDoc.title).not.toBe('')
      expect(enDoc.updated).not.toBe('')
      expect(enDoc.intro.length).toBeGreaterThan(20)
    }
  })

  it('the dates and the numbers survive the translation', () => {
    const enText = legalText(en as Record<string, unknown>)
    const zhText = legalText(zh as Record<string, unknown>)
    expect(enText).toContain('September 12, 2026')
    expect(enText).toContain('October 10, 2026')
    expect(zhText).toContain('2026 年 9 月 12 日')
    expect(zhText).toContain('2026 年 10 月 10 日')
    expect(enText).toContain('15 business days')
    expect(zhText).toContain('15 个工作日')
    expect(enText).toContain('12 months')
    expect(zhText).toContain('12 个月')
  })
})

describe('the public legal routes render the locale they are on', () => {
  it('the English route renders the English privacy policy', async () => {
    await act(async () => {
      await i18n.changeLanguage('en')
    })
    const container = render(
      <MemoryRouter>
        <PrivacyPage />
      </MemoryRouter>,
    )
    const main = container.querySelector('main')
    expect(main?.querySelector('h1')?.textContent).toBe('Privacy Policy')
    expect(main?.textContent).toContain('Effective date: September 12, 2026')
    expect(main?.textContent).not.toMatch(CJK)
    const footer = container.querySelector('footer')
    expect(footer?.textContent).toContain('© 2026 Togence')
    expect(footer?.textContent).toContain('蜀ICP备2025171500号-2')
  })

  it('the English route renders the English terms of service', async () => {
    await act(async () => {
      await i18n.changeLanguage('en')
    })
    const container = render(
      <MemoryRouter>
        <TermsPage />
      </MemoryRouter>,
    )
    const main = container.querySelector('main')
    expect(main?.querySelector('h1')?.textContent).toBe('Terms of Service')
    expect(main?.textContent).toContain('Effective date: October 10, 2026')
    expect(main?.textContent).not.toMatch(CJK)
  })

  it('the Chinese route still renders the Chinese text', async () => {
    await act(async () => {
      await i18n.changeLanguage('zh')
    })
    const container = render(
      <MemoryRouter>
        <PrivacyPage />
      </MemoryRouter>,
    )
    const main = container.querySelector('main')
    expect(main?.querySelector('h1')?.textContent).toBe('隐私政策')
    expect(main?.textContent).toContain('生效日期：2026 年 9 月 12 日')
  })
})
