// 文档↔代码的键漂移守卫（docs/landing-copy.md / docs/landing-calculator.md 的键名是契约，不是索引）。
//
// 事故形态：落地页的文案真源是 locale，但**主张分配表与批次记录钉的是键名** ——
// 文档里写着 `landing.pricing.tierNote`，实现里那个键改名或删了，文档不会报错：
// 那行字看着还是对的，主张映射却指空了，谁也看不出来。
// `docs/key-files.md` 是「部分索引」，故意不全；这两份落地页文档里的键名不是索引，是**契约**。
//
// 三条纪律：
// ① 文档点名的键必须在 locale 里找得到（简写 `mechanism.uc1Foot` 与通配 `landing.*` 按
//    **按顺序的子路径**解析；文件名 `hero.tsx` 与控制台的键 `deployments.desc` 不是这里的键，排除）。
// ② **退役的键**写进 RETIRED 名单，并断言它**确实不存在** —— 名单不是垃圾桶：
//    键复活了（有人加回来）或条目过期了（文档不再提它）都要红。
// ③ 只管**公开面**（`landing.*` / `calculator.*`）。控制台与法务页的键不在范围内 —— 那两页的文档是另一套。
import { describe, expect, it } from 'vitest'
import { readFileSync } from 'node:fs'
import { join } from 'node:path'

const LOCALES = ['zh', 'en'] as const
const DOCS = ['landing-copy.md', 'landing-calculator.md'] as const

/** 文档目录（src/pages → ../../docs）。 */
const docPath = (name: string) => join(import.meta.dirname, '..', '..', 'docs', name)

const loadLocale = (locale: (typeof LOCALES)[number]) =>
  JSON.parse(readFileSync(join(import.meta.dirname, '../locales', `${locale}.json`), 'utf8')) as Record<string, unknown>

/** 全部键路径（含容器与数组下标），例如 `landing.pricing.perUse.training.spec.0.k`。 */
function paths(node: unknown, prefix = ''): string[] {
  if (typeof node === 'string') return [prefix]
  if (Array.isArray(node)) return node.flatMap((item, i) => paths(item, `${prefix}.${i}`))
  if (node && typeof node === 'object') {
    const out: string[] = []
    for (const [key, item] of Object.entries(node)) {
      const child = prefix ? `${prefix}.${key}` : key
      out.push(child, ...paths(item, child))
    }
    return out
  }
  return []
}

/** 公开面的键路径集合（landing.* 与 calculator.*）。 */
const publicPaths = (locale: (typeof LOCALES)[number]): string[] => {
  const doc = loadLocale(locale)
  return [...paths(doc['landing'], 'landing'), ...paths(doc['calculator'], 'calculator')]
}

/** 路径里出现过的每一段（用于排除控制台的键与后端错误码）。 */
const publicSegments = (locale: (typeof LOCALES)[number]): Set<string> =>
  new Set(publicPaths(locale).flatMap((p) => p.split('.')))

/** 文件扩展名：文档里的 `hero.tsx` / `late.css` 是文件，不是键。 */
const FILE_EXTENSIONS = ['ts', 'tsx', 'js', 'mjs', 'css', 'json', 'yaml', 'yml', 'html', 'md', 'svg']

/**
 * 退役的键：文档提到它，是为了说明它已经退场（历史裁决）。
 * 键名 → 为什么退役。
 */
const RETIRED: Record<string, string> = {
  'self.idle': '2026-10-18 块 03 的自建列改轴：idle → ops（`self.ops`）',
  'ours.idle': '同上：ours.idle → ours.ops',
  'hero.topBadge': '旧 hero 徽章（现在只有 `hero.authBadges`）',
  'hero.exitLine': '旧 hero 收尾句',
  'mechanism.verifyNote': '已删的校验说明',
  'sovereignty.verifyNote': '已删的校验说明',
  'mechanism.useCase.pathNote': '已删的用例路径说明',
  'mechanism.curlCard': '2026-10-18 命令卡整张删除（含 curlCard.*）',
  'pricing.billingRule': '计费口径行已从落地页退场（现在只归控制台的 operator locale 本：`src/locales/operator.*.json`）',
  'pricing.packageRule': '包期规则行已退役',
  'landing.paths.comp1': '2026-10-18 第五块 paths 整块退场',
  'landing.how.loopNote': '已退役',
  'landing.hero.metrics.deploy10x': 'hero 指标块已退役',
  'landing.trust': 'trust 段整体删除（2026-10-14）',
  'landing.hero.closedLoop.footTop': '2026-10-23 首屏闭环图的顶部注脚删掉（用户点名）',
  'landing.hero.closedLoop.footBottom': '同上：顶部注脚第二行',
  'calculator.sh.rent': '2026-10-24 自建侧机器形态退役：设备那一行改成 `calculator.sh.machine`（读者自己填的月成本）',
  'calculator.shDetail.rent': '同上：设备那一行的口径文案改成 `calculator.shDetail.machine`',
  'calculator.rentHint': '2026-10-24 取数机制整体退场（读者自己填数，我们不替他取）',
  'calculator.rentSource': '2026-10-24 来源等级与那两条来源文案随取数机制一起退场',
  'calculator.cardsUnit': '2026-10-24 卡数下拉退役（读者只填一个数）',
  'calculator.selfHostCardLabel': '2026-10-24 卡型下拉退役',
  'calculator.selfHostCardsLabel': '2026-10-24 卡数下拉退役',
  'calculator.conclusionScopeDefault': '2026-10-24 没有「默认点值」了，作用域行按填没填分成两种写法',
  'calculator.conclusionScopeCustom': '同上：并成 `calculator.conclusionScope`',
  'calculator.stack.cloud-gpu': '2026-10-24 公开面不出现 GPU：键改名 cloud-self',
}

