/**
 * 隐私政策 / 服务条款 — public legal pages (zh is the authoritative legal
 * text; not routed through i18n on purpose). Ported verbatim from the
 * retired togence-site placeholder (deploy/togence-site, removed in
 * backend commit c333995) so the备案 footer links resolve to real pages.
 * Registered as public routes in App.tsx (PUBLIC_PATHS).
 */
import { PublicLink } from '@/components/PublicLink'

interface LegalSection {
  heading: string
  paragraphs?: string[]
  items?: string[]
}

function LegalPage({ title, updated, intro, sections }: {
  title: string
  updated: string
  intro: string
  sections: LegalSection[]
}) {
  return (
    <div className="min-h-screen bg-enterprise-bg text-enterprise-text">
      <header className="border-b border-enterprise-dim bg-enterprise-raised">
        <div className="mx-auto flex max-w-3xl items-center px-6 py-4">
          <PublicLink to="/" className="font-mono text-lg font-bold text-enterprise-text hover:text-enterprise-indigo focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-enterprise-indigo">
            Togence
          </PublicLink>
        </div>
      </header>
      <main className="mx-auto max-w-3xl px-6 py-12">
        <h1 className="text-2xl font-bold tracking-tight">{title}</h1>
        <p className="mt-2 font-mono text-xs text-enterprise-subtle">{updated}</p>
        <p className="mt-8 text-sm leading-7 text-enterprise-muted">{intro}</p>
        {sections.map((s) => (
          <section key={s.heading} className="mt-10">
            <h2 className="text-base font-semibold text-enterprise-text">{s.heading}</h2>
            {s.paragraphs?.map((p) => (
              <p key={p} className="mt-3 text-sm leading-7 text-enterprise-muted">{p}</p>
            ))}
            {s.items && (
              <ul className="mt-3 list-disc space-y-2 pl-5 text-sm leading-7 text-enterprise-muted">
                {s.items.map((item) => (
                  <li key={item}>{item}</li>
                ))}
              </ul>
            )}
          </section>
        ))}
      </main>
      <footer className="border-t border-enterprise-dim bg-enterprise-raised">
        <div className="mx-auto flex max-w-3xl flex-wrap items-center gap-x-4 gap-y-1 px-6 py-4 font-mono text-xs text-enterprise-subtle">
          <span>© 2026 Togence</span>
          <PublicLink to="/terms" className="hover:text-enterprise-text focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-enterprise-indigo">服务条款</PublicLink>
          <PublicLink to="/privacy" className="hover:text-enterprise-text focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-enterprise-indigo">隐私政策</PublicLink>
          <a href="https://beian.miit.gov.cn/" target="_blank" rel="noreferrer" className="hover:text-enterprise-text focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-enterprise-indigo">蜀ICP备2025171500号-2</a>
          <a href="http://www.beian.gov.cn/portal/registerSystemInfo?recordcode=51015602002020" target="_blank" rel="noreferrer" className="hover:text-enterprise-text focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-enterprise-indigo">川公网安备51015602002020号</a>
        </div>
      </footer>
    </div>
  )
}

export function PrivacyPage() {
  return (
    <LegalPage
      title="隐私政策"
      updated="生效日期：2026 年 9 月 12 日"
      intro="Togence（以下简称“我们”）深知个人信息对您的重要性。本政策说明我们如何收集、使用、存储与保护您的个人信息。您使用本平台即表示同意本政策所述的处理方式。"
      sections={[
        {
          heading: '一、我们收集的信息',
          items: [
            '账号信息：注册时提供的手机号码（用于验证）及用户名。',
            '交易与账单信息：充值与消费记录、发票抬头（个人姓名或企业名称、税号）、支付渠道返回的交易流水号。',
            '使用与日志信息：API 调用记录、资源用量（GPU 时长、存储用量）、访问日志与安全日志。',
            '崩溃与错误诊断信息：应用发生错误时的错误类型、页面路径与浏览器标识，不包含您输入的内容、请求或响应数据。',
            '页面使用事件：公开页面上的匿名点击与浏览计数（仅记录事件名称、页面路径、浏览器标识与时间），不包含您输入的内容，也不关联账号、组织或任何设备唯一标识，仅用于评估页面效果。',
            '渠道来源标识：您进入注册流程的渠道标记（如来源链接或推广参数），仅用于活动归因与权益发放。',
            '您上传的内容：模型权重、数据集及部署配置。此类内容仅用于向您提供服务，我们不将其用于其他目的。',
          ],
        },
        {
          heading: '二、我们如何使用信息',
          items: [
            '提供、维护和改进平台服务（算力调度、模型部署、训练任务）；',
            '计量与结算费用、开具发票、防欺诈与对账；',
            '保障账号与平台安全（身份验证、滥用检测、安全审计）；',
            '在获得您同意的前提下向您发送服务通知。',
          ],
        },
        {
          heading: '三、信息的共享与委托',
          items: [
            '支付服务商（支付宝、微信支付）：仅用于完成支付与对账，其处理受其自身隐私政策约束；',
            '云资源与算力供应商：为向您提供 GPU 资源，必要的实例标识信息会传递给上游供应商；',
            '除上述情形及法律法规要求外，我们不会向任何第三方出售或共享您的个人信息。',
          ],
        },
        {
          heading: '四、信息的存储与保留',
          items: [
            '您的数据存储于中华人民共和国境内的服务器。',
            '账号注销或组织删除后：API 密钥即时吊销，模型与版本内容将被删除；交易记录、账单及用量流水将依法保留（履行税务、会计及网络安全法定保存义务所必需），保留期满后予以删除或匿名化。',
          ],
        },
        {
          heading: '五、您的权利',
          items: [
            '查询、更正您的账号信息；',
            '删除您的模型、数据集与部署；',
            '注销账号（注销后我们将按本政策第四节处理您的数据）；',
            '撤回同意或对以上权利行使有疑问的，可通过站内支持渠道联系我们，我们将在 15 个工作日内响应。',
          ],
        },
        {
          heading: '六、信息安全',
          items: [
            '我们采用传输加密（TLS）、API 密钥哈希存储、节点间双向证书认证（mTLS）等技术措施保护您的数据。尽管如此，互联网环境不存在绝对安全，我们建议您妥善保管账号与 API 密钥。',
          ],
        },
        {
          heading: '七、政策更新',
          paragraphs: [
            '本政策可能适时更新，重大变更将在本页面公告并通知您。继续使用本平台即视为接受更新后的政策。',
            '如对本政策有任何疑问、意见或请求，请通过站内支持渠道与我们联系。',
          ],
        },
      ]}
    />
  )
}

