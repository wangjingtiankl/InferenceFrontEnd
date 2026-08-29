// Shared navigation source — 06 shell truth, consumed by Layout and 16 command palette.
// Single source of truth for the 11 top-level routes; shell 06 owns the visual, palette 16 consumes the data.
export type NavItem = {
  to: string
  label: string
  sub: string
  keywords?: string
}

export const NAV_ITEMS: NavItem[] = [
  { to: '/dashboard', label: '总览', sub: 'Dashboard', keywords: 'zonglan dashboard zl 总览' },
  { to: '/models', label: '模型', sub: 'Models', keywords: 'moxing models mx 模型' },
  { to: '/deployments', label: '部署', sub: 'Deployments', keywords: 'bushu deployments bs 部署' },
  { to: '/playground', label: '演练场', sub: 'Playground', keywords: 'yanlianchang playground ylc 演练场' },
  { to: '/datasets', label: '数据集', sub: 'Datasets', keywords: 'shujuji datasets sjj 数据集' },
  { to: '/training', label: '训练', sub: 'Training', keywords: 'xunlian training xl 训练' },
  { to: '/quantization', label: '量化', sub: 'Quantization', keywords: 'lianghua quantization lh 量化' },
  { to: '/gpu', label: '算力市场', sub: 'GPU Catalog', keywords: 'suanli gpu catalog slsc 算力市场' },
  { to: '/keys', label: '密钥', sub: 'API Keys', keywords: 'miyue miyao keys apikeys my 密钥' },
  { to: '/billing', label: '账单', sub: 'Billing', keywords: 'zhangdan billing zd 账单' },
  { to: '/observability', label: '观测', sub: 'Observability', keywords: 'guanche guance observability gc 观测' },
]
