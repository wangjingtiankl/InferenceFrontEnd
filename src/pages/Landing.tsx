import { useEffect, useMemo, useState } from 'react'
import { Link, useNavigationType } from 'react-router-dom'
import { useQuery } from '@tanstack/react-query'
import { useTranslation } from 'react-i18next'
import { Menu, X } from 'lucide-react'
import { useAuth } from '@/stores/auth'
import { AUTH_CLOSED } from '@/lib/constants'
import { SK } from '@/lib/storageKeys'
import { LanguageSwitch } from '@/components/LanguageSwitch'
import { PublicLink } from '@/components/PublicLink'
import { ThemeToggle } from '@/components/ui/theme-toggle'
import { Logo } from '@/components/Logo'
import { DemoVideoModal } from '@/components/DemoVideoModal'
import { ContactModal } from '@/components/ContactModal'
import { captureReferralCode } from '@/lib/acquisition'
import { announcementsKeys, announcementTitle, announcementBody, announcementActionPath, fetchPublicAnnouncements } from '@/lib/resources/announcements'
import { LANDING_SECTIONS, sectionIndex } from './landing/content'
import { ScrollProgress, SectionRail } from './landing/chrome'
import {
  consumeLandingScroll,
  useSignupCta,
  navLinkDesktop,
  navLinkMobile,
  navPill,
  footerLink,
  beianLink,
  statusDot,
  blueprintLabel,
} from './landing/shared'
import { HeroSection } from './landing/hero'
import { ProofSection, HowSection, FeaturesSection, CompareSection, InternalSection, DeliverySection } from './landing/sections'
import { PricingSection } from './landing/pricing'
import { FaqSection } from './landing/faq'
import { CtaSection } from './landing/cta'

// 导航项类串与实心胶囊、页脚链接类一律从 ./shared 取（navLinkDesktop / navLinkMobile /
// navPill / footerLink / beianLink / statusDot）—— 同一视觉角色只有一个定义处。此前这里
// 只抽了两条导航类，登录链接与页脚四分支仍是字面量副本，改 hover 只改到一部分。

