// Route manifest — the ONE hand-maintained list of console top-level paths.
// Everything else derives from it: App.tsx index routes + alias redirects,
// desktop rail groups, mobile primary/overflow, command palette entries,
// breadcrumb labelMap/fallbacks/deep-roots. Add a route by adding one entry —
// nav.test.ts fails if a visible entry is unreachable from mobile chrome.
//
// Array order IS display order: solo first, then workflow, then resources
// (palette page order follows the same grouping).
export type NavItem = {
  to: string
  labelKey: string
  subKey: string
  keywords?: string
}

export type RouteMeta = NavItem & {
  /** 'solo' renders ungrouped above the groups (dashboard); 'hidden' = no rail entry. */
  group: 'solo' | 'workflow' | 'resources' | 'hidden'
  /** Mobile bottom-bar placement; 'none' = no mobile chrome entry (aliases). */
  mobile: 'primary' | 'overflow' | 'none'
  /** Legacy alias — App.tsx emits a PreserveRedirect instead of a page route. */
  redirectTo?: string
  /** Breadcrumb: allow >2-segment paths under this root (datasets kept for parity — no detail route today). */
  deep?: boolean
}

export const ROUTE_MANIFEST = [
  { to: '/dashboard', labelKey: 'nav.dashboard', subKey: 'nav.dashboardSub', keywords: 'zonglan dashboard zl 总览', group: 'solo', mobile: 'primary' },
  { to: '/datasets', labelKey: 'nav.dataPrep', subKey: 'nav.dataPrepSub', keywords: 'shujuzhunbei datasets sjzb 数据准备 数据集', group: 'workflow', mobile: 'primary', deep: true },
  { to: '/training', labelKey: 'nav.tuning', subKey: 'nav.tuningSub', keywords: 'moxing tiaoyou training tiaoyou lora 微调 训练', group: 'workflow', mobile: 'primary', deep: true },
  { to: '/eval', labelKey: 'nav.eval', subKey: 'nav.evalSub', keywords: 'pinggu eval evaluation benchmark dabi 评测 基准 对比', group: 'workflow', mobile: 'overflow' },
  { to: '/deployments', labelKey: 'nav.deploy', subKey: 'nav.deploySub', keywords: 'moxing shangxian deployments sx 模型上线 部署', group: 'workflow', mobile: 'primary', deep: true },
  { to: '/playground', labelKey: 'nav.integration', subKey: 'nav.integrationSub', keywords: 'yingyong jicheng playground jicheng 应用集成 演练场', group: 'workflow', mobile: 'primary' },
  { to: '/models', labelKey: 'nav.models', subKey: 'nav.modelsSub', keywords: 'moxing models mx 模型', group: 'resources', mobile: 'overflow', deep: true },
  { to: '/api-keys', labelKey: 'nav.keys', subKey: 'nav.keysSub', keywords: 'miyue miyao keys apikeys my 密钥', group: 'resources', mobile: 'overflow' },
  { to: '/members', labelKey: 'nav.members', subKey: 'nav.membersSub', keywords: 'chengyuan members org team cy 组织 成员 团队', group: 'resources', mobile: 'overflow' },
  { to: '/billing', labelKey: 'nav.billing', subKey: 'nav.billingSub', keywords: 'zhangdan billing zd 账单 费用 用量', group: 'resources', mobile: 'overflow' },
  { to: '/contracts', labelKey: 'nav.contracts', subKey: 'nav.contractsSub', keywords: 'hetong jiesuan contracts orders ht 合同 结算 订单 余额', group: 'resources', mobile: 'overflow' },
  { to: '/reservations', labelKey: 'nav.reservations', subKey: 'nav.reservationsSub', keywords: 'yuliurongliang reservations pool reserved capacity yl 预留容量 预留实例', group: 'resources', mobile: 'overflow' },
  { to: '/observability', labelKey: 'nav.observability', subKey: 'nav.observabilitySub', keywords: 'guanche guance observability gc 观测 监控', group: 'resources', mobile: 'overflow' },
  { to: '/gpu', labelKey: 'nav.gpu', subKey: 'nav.gpuSub', keywords: 'suanli gpu catalog slsc 算力市场', group: 'hidden', mobile: 'none', redirectTo: '/deployments?selectGpu=1' },
  { to: '/quantization', labelKey: 'nav.quantization', subKey: 'nav.quantizationSub', keywords: 'lianghua quantization lh 量化 瘦身', group: 'hidden', mobile: 'none', redirectTo: '/training?tab=quantize' },
] as const satisfies readonly RouteMeta[]

/** Absolute paths of visible (non-hidden) entries — App.tsx keys its component map by this. */
export type NavPath = Exclude<(typeof ROUTE_MANIFEST)[number], { group: 'hidden' }>['to']

const toNavItem = ({ to, labelKey, subKey, keywords }: RouteMeta): NavItem => ({ to, labelKey, subKey, keywords })
// Derivations read the widened RouteMeta view; the `as const` literals only feed NavPath above.
const manifest: readonly RouteMeta[] = ROUTE_MANIFEST
const visible = manifest.filter((e) => e.group !== 'hidden')

export const NAV_ITEMS: NavItem[] = visible.map(toNavItem)
export const HIDDEN_NAV_ITEMS: NavItem[] = manifest.filter((e) => e.group === 'hidden').map(toNavItem)

export const NAV_GROUPS: { headingKey: string; items: NavItem[] }[] = (
  ['workflow', 'resources'] as const
).map((g) => ({
  headingKey: `nav.groups.${g}`,
  items: visible.filter((e) => e.group === g).map(toNavItem),
}))

/** Mobile bottom bar — coverage of every NAV_ITEMS entry is asserted in nav.test.ts. */
export const MOBILE_PRIMARY: NavItem[] = visible.filter((e) => e.mobile === 'primary').map(toNavItem)
export const MOBILE_OVERFLOW: NavItem[] = visible.filter((e) => e.mobile === 'overflow').map(toNavItem)

/** Breadcrumb: roots allowed to have >2-segment paths (replaces the hand-kept secondaryRoots). */
export const DEEP_ROOTS: ReadonlySet<string> = new Set(visible.filter((e) => e.deep).map((e) => e.to.slice(1)))

/** Breadcrumb: hidden alias segment → friendly root crumb pointing at the redirect target. */
export const HIDDEN_FALLBACKS: Record<string, { to: string; labelKey: string }> = Object.fromEntries(
  manifest.filter((e) => e.group === 'hidden').map((e) => {
    const target = manifest.find((v) => v.to === e.redirectTo?.split('?')[0])
    return [e.to.slice(1), { to: e.redirectTo ?? e.to, labelKey: target?.labelKey ?? e.labelKey }]
  }),
)
