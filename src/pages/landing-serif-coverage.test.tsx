// 落地页衬线标题的字形覆盖守卫（`src/index.css` 的「公开页首屏大标题例外」）。
// zh 下 `.landing-shell h1` 被指回衬线栈，而 `Noto Serif SC` 只有 326 字的子集
// （完整字体 15MB/weight，装不起）。子集缺字时浏览器逐字回退，标题会变成衬线与黑体
// 混排 —— 编译、lint、快照全都不报错，只有人眼能看见。所以例外只放开 hero h1：
// 全页标题的 133 个汉字里有 47 个不在子集内，h1 的那几个在。
// 这里把「h1 字形 ⊆ 子集」钉成机器断言：改 hero 标题文案即会红。
// 覆盖集合直接从 woff2 的 cmap 读（node 自带 brotli，无新依赖），不维护第二份字符清单。
// 选择器与 CSS 那条规则手工同步 —— 放开更多标题时，改这一处即可看到还剩哪些字缺。
import { act } from 'react'
import { createRoot } from 'react-dom/client'
import type { ReactElement } from 'react'
import { readFileSync } from 'node:fs'
import { brotliDecompressSync } from 'node:zlib'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { MemoryRouter } from 'react-router-dom'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import i18n from '@/i18n'
import { flush } from '@/test/testkit'
import { Landing } from './Landing'
import { useAuth } from '@/stores/auth'

vi.mock('@/lib/resources/announcements', async (importOriginal) => {
  const actual = await importOriginal<typeof import('@/lib/resources/announcements')>()
  return { ...actual, fetchPublicAnnouncements: vi.fn(async () => []) }
})

// 视觉层效果组件不进 jsdom —— canvas/WebGL 没有实现，stub 为 null。
vi.mock('@/components/StreamAmbience', () => ({ StreamAmbience: () => null }))
vi.mock('@/components/DemoVideoModal', () => ({ DemoVideoModal: () => null }))
vi.mock('@/components/ContactModal', () => ({ ContactModal: () => null }))
vi.mock('@/components/ui/theme-toggle', () => ({ ThemeToggle: () => null }))
vi.mock('@/components/LanguageSwitch', () => ({ LanguageSwitch: () => null }))

if (typeof window !== 'undefined' && !window.matchMedia) {
  window.matchMedia = ((query: string) => ({
    matches: false,
    media: query,
    addEventListener: () => {},
    removeEventListener: () => {},
    addListener: () => {},
    removeListener: () => {},
    onchange: null,
    dispatchEvent: () => false,
  })) as typeof window.matchMedia
}

const SUBSET = 'public/fonts/noto-serif-sc-subset.woff2'

