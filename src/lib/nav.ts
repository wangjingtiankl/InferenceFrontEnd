export type NavItem = {
  to: string
  labelKey: string
  subKey: string
  keywords?: string
}

export type RouteMeta = NavItem & {
  group: 'primary' | 'workflow' | 'integrate' | 'observe' | 'account'
  mobile: 'primary' | 'overflow'
}

export const ROUTE_MANIFEST = [
  { to: '/dashboard', labelKey: 'nav.dashboard', subKey: 'nav.dashboardSub', keywords: 'gongzuotai workbench gz zonglan zl 工作台 总览', group: 'primary', mobile: 'primary' },
  { to: '/projects', labelKey: 'nav.projects', subKey: 'nav.projectsSub', keywords: 'wodexiangmu myprojects projects xm 我的项目 甲方 项目', group: 'primary', mobile: 'primary' },
  { to: '/models', labelKey: 'nav.models', subKey: 'nav.modelsSub', keywords: 'moxingku models library 模型库 模型', group: 'primary', mobile: 'primary' },
  { to: '/datasets', labelKey: 'nav.dataPrep', subKey: 'nav.dataPrepSub', keywords: 'shujuji datasets sj 数据集 数据准备', group: 'primary', mobile: 'primary' },
  { to: '/deployments', labelKey: 'nav.deploy', subKey: 'nav.deploySub', keywords: 'zaixianfuwu online services deployments shangxian 在线服务 部署 上线', group: 'primary', mobile: 'primary' },
  { to: '/billing', labelKey: 'nav.billing', subKey: 'nav.billingSub', keywords: 'feiyongzhongxin billing center costs 费用中心 账单 费用', group: 'primary', mobile: 'primary' },
  { to: '/training', labelKey: 'nav.tuning', subKey: 'nav.tuningSub', keywords: 'moxing tiaoyou training tiaoyou lora 微调 训练', group: 'workflow', mobile: 'overflow' },
  { to: '/eval', labelKey: 'nav.eval', subKey: 'nav.evalSub', keywords: 'pinggu eval evaluation benchmark dabi 评测 基准 对比', group: 'workflow', mobile: 'overflow' },
  { to: '/playground', labelKey: 'nav.integration', subKey: 'nav.integrationSub', keywords: 'yingyong jicheng playground jicheng 应用集成 演练场 试调', group: 'integrate', mobile: 'overflow' },
  { to: '/api-keys', labelKey: 'nav.keys', subKey: 'nav.keysSub', keywords: 'miyue miyao keys apikeys my 密钥', group: 'integrate', mobile: 'overflow' },
  { to: '/observability', labelKey: 'nav.observability', subKey: 'nav.observabilitySub', keywords: 'guanche guance observability gc 观测 监控', group: 'observe', mobile: 'overflow' },
  { to: '/notifications', labelKey: 'nav.notifications', subKey: 'nav.notificationsSub', keywords: 'tongzhi xiaoxi notifications inbox tzxx 通知 消息 收件箱', group: 'observe', mobile: 'overflow' },
  { to: '/audit', labelKey: 'nav.audit', subKey: 'nav.auditSub', keywords: 'shenji audit auditlog shj 审计 日志 操作记录', group: 'observe', mobile: 'overflow' },
  { to: '/members', labelKey: 'nav.members', subKey: 'nav.membersSub', keywords: 'chengyuan members org team cy 组织 成员 团队 设置', group: 'account', mobile: 'overflow' },
  { to: '/contracts', labelKey: 'nav.contracts', subKey: 'nav.contractsSub', keywords: 'hetong jiesuan contracts orders ht 合同 结算 订单 余额', group: 'account', mobile: 'overflow' },
] as const satisfies readonly RouteMeta[]

export type NavPath = (typeof ROUTE_MANIFEST)[number]['to']

const toNavItem = ({ to, labelKey, subKey, keywords }: RouteMeta): NavItem => ({ to, labelKey, subKey, keywords })
const manifest: readonly RouteMeta[] = ROUTE_MANIFEST

export const NAV_ITEMS: NavItem[] = manifest.map(toNavItem)

export const PRIMARY_NAV: NavItem[] = manifest.filter((e) => e.group === 'primary').map(toNavItem)

export const NAV_GROUPS: { headingKey: string; items: NavItem[] }[] = (
  ['workflow', 'integrate', 'observe', 'account'] as const
).map((g) => ({
  headingKey: `nav.groups.${g}`,
  items: manifest.filter((e) => e.group === g).map(toNavItem),
}))

export const MOBILE_PRIMARY: NavItem[] = PRIMARY_NAV
export const MOBILE_OVERFLOW: NavItem[] = manifest.filter((e) => e.mobile === 'overflow').map(toNavItem)