export function TermsPage() {
  return (
    <LegalPage
      title="服务条款"
      updated="生效日期：2026 年 10 月 10 日"
      intro="欢迎使用 Togence 平台（以下简称“本平台”）。本平台面向 AI 推理与训练场景，提供模型部署、GPU 算力调度与模型服务接口。您注册账号或使用本平台任一服务，即视为已阅读、理解并同意本条款全部内容。请您特别关注涉及责任限制、计费与免责的条款。"
      sections={[
        {
          heading: '一、账号与使用规范',
          items: [
            '您须以真实信息注册，并对账号下全部活动负责。禁止将账号转借、出租给第三方。',
            '您通过本平台部署、训练及分发的内容与模型，其合法性由您自行负责。禁止利用本平台从事任何违法违规活动，包括但不限于生成、传播违法信息，侵犯他人知识产权，危害网络安全等。',
            '您违反使用规范的，本平台有权立即终止服务、关闭账号，且已支付费用不予退还，由此给本平台或第三方造成损失的，您应承担赔偿责任。',
          ],
        },
        {
          heading: '二、计费与费用',
          items: [
            '本平台按专属端点包时计费：您为部署选择包天 / 包周 / 包月 / 包季档位，按所选档位与时长一次性计费；费用一价全含（上架、冷启动、存储），计费期内端点常驻保温，不因请求量增减另行结算。请在到期前及时续费，并在不再使用时及时释放部署。',
            '本平台采用预付费模式：您充值获得的额度用于抵扣实际用量。充值额度不支持无理由退款；因本平台原因无法继续提供服务、或法律法规另有强制性规定的情形除外。',
            '价格可能随上游算力成本调整，调整前已创建的部署按其创建时锁定的价格执行至该部署生命周期结束。',
            '逾期未支付费用（如有后付场景）的，本平台有权暂停服务并追偿。',
          ],
        },
        {
          heading: '三、服务可用性与免责',
          items: [
            '本平台按"现状"与"现有"水平提供服务，尽力保障可用性，但不作出任何可用性等级（SLA）承诺。因上游云服务商、算力供应商、电力、网络、不可抗力等导致的服务中断或数据丢失，本平台在法律允许范围内不承担责任。',
            '您理解并同意：AI 模型的输出具有不确定性，模型生成内容由您自行审核并承担使用责任，本平台对模型输出的准确性、合法性不作担保。',
          ],
        },
        {
          heading: '四、数据与账号删除',
          items: [
            '您删除组织（org）前须先删除其下全部活跃部署并取消未完成的训练任务；删除完成后，该组织关联的 API 密钥将被吊销，模型与版本内容将被删除且不可恢复。',
            '为履行法定义务与对账需要，交易记录、账单及用量流水在账号删除后仍将依法保留，除此之外的个人信息处理见《隐私政策》。',
          ],
        },
        {
          heading: '五、责任限制',
          items: [
            '在法律允许的最大范围内，本平台对您的全部赔偿责任以争议发生前 12 个月内您实际支付给本平台的费用总额为上限，且不承担任何间接损失、预期利润损失或数据损失赔偿。',
          ],
        },
        {
          heading: '六、条款变更与终止',
          items: [
            '本平台可随业务与法律环境变化修订本条款，修订后的条款在本页面公布后生效；您继续使用即视为接受修订。重大变更将通过站内通知告知。',
            '您可随时停止使用并申请注销账号；本平台亦可在您严重违约时终止服务。',
          ],
        },
        {
          heading: '七、法律适用与争议解决',
          items: [
            '本条款适用中华人民共和国法律。因本条款产生的争议，双方应友好协商；协商不成的，任何一方可向本平台运营方所在地有管辖权的人民法院提起诉讼。',
          ],
        },
        {
          heading: '联系我们',
          paragraphs: ['如对本条款有任何疑问，请通过站内支持渠道与我们联系。'],
        },
      ]}
    />
  )
}
