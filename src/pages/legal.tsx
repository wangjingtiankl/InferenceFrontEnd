/**
 * 隐私政策 / 服务条款 — public legal pages.
 *
 * 文案住在 locale 里（legal.privacy / legal.terms，zh + en 两份），页面只读
 * locale：/en/privacy 与 /en/terms 是公开路由（App.tsx PUBLIC_PATHS），英文读者
 * 读到的必须是英文条款，而不是硬编码的中文。zh 的措辞逐字来自退役的
 * togence-site 占位页（deploy/togence-site，后端 commit c333995 移除），英文是同一
 * 份事实的翻译 —— 条款条数、日期、金额、主体名与备案号一一对应。
 * 页脚的备案链接与 ICP 号复用 landing.footer.* ，不再另起一套。
 */
import { useTranslation } from 'react-i18next'
import { PublicLink } from '@/components/PublicLink'

interface LegalSection {
  heading: string
  paragraphs?: string[]
  items?: string[]
}

interface LegalDoc {
  title: string
  updated: string
  intro: string
  sections: LegalSection[]
}

function LegalPage({ doc }: { doc: LegalDoc }) {
  const { t } = useTranslation() as unknown as { t: (k: string, o?: unknown) => string }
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
        <h1 className="text-2xl font-bold tracking-tight">{doc.title}</h1>
        <p className="mt-2 font-mono text-xs text-enterprise-subtle">{doc.updated}</p>
        <p className="mt-8 text-sm leading-7 text-enterprise-muted">{doc.intro}</p>
        {doc.sections.map((s) => (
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
          <span>{t('landing.footer.copy')}</span>
          <PublicLink to="/terms" className="hover:text-enterprise-text focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-enterprise-indigo">{t('landing.footer.terms')}</PublicLink>
          <PublicLink to="/privacy" className="hover:text-enterprise-text focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-enterprise-indigo">{t('landing.footer.privacy')}</PublicLink>
          <a href="https://beian.miit.gov.cn/" target="_blank" rel="noreferrer" className="hover:text-enterprise-text focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-enterprise-indigo">{t('landing.footer.icp')}</a>
          <a href="http://www.beian.gov.cn/portal/registerSystemInfo?recordcode=51015602002020" target="_blank" rel="noreferrer" className="hover:text-enterprise-text focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-enterprise-indigo">{t('landing.footer.gongan')}</a>
        </div>
      </footer>
    </div>
  )
}

export function PrivacyPage() {
  const { t } = useTranslation() as unknown as { t: (k: string, o?: unknown) => string }
  // 条款文档是 locale 里的一整块（returnObjects）：标题/生效日期/导语/分节
  const doc = t('legal.privacy', { returnObjects: true }) as unknown as LegalDoc
  return <LegalPage doc={doc} />
}

export function TermsPage() {
  const { t } = useTranslation() as unknown as { t: (k: string, o?: unknown) => string }
  const doc = t('legal.terms', { returnObjects: true }) as unknown as LegalDoc
  return <LegalPage doc={doc} />
}