export function Landing() {
  const { t, i18n } = useTranslation()
  const navigationType = useNavigationType()
  const { refresh } = useAuth()
  const { user, onSignupCta } = useSignupCta()
  const [demoOpen, setDemoOpen] = useState(false)
  const [contactOpen, setContactOpen] = useState(false)
  const [mobileNavOpen, setMobileNavOpen] = useState(false)
  // 公告条内容来自平台公告板（公开端点，登录前可读）。失败/为空静默回退到
  // 静态文案 —— 落地页不在访客面前亮错误态。staleTime 给足：公告是天级变更。
  const announcementsQ = useQuery({
    queryKey: announcementsKeys.public,
    queryFn: fetchPublicAnnouncements,
    staleTime: 5 * 60_000,
    retry: 1,
    refetchOnWindowFocus: false,
  })
  const topAnnouncement = announcementsQ.data?.[0] ?? null

  // 关闭态记被关公告的 id —— 新公告（不同 id）下次照常出现；无公告回退
  // 静态文案时哨兵值 'static' 维持旧的"本 session 关过不再见"行为。
  const [dismissedAnnouncement, setDismissedAnnouncement] = useState<string | null>(() => {
    try {
      return typeof window !== 'undefined' ? window.sessionStorage.getItem(SK.landingAnnouncementClosed) : null
    } catch {
      return null
    }
  })

  // AuthGate 跳过公开路径 — landing 自己验一次会话，导航才能按登录态切换；
  // 顺带收下邀请链接的 ?ref= 码（ADR-0042），组织落成后由 ReferralBind 绑定。
  useEffect(() => {
    void refresh()
    captureReferralCode(window.location.search)
  }, [refresh])

  // 从 /calculator 真回退（POP）回来时恢复离开时的滚动位：浏览器自己的 traversal 恢复只对着
  // lazy 路由的骨架屏算偏移（实测 4200 被夹成 942），所以偏移由入口点击时记下、这里读一次。
  // PUSH 到 '/' 只清不跳 —— 页脚/Logo 那种「回落地页」要的是页首，别让陈旧偏移劫持它。
  useEffect(() => {
    const y = consumeLandingScroll()
    if (y === null || navigationType !== 'POP') return
    requestAnimationFrame(() => window.scrollTo({ top: y, behavior: 'instant' }))
  }, [navigationType])

  const closeAnnouncement = () => {
    const key = topAnnouncement?.id ?? 'static'
    setDismissedAnnouncement(key)
    try {
      window.sessionStorage.setItem(SK.landingAnnouncementClosed, key)
    } catch {
      // ignore
    }
  }

  const announcementVisible = topAnnouncement
    ? dismissedAnnouncement !== topAnnouncement.id
    : dismissedAnnouncement !== 'static'

  // 分节导航轨数据 — 图号由 sectionIndex() 从 LANDING_SECTIONS 派发（content.ts），
  // 与各 SectionHeader 的 index 同一真源：改节序只改那一处数组序，这里与章节头不可能
  // 各报各的号。此前是两处手写 01–09，靠注释要求「两处同改」，漏一处即右缘轨与章节头
  // 对不上且不报错。「算账」计算器已升级为独立公开页 /calculator，不占本页图号。
  //
  // 2026-10-16 改序：问题命名（compare）→ 流程（how）→ 功能（features）→ 实证（proof）
  // → 内部团队（internal）→ 价格（pricing）→ 项目制交付（delivery）→ 问答 → 收束。
  // 旧序把交付排在 01（gh #201 按买方三问排的），代价是首屏卖自助产品、第二屏接项目制采购，
  // 产品本体要到第 5 屏才出现。交付当日撤下又试过并入 pricing 段末，最终定案是**独立成段、
  // 位置后置**：它是另一种付费形态，自带二段式版面与微信入口，塞进 pricing 会让那一段同时装三件事。
  //
  // internal（2026-10-16 追加，见 sections.tsx 头注）：全页身份点名只落在交付团队，而 product.md
  // §5 写明 C/C′ 是渠道形态不是客户 —— 于是补一段给内部团队谈「可审计」，两条主张互不重叠。
  // 数组序即节序；各节标题键与 id 同名（landing.<id>.title）。
  const railSections = useMemo(
    () =>
      LANDING_SECTIONS.map((id) => ({
        id,
        index: sectionIndex(id),
        label: String(t(`landing.${id}.title`)),
      })),
    [t],
  )

  // 导航收敛：4 个入口（功能/价格/用例/API 规范）。2026-10-17 撤掉「交付合作」：
  // 导航说的是「这个产品是干什么的」，而它点名了一个 ICP —— 全页 12 处身份点名里，
  // 首屏 CTA 与这一项是唯二常驻 chrome 的（其余都在段内，随处境出现）。页面其余部分
  // 早按处境写（compare 三条带 / internal / delivery 都是读者自己的场景），只有这两处
  // 把产品描述成「给交付团队的」，于是只服务一个 ICP。交付路径并未删除 —— #delivery
  // 段、页脚入口与 ContactModal 都还在，只是不再占一个身份位。对比与问答由滚动与页脚承接。
  const NAV_LINKS: ReadonlyArray<{ href: string; label: string; route?: boolean }> = [
    { href: '#features', label: t('landing.nav.features') },
    { href: '#pricing', label: t('landing.nav.pricing') },
    { href: '#proof', label: t('landing.nav.proof') },
    { href: '/docs', label: t('landing.nav.apiSpec'), route: true },
  ]

  return (
    <div className="landing-shell min-h-screen overflow-x-clip bg-enterprise-bg text-enterprise-text antialiased">
      <div className="mx-auto max-w-[1200px] border-x border-enterprise-border bg-enterprise-bg">
        {/* 公告栏 — 关闭按钮按惯例置于右侧。有运营公告时渲染置顶条目（kind 徽章 +
            标题 + 可选正文 + 可选 CTA），否则沿用静态文案兜底。
            <sm 仍是单行整体截断；sm 起文案块折行、最多两行（line-clamp 结尾省略），
            长正文不再从句子中间被腰斩。两个分支共用同一换行结构，并在 sm 起预留
            两行高度（sm:min-h-14），两种内容条高相近，公告异步到达时不引入 CLS。 */}
        {announcementVisible ? (
          <div className="flex min-w-0 items-center justify-between gap-3 border-b border-enterprise-border bg-enterprise-raised px-4 py-2 font-mono text-xs leading-5 text-enterprise-muted sm:min-h-14">
            <div className="min-w-0 flex-1 truncate sm:whitespace-normal sm:line-clamp-2">
              {topAnnouncement ? (
                <>
                  <span className="mr-2 inline-flex items-center gap-1.5">
                    <span className={statusDot} aria-hidden="true" />
                    <span className="text-enterprise-subtle">[{t(`announcements.kind.${topAnnouncement.kind}`)}]</span>
                    <span className="text-enterprise-text">{announcementTitle(topAnnouncement, i18n.language ?? 'zh')}</span>
                  </span>
                  {announcementBody(topAnnouncement, i18n.language ?? 'zh') ? (
                    <>
                      <span className="hidden mx-2 text-enterprise-subtle sm:inline" aria-hidden="true">·</span>
                      <span className="hidden sm:inline">{announcementBody(topAnnouncement, i18n.language ?? 'zh')}</span>
                    </>
                  ) : null}
                  {announcementActionPath(topAnnouncement) ? (
                    <Link
                      to={announcementActionPath(topAnnouncement)!}
                      className="hidden text-enterprise-indigo underline decoration-enterprise-dim underline-offset-4 hover:text-enterprise-text focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-enterprise-indigo md:ml-2 md:inline"
                    >
                      {t('announcements.cta')}
                    </Link>
                  ) : null}
                </>
              ) : (
                <>
                  <span className="mr-2 inline-flex items-center gap-1.5">
                    <span className={statusDot} aria-hidden="true" />
                    <span className="text-enterprise-text">{t('landing.newUserGift')}</span>
                  </span>
                  <span className="hidden mx-2 text-enterprise-subtle sm:inline" aria-hidden="true">·</span>
                  <span className="hidden sm:inline">{t('landing.coldStart')}</span>
                  <span className="hidden mx-2 text-enterprise-subtle md:inline" aria-hidden="true">·</span>
                  <span className="hidden md:inline">{t('landing.supportedModels')}</span>
                </>
              )}
            </div>
            <button
              type="button"
              onClick={closeAnnouncement}
              aria-label={t('landing.closeAnnouncement')}
              className="inline-flex h-9 w-9 shrink-0 items-center justify-center text-enterprise-subtle transition-transform duration-fast hover:-translate-y-px hover:text-enterprise-text focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-enterprise-indigo motion-reduce:transition-none sm:h-7 sm:w-7"
            >
              <X className="h-3.5 w-3.5" aria-hidden="true" />
            </button>
          </div>
        ) : null}

        <header className="landing-nav flex h-16 min-w-0 items-center justify-between gap-4 border-b border-enterprise-border px-4 sm:px-6">
          <div className="flex min-w-0 items-center gap-3">
            <PublicLink to="/" className="flex min-w-0 items-center gap-3 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-enterprise-indigo">
              <span className="flex min-w-0 items-center gap-2.5 text-xs tracking-wide text-enterprise-text">
                <Logo className="h-9 w-auto sm:h-10" /> <span className="hidden text-enterprise-muted sm:inline">{t('landing.brand.enterprise')}</span>
              </span>
            </PublicLink>
          </div>
          {/* 内联导航 lg 起 — 标签是中文词，640–1024 排不下时会在词中折行（"功\n能"），
              故整段收进汉堡菜单到 lg；语言/主题切换是图标件，sm 起即外露 */}
          <nav className="flex items-center gap-1 sm:gap-2" aria-label={t('landing.nav.mainNav')}>
            {NAV_LINKS.map((l) =>
              // 路由目标（/docs）走 PublicLink：/en/* 下要落到 /en/docs，且是 SPA 跳转。
              // 裸 <a href="/docs"> 会整页重载并把英文读者扔进中文页 —— hreflang/og 前提是
              // URL 与语言一一对应（src/lib/publicLocale.ts）。hash 目标是本页锚点，必须裸 <a>。
              l.route ? (
                <PublicLink key={l.href} to={l.href} className={navLinkDesktop}>{l.label}</PublicLink>
              ) : (
                <a key={l.href} href={l.href} className={navLinkDesktop}>{l.label}</a>
              ),
            )}
            <button type="button" onClick={() => setContactOpen(true)} className={navLinkDesktop}>{t('landing.nav.contact')}</button>
            <LanguageSwitch compact className="hidden sm:inline-flex" />
            <ThemeToggle compact className="hidden sm:inline-flex" />
            {user ? (
              <Link to="/dashboard" className={navPill}>{t('landing.nav.console')}</Link>
            ) : AUTH_CLOSED ? null : (
              <>
                <PublicLink to="/login" className={navLinkDesktop}>{t('auth.login')}</PublicLink>
                <PublicLink to="/register" onClick={onSignupCta} className={navPill}>{t('landing.nav.register')}</PublicLink>
              </>
            )}
            <button
              type="button"
              aria-label={mobileNavOpen ? t('landing.nav.closeNav') : t('landing.nav.openNav')}
              aria-expanded={mobileNavOpen}
              aria-controls="mobile-nav"
              onClick={() => setMobileNavOpen((v) => !v)}
              className="inline-flex h-9 w-9 shrink-0 items-center justify-center border border-enterprise-border bg-enterprise-bg text-enterprise-muted hover:border-enterprise-dim hover:text-enterprise-text focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-enterprise-indigo lg:hidden"
            >
              {mobileNavOpen ? <X className="h-4 w-4" /> : <Menu className="h-4 w-4" />}
            </button>
          </nav>
          {/* 滚动进度线 — 贴 nav 底边，8 个分节的长页给个“读到哪了” */}
          <ScrollProgress />
        </header>
        {mobileNavOpen ? (
          <nav id="mobile-nav" aria-label={t('landing.nav.mobileNav')} className="border-b border-enterprise-border bg-enterprise-bg lg:hidden">
            <div className="flex flex-col py-1">
              {NAV_LINKS.map((l) =>
                l.route ? (
                  <PublicLink key={l.href} to={l.href} onClick={() => setMobileNavOpen(false)} className={navLinkMobile}>{l.label}</PublicLink>
                ) : (
                  <a key={l.href} href={l.href} onClick={() => setMobileNavOpen(false)} className={navLinkMobile}>{l.label}</a>
                ),
              )}
              <button type="button" onClick={() => { setMobileNavOpen(false); setContactOpen(true) }} className={`text-left ${navLinkMobile}`}>{t('landing.nav.contact')}</button>
              {user || AUTH_CLOSED ? null : (
                <PublicLink to="/login" onClick={() => setMobileNavOpen(false)} className={navLinkMobile}>{t('auth.login')}</PublicLink>
              )}
            </div>
            <div className="flex items-center px-4 py-3 border-t border-enterprise-border">
              <LanguageSwitch />
              <ThemeToggle className="ml-2" />
            </div>
          </nav>
        ) : null}

        <HeroSection onOpenDemo={() => setDemoOpen(true)} onOpenContact={() => setContactOpen(true)} />
        <CompareSection />
        <HowSection />
        <FeaturesSection />
        <ProofSection />
        <InternalSection />
        <PricingSection />
        <DeliverySection onOpenContact={() => setContactOpen(true)} />
        <FaqSection onOpenContact={() => setContactOpen(true)} />
        <CtaSection onOpenContact={() => setContactOpen(true)} />

        {/* ── 页脚：品牌 + 四栏 + 备案底条 ───────────────────────────── */}
        <footer className="border-t border-enterprise-border">
          <div className="grid gap-10 px-4 py-12 sm:px-6 lg:grid-cols-[2fr_1fr_1fr_1fr_1fr]">
            <div className="min-w-0">
              <span className="flex items-center gap-2.5 text-xs tracking-wide text-enterprise-text">
                <Logo className="h-9 w-auto" /> <span className="text-enterprise-muted">{t('landing.brand.enterprise')}</span>
              </span>
              <p className="max-w-[60ch] text-sm leading-6 text-enterprise-muted">{t('landing.footer.tagline')}</p>
            </div>
            {([
              { titleKey: 'colProduct', items: [
                { label: t('landing.nav.compare'), href: '#compare' },
                { label: t('landing.nav.features'), href: '#features' },
                { label: t('landing.nav.pricing'), href: '#pricing' },
                { label: t('landing.nav.delivery'), href: '#delivery' },
              ] },
              { titleKey: 'colResources', items: [
                { label: t('landing.nav.apiSpec'), href: '/docs' },
                { label: t('landing.hero.watchDemo'), action: 'demo' as const },
                ...(AUTH_CLOSED ? [] : [{ label: t('landing.nav.register'), href: '/register' }]),
              ] },
              { titleKey: 'colCompany', items: [
                { label: t('landing.nav.contact'), action: 'contact' as const },
                { label: t('landing.footer.goDashboard'), href: '/dashboard' },
              ] },
              { titleKey: 'colLegal', items: [
                { label: t('landing.footer.terms'), href: '/terms' },
                { label: t('landing.footer.privacy'), href: '/privacy' },
              ] },
            ]).map((group) => (
              <nav key={group.titleKey} aria-label={String(t(`landing.footer.${group.titleKey}`))}>
                <h4 className="text-sm font-semibold text-enterprise-text">{t(`landing.footer.${group.titleKey}`)}</h4>
                <ul className="mt-3 flex flex-col gap-2 font-mono text-xs">
                  {group.items.map((item) => (
                    <li key={item.label}>
                      {/* 四类目标共用 footerLink —— button 版另加 text-left（左对齐栏内），
                          此前四个分支各抄一串，改焦点环只改到一部分 */}
                      {'action' in item && item.action === 'demo' ? (
                        <button type="button" onClick={() => setDemoOpen(true)} className={`text-left ${footerLink}`}>{item.label}</button>
                      ) : 'action' in item && item.action === 'contact' ? (
                        <button type="button" onClick={() => setContactOpen(true)} className={`text-left ${footerLink}`}>{item.label}</button>
                      ) : 'external' in item && item.external ? (
                        <a href={item.href} target="_blank" rel="noreferrer" className={footerLink}>{item.label}</a>
                      ) : (
                        <PublicLink to={item.href!} className={footerLink}>{item.label}</PublicLink>
                      )}
                    </li>
                  ))}
                </ul>
              </nav>
            ))}
          </div>
          {/* 图纸标题栏（title block）— 工程图右下角的签名格：TITLE / LEGAL 两格，
              发丝格分格，原备案底条收进 LEGAL 格（链接一项不少）。标签是图纸家具，
              两语言统一 EN mono；© 与备案值仍走 i18n。构建号只印在控制台页脚
              （Layout.tsx），公开页不摆内部状态，也不给一页的页面编页次。 */}
          <div className="grid grid-cols-2 gap-px border-t border-enterprise-border bg-enterprise-border font-mono text-xs leading-5">
            <div className="min-w-0 bg-enterprise-bg px-4 py-3">
              <p aria-hidden="true" className={blueprintLabel}>TITLE</p>
              <p className="mt-1 truncate text-enterprise-text">Togence Console</p>
            </div>
            <div className="min-w-0 bg-enterprise-bg px-4 py-3">
              <p aria-hidden="true" className={blueprintLabel}>LEGAL</p>
              <p className="mt-1 text-enterprise-text">{t('landing.footer.copy')}</p>
              <div className="mt-1 flex flex-wrap gap-x-3 gap-y-0.5 text-enterprise-subtle">
                <a href="https://beian.miit.gov.cn/" target="_blank" rel="noreferrer" className={beianLink}>{t('landing.footer.icp')}</a>
                <a href="http://www.beian.gov.cn/portal/registerSystemInfo?recordcode=51015602002020" target="_blank" rel="noreferrer" className={beianLink}>{t('landing.footer.gongan')}</a>
              </div>
            </div>
          </div>
        </footer>
      </div>
      {/* 全页装置 — 纸纹 overlay（z-20，nav/rail 之下）、图纸注册角标（视口下缘两角，
          lg+ 显示；上缘由 sticky nav 的底边线充当图纸顶规尺）、右缘分节导航轨 */}
      <div className="landing-grain" aria-hidden="true" />
      <div aria-hidden="true" className="pointer-events-none fixed bottom-2 left-2 z-30 hidden h-3.5 w-3.5 border-b border-l border-enterprise-border-strong lg:block print:hidden" />
      <div aria-hidden="true" className="pointer-events-none fixed bottom-2 right-2 z-30 hidden h-3.5 w-3.5 border-b border-r border-enterprise-border-strong lg:block print:hidden" />
      <SectionRail sections={railSections} navLabel={String(t('landing.nav.sectionRail'))} />
      <DemoVideoModal
        open={demoOpen}
        onClose={() => setDemoOpen(false)}
        lang={(i18n.language ?? 'zh').startsWith('zh') ? 'zh' : 'en'}
      />
      <ContactModal open={contactOpen} onClose={() => setContactOpen(false)} />
    </div>
  )
}