/**
 * 一个键名是不是真的存在：它的各段必须在某个公开键路径里**按顺序**出现。
 * 顺序而不是相邻：文档里 `perUse.spec` 指的是 `perUse.training.spec` 与 `perUse.eval.spec`
 * 两处（中间隔着 training / eval）—— 文档的简写本来就允许中间跳段，但顺序不能乱。
 */
const resolves = (token: string, allPaths: string[]): boolean => {
  const parts = token.split('.')
  return allPaths.some((path) => {
    const segments = path.split('.')
    let cursor = 0
    for (const part of parts) {
      const at = segments.indexOf(part, cursor)
      if (at === -1) return false
      cursor = at + 1
    }
    return true
  })
}

/** 从文档里抽出候选键名：反引号里的点分标识符，去掉文件名与控制台/后端的键。 */
const extract = (text: string, segments: Set<string>): string[] => {
  const found = new Set<string>()
  for (const match of text.matchAll(/`([a-z][A-Za-z0-9]*(?:\.[A-Za-z0-9*]+)+)`/g)) {
    const raw = match[1] ?? ''
    const parts = raw.split('.')
    const last = parts[parts.length - 1] ?? ''
    if (FILE_EXTENSIONS.includes(last)) continue
    if (!segments.has(parts[0] ?? '')) continue
    // 通配：`landing.*` / `mechanism.curlCard.*` —— 取前缀
    found.add(parts[parts.length - 1]?.endsWith('*') ? parts.slice(0, -1).join('.') : raw)
  }
  return [...found]
}

const docText = (name: (typeof DOCS)[number]) => readFileSync(docPath(name), 'utf8')

describe('文档点名的键必须真的存在', () => {
  const segments = publicSegments('zh')
  const allPaths = publicPaths('zh')

  for (const doc of DOCS) {
    it(`${doc}：点名的键都在 locale 里（或已登记为退役）`, () => {
      const text = docText(doc)
      const tokens = extract(text, segments)
      expect(tokens.length, '抽不到任何键名 —— 扫描规则坏了').toBeGreaterThan(10)
      const missing = tokens.filter((token) => !resolves(token, allPaths) && !(token in RETIRED))
      expect(missing, `${doc} 点名的键在 locale 里不存在（键改名了，文档没跟上）：${missing.join('、')}`).toEqual([])
    })
  }

  it('退役名单里的键必须真的不存在（复活了就是回退）', () => {
    const alive = Object.keys(RETIRED).filter((token) => resolves(token, allPaths))
    expect(alive, `这些键已经回到 locale 里了，把它们从 RETIRED 名单删掉：${alive.join('、')}`).toEqual([])
  })

  it('退役名单不许积灰：每一条都必须还在文档里被提到', () => {
    const text = DOCS.map((doc) => docText(doc)).join('\n')
    const stale = Object.keys(RETIRED).filter(
      (token) => !text.includes(`\`${token}\``) && !text.includes(`\`${token}.*\``),
    )
    expect(stale, `这些退役条目文档里已经不提了，删掉：${stale.join('、')}`).toEqual([])
  })

  it('两份 locale 的键路径一致（改名不许只改一边）', () => {
    expect(publicPaths('en').sort()).toEqual(publicPaths('zh').sort())
  })

  it('扫描真的读到了两份文档与两个命名空间（防改名后空转）', () => {
    for (const doc of DOCS) {
      const text = docText(doc)
      expect(text.length, `${doc} 读不到内容`).toBeGreaterThan(1000)
    }
    expect(extract(docText('landing-copy.md'), segments)).toContain('landing.pricing.tierNote')
    expect(extract(docText('landing-copy.md'), segments)).toContain('mechanism.uc1Foot')
    expect(extract(docText('landing-calculator.md'), segments)).toContain('calculator.ratioNote')
  })
})
