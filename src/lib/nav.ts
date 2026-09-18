// Shared navigation source — 06 shell truth, consumed by Layout and 16 command palette.
// Single source of truth — workflow group (4 steps) + resources group (models/keys/billing/observability);
// legacy aliases (gpu/quantization) remain deep-linkable via HIDDEN_NAV_ITEMS.
export type NavItem = {
  to: string
  labelKey: string
  subKey: string
  keywords?: string
}

export const NAV_ITEMS: NavItem[] = [
  { to: '/dashboard', labelKey: 'nav.dashboard', subKey: 'nav.dashboardSub', keywords: 'zonglan dashboard zl 总览' },
  { to: '/datasets', labelKey: 'nav.dataPrep', subKey: 'nav.dataPrepSub', keywords: 'shujuzhunbei datasets sjzb 数据准备 数据集' },
  { to: '/training', labelKey: 'nav.tuning', subKey: 'nav.tuningSub', keywords: 'moxing tiaoyou training tiaoyou lora 微调 训练' },
  { to: '/eval', labelKey: 'nav.eval', subKey: 'nav.evalSub', keywords: 'pinggu eval evaluation benchmark dabi 评测 基准 对比' },
  { to: '/deployments', labelKey: 'nav.deploy', subKey: 'nav.deploySub', keywords: 'moxing shangxian deployments sx 模型上线 部署' },
  { to: '/playground', labelKey: 'nav.integration', subKey: 'nav.integrationSub', keywords: 'yingyong jicheng playground jicheng 应用集成 演练场' },
  { to: '/models', labelKey: 'nav.models', subKey: 'nav.modelsSub', keywords: 'moxing models mx 模型' },
  { to: '/api-keys', labelKey: 'nav.keys', subKey: 'nav.keysSub', keywords: 'miyue miyao keys apikeys my 密钥' },
  { to: '/billing', labelKey: 'nav.billing', subKey: 'nav.billingSub', keywords: 'zhangdan billing zd 账单 费用 用量' },
  { to: '/contracts', labelKey: 'nav.contracts', subKey: 'nav.contractsSub', keywords: 'hetong jiesuan contracts orders ht 合同 结算 订单 余额' },
  { to: '/reservations', labelKey: 'nav.reservations', subKey: 'nav.reservationsSub', keywords: 'yuliurongliang reservations pool reserved capacity yl 预留容量 预留实例' },
  { to: '/observability', labelKey: 'nav.observability', subKey: 'nav.observabilitySub', keywords: 'guanche guance observability gc 观测 监控' },
  { to: '/members', labelKey: 'nav.members', subKey: 'nav.membersSub', keywords: 'chengyuan members org team cy 组织 成员 团队' },
]

// Hidden route metadata for palette/search and breadcrumb fallbacks — also drives HIDDEN_ROUTES via mapped `to`
export const HIDDEN_NAV_ITEMS: NavItem[] = [
  { to: '/gpu', labelKey: 'nav.gpu', subKey: 'nav.gpuSub', keywords: 'suanli gpu catalog slsc 算力市场' },
  { to: '/quantization', labelKey: 'nav.quantization', subKey: 'nav.quantizationSub', keywords: 'lianghua quantization lh 量化 瘦身' },
]

export const NAV_GROUPS: { headingKey: string; items: NavItem[] }[] = [
  {
    headingKey: 'nav.groups.workflow',
    items: (['/datasets', '/training', '/eval', '/deployments', '/playground'] as const)
      .map((to) => NAV_ITEMS.find((n) => n.to === to)!)
      .filter(Boolean) as NavItem[],
  },
  {
    headingKey: 'nav.groups.resources',
    items: (['/models', '/api-keys', '/members', '/billing', '/contracts', '/reservations', '/observability'] as const)
      .map((to) => NAV_ITEMS.find((n) => n.to === to)!)
      .filter(Boolean) as NavItem[],
  },
]