// WOFF2 表目录里 cmap 未被 transform，字节在解压流里原样出现，所以能直接解析 format 4/12/13。
function subsetCodepoints(file: string): Set<number> {
  const buf = readFileSync(file)
  if (buf.toString('latin1', 0, 4) !== 'wOF2') throw new Error(`${file}: not woff2`)
  const KNOWN = [
    'cmap', 'head', 'hhea', 'hmtx', 'maxp', 'name', 'OS/2', 'post', 'cvt ', 'fpgm', 'glyf', 'loca',
    'prep', 'CFF ', 'VORG', 'EBDT', 'EBLC', 'gasp', 'hdmx', 'kern', 'LTSH', 'PCLT', 'VDMX', 'vhea',
    'vmtx', 'BASE', 'GDEF', 'GPOS', 'GSUB', 'EBSC', 'JSTF', 'MATH', 'CBDT', 'CBLC', 'COLR', 'CPAL',
    'SVG ', 'sbix', 'acnt', 'avar', 'bdat', 'bloc', 'bsln', 'cvar', 'fdsc', 'feat', 'fmtx', 'fvar',
    'gvar', 'hsty', 'just', 'lcar', 'mort', 'morx', 'opbd', 'prop', 'trak', 'Zapf', 'Silf', 'Glat',
    'Gloc', 'Feat', 'Sill',
  ]
  let p = 48
  const byte = () => {
    const b = buf[p++]
    if (b === undefined) throw new Error(`${file}: truncated`)
    return b
  }
  const read128 = () => {
    let v = 0
    for (let k = 0; k < 5; k++) {
      const b = byte()
      v = (v << 7) | (b & 0x7f)
      if (!(b & 0x80)) return v >>> 0
    }
    throw new Error('bad UIntBase128')
  }
  const dir: Array<{ tag: string; len: number }> = []
  for (let i = 0, n = buf.readUInt16BE(12); i < n; i++) {
    const flags = byte()
    const idx = flags & 0x3f
    let tag: string
    if (idx === 63) { tag = buf.toString('latin1', p, p + 4); p += 4 } else tag = KNOWN[idx] ?? `?${idx}`
    const orig = read128()
    // transformLength 只在「该表真的被转置过」时出现：glyf/loca 的 null 变换是版本 3，
    // 其余表是版本 0（cmap 因此恒为原样字节，可直接解析）。
    const version = (flags >> 6) & 3
    const transformed = tag === 'glyf' || tag === 'loca' ? version === 0 : version === 3
    dir.push({ tag: tag.trim(), len: transformed ? read128() : orig })
  }
  const data = brotliDecompressSync(buf.subarray(p))
  const offsets: Record<string, number> = {}
  let off = 0
  for (const e of dir) { offsets[e.tag] = off; off += e.len }
  const start = offsets.cmap
  if (start === undefined) throw new Error(`${file}: no cmap table`)
  const u16 = (o: number) => data.readUInt16BE(start + o)
  const u32 = (o: number) => data.readUInt32BE(start + o)
  const out = new Set<number>()
  for (let i = 0, n = u16(2); i < n; i++) {
    const sub = u32(4 + i * 8 + 4)
    const format = u16(sub)
    if (format === 4) {
      const segX2 = u16(sub + 6)
      const endO = sub + 14
      const startO = endO + segX2 + 2
      // endCode[] + reservedPad(2) + startCode[] + idDelta[] 之后才是 idRangeOffset[]
      const rangeO = startO + segX2 * 2
      for (let s = 0; s < segX2 / 2; s++) {
        const end = u16(endO + s * 2)
        const first = u16(startO + s * 2)
        const range = data.readUInt16BE(start + rangeO + s * 2)
        for (let cp = first; cp <= end && cp !== 0xffff; cp++) {
          const g = range === 0 ? cp : data.readUInt16BE(start + rangeO + s * 2 + (cp - first) * 2)
          if (g !== 0) out.add(cp)
        }
      }
    } else if (format === 12 || format === 13) {
      const groups = u32(sub + 8)
      for (let gi = 0; gi < groups; gi++) {
        const o = sub + 12 + gi * 12
        if (u32(o + 8) !== 0) for (let cp = u32(o); cp <= u32(o + 4); cp++) out.add(cp)
      }
    } else if (format === 6) {
      const first = u16(sub + 6)
      const cnt = u16(sub + 8)
      for (let j = 0; j < cnt; j++) if (data[start + sub + 10 + j]) out.add(first + j)
    }
  }
  return out
}

const mounted: Array<() => void> = []

async function mountZh() {
  await i18n.changeLanguage('zh')
  const container = document.createElement('div')
  document.body.appendChild(container)
  const root = createRoot(container)
  const tree: ReactElement = (
    <QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}>
      <MemoryRouter initialEntries={['/']}>
        <Landing />
      </MemoryRouter>
    </QueryClientProvider>
  )
  act(() => { root.render(tree) })
  await flush()
  await act(async () => { await new Promise((r) => setTimeout(r, 0)) })
  mounted.push(() => act(() => { root.unmount(); container.remove() }))
  return container
}

describe('落地页衬线标题的字形覆盖', () => {
  beforeEach(() => {
    act(() => { useAuth.setState({ user: null, refresh: async () => {} } as never) })
  })
  afterEach(() => {
    while (mounted.length) mounted.pop()!()
  })

  it('子集本身读得出字形（解析器没坏）', () => {
    const cps = subsetCodepoints(SUBSET)
    expect(cps.has('你'.codePointAt(0)!)).toBe(true)
    expect(cps.has('龘'.codePointAt(0)!)).toBe(false)
    expect(cps.size).toBeGreaterThan(300)
  })

  it('zh 首屏大标题用到的汉字全在子集内（缺字即衬线/黑体逐字混排）', async () => {
    const container = await mountZh()
    // 与 src/index.css 的例外规则同一套选择器；h1 里的拉丁（curl / API）走 Source Serif 4，
    // 不受子集字数限制，故只核汉字。
    const heads = [...container.querySelectorAll('.landing-shell h1:not(.font-mono)')]
    const cps = subsetCodepoints(SUBSET)
    const missing = new Set<string>()
    const seen = new Set<number>()
    for (const el of heads) {
      for (const ch of el.textContent ?? '') {
        const cp = ch.codePointAt(0)!
        if (cp < 0x3400 || cp > 0x9fff) continue
        seen.add(cp)
        if (!cps.has(cp)) missing.add(ch)
      }
    }
    // 落地页只有一个 h1，且 i18n 未初始化时 t() 会返回 key 路径（纯 ASCII）——
    // 两条一起挡住「什么都没取到也算绿」。
    expect(heads).toHaveLength(1)
    expect(seen.size).toBeGreaterThan(4)
    expect([...missing], `衬线子集缺字：${[...missing].join('')}`).toEqual([])
  })
})
