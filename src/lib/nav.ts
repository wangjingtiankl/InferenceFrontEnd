// Shared navigation source — 06 shell truth, consumed by Layout and 16 command palette.
// Single source of truth for the 11 top-level routes; shell 06 owns the visual, palette 16 consumes the data.
export type NavItem = {
  to: string
  labelKey: string
  subKey: string
  keywords?: string
}

export const NAV_ITEMS: NavItem[] = [
  { to: '/dashboard', labelKey: 'nav.dashboard', subKey: 'nav.dashboardSub', keywords: 'zonglan dashboard zl 总览' },
  { to: '/models', labelKey: 'nav.models', subKey: 'nav.modelsSub', keywords: 'moxing models mx 模型' },
  { to: '/deployments', labelKey: 'nav.deployments', subKey: 'nav.deploymentsSub', keywords: 'bushu deployments bs 部署' },
  { to: '/playground', labelKey: 'nav.playground', subKey: 'nav.playgroundSub', keywords: 'yanlianchang playground ylc 演练场' },
  { to: '/datasets', labelKey: 'nav.datasets', subKey: 'nav.datasetsSub', keywords: 'shujuji datasets sjj 数据集' },
  { to: '/training', labelKey: 'nav.training', subKey: 'nav.trainingSub', keywords: 'xunlian training xl 训练' },
  { to: '/quantization', labelKey: 'nav.quantization', subKey: 'nav.quantizationSub', keywords: 'lianghua quantization lh 量化' },
  { to: '/gpu', labelKey: 'nav.gpu', subKey: 'nav.gpuSub', keywords: 'suanli gpu catalog slsc 算力市场' },
  { to: '/keys', labelKey: 'nav.keys', subKey: 'nav.keysSub', keywords: 'miyue miyao keys apikeys my 密钥' },
  { to: '/billing', labelKey: 'nav.billing', subKey: 'nav.billingSub', keywords: 'zhangdan billing zd 账单' },
  { to: '/observability', labelKey: 'nav.observability', subKey: 'nav.observabilitySub', keywords: 'guanche guance observability gc 观测' },
]

export const NAV_GROUPS: { headingKey: string; items: NavItem[] }[] = [
  {
    headingKey: 'nav.groups.build',
    items: (['/models', '/datasets', '/training', '/quantization'] as const)
      .map((to) => NAV_ITEMS.find((n) => n.to === to)!)
      .filter(Boolean) as NavItem[],
  },
  {
    headingKey: 'nav.groups.run',
    items: (['/deployments', '/playground', '/gpu'] as const)
      .map((to) => NAV_ITEMS.find((n) => n.to === to)!)
      .filter(Boolean) as NavItem[],
  },
  {
    headingKey: 'nav.groups.manage',
    items: (['/keys', '/billing', '/observability'] as const)
      .map((to) => NAV_ITEMS.find((n) => n.to === to)!)
      .filter(Boolean) as NavItem[],
  },
]
