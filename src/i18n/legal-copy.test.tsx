// 公开法律页（/privacy、/terms、/en/privacy、/en/terms）按语言出文案。
// 旧实现把条款硬编码在 legal.tsx 里 —— 英文路由 /en/privacy 读到的还是中文条款。
// 这份守卫钉住四件事：en 的 legal.* 里不留中文；legal.tsx 里不留硬编码中文
// （注释除外 —— 注释是给人看的，不是给人读的）；zh/en 两份条款结构一一对应
// （不增不减条款）；英文路由真的渲染英文条款。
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

/** CJK 统一表意文字 + 中文标点 —— 英文条款里出现任何一个都算漏。 */
const CJK = /[\u3000-\u303f\u3400-\u4dbf\u4e00-\u9fff\uf900-\ufaff\ufe30-\ufe4f\uff00-\uffef]/

const SRC = join(import.meta.dirname, '..')

type LegalDoc = typeof zh.legal.privacy

function collect(node: unknown, path: string, out: Array<[string, string]>): void {
  if (typeof node === 'string') out.push([path, node])
  else if (Array.isArray(node)) node.forEach((v, i) => collect(v, `${path}[${i}]`, out))
  else if (node && typeof node === 'object')
    for (const [k, v] of Object.entries(node as Record<string, unknown>)) collect(v, path ? `${path}.${k}` : k, out)
}

/** 把 legal.* 摊平成一段可检索的文本（不走 JSON 序列化 —— token 守卫禁它）。 */
function legalText(src: Record<string, unknown>): string {
  const out: Array<[string, string]> = []
  collect(src.legal, 'legal', out)
  return out.map(([, text]) => text).join('\n')
}

/** 去掉块注释与行注释 —— 剩下的才是会渲染给人看的东西。 */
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
    // 只比结构（每节几条），不比对标题文字 —— 标题要翻译，节数不能变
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
    // 生效日期
    expect(enText).toContain('September 12, 2026')
    expect(enText).toContain('October 10, 2026')
    expect(zhText).toContain('2026 年 9 月 12 日')
    expect(zhText).toContain('2026 年 10 月 10 日')
    // 响应时限与责任上限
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
    // 正文里一个中文字都不能有（备案号在页脚，是备案机关的登记号，不在此列）
    expect(main?.textContent).not.toMatch(CJK)
    // 页脚复用 landing.footer.* —— 与落地页同一套备案号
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
