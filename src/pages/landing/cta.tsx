// 终章 CTA — 完整 curl 独立代码卡（可复制）；实底带收尾。从 Landing.tsx 拆出（#37）。

import { useState } from 'react'
import { useTranslation } from 'react-i18next'
import { Copy } from 'lucide-react'
import { PublicLink } from '@/components/PublicLink'
import { TickerTape } from '@/components/TickerTape'
import { AUTH_CLOSED } from '@/lib/constants'
import { CtaStream, CornerMarks, SectionHeader } from './chrome'
import { CURL_SNIPPET, primaryBtn, secondaryBtn, closedCtaBtn, useSignupCta } from './shared'

export function CtaSection({ onOpenContact }: { onOpenContact: () => void }) {
  const { t } = useTranslation()
  const { user, onSignupCta } = useSignupCta()
  const [ctaCopied, setCtaCopied] = useState(false)
  const handleCtaCopy = async () => {
    try {
      await navigator.clipboard.writeText(CURL_SNIPPET)
      setCtaCopied(true)
      window.setTimeout(() => setCtaCopied(false), 2000)
    } catch {
      setCtaCopied(false)
    }
  }
  // CTA 规格条 — 只放页面其他位置已出现过的平台事实（冷启动/模型/私有化/发票/可携带），
  // 静态不滚动；aria-hidden，纯装饰。
  const ctaFacts = [
    t('landing.coldStart'),
    t('landing.supportedModels'),
    t('landing.delivery.comp1'),
    t('landing.delivery.comp3'),
    t('landing.trust.sub'),
  ]
  return (
    <section id="cta" aria-labelledby="cta-title" className="relative isolate border-b border-enterprise-border px-4 py-16 sm:px-6 sm:py-24">
      <TickerTape items={ctaFacts} />
      <div className="mx-auto max-w-[760px] text-center">
        <SectionHeader
          eyebrow={String(t('landing.cta.hosted'))}
          index="09"
          title={String(t('landing.cta.title'))}
          subtitle={String(t('landing.cta.subtitle'))}
          tone="accent"
          titleId="cta-title"
          titleClassName="mx-auto mt-3 max-w-[22ch] text-3xl font-semibold leading-none tracking-tight text-enterprise-text sm:text-5xl"
        />
        <div className="landing-keep-dark relative mx-auto mt-16 max-w-[720px] overflow-hidden rounded-none border border-enterprise-border bg-enterprise-surface text-left shadow-hairline">
          <div className="flex h-10 items-center gap-1.5 border-b border-enterprise-border px-4">
            <span className="h-2.5 w-2.5 rounded-full bg-enterprise-border" aria-hidden="true" />
            <span className="h-2.5 w-2.5 rounded-full bg-enterprise-border" aria-hidden="true" />
            <span className="h-2.5 w-2.5 rounded-full bg-enterprise-border" aria-hidden="true" />
            <span className="ml-auto font-mono text-xs text-enterprise-subtle" aria-hidden="true">curl</span>
            <button
              type="button"
              onClick={handleCtaCopy}
              className="inline-flex shrink-0 items-center gap-1.5 rounded-pill border border-enterprise-border bg-enterprise-surface px-3 py-1 text-xs font-medium text-enterprise-text hover:border-enterprise-border-strong focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-enterprise-indigo"
            >
              <Copy className="h-3.5 w-3.5" aria-hidden="true" />
              {ctaCopied ? t('landing.hero.copied') : t('landing.hero.copyCommand')}
            </button>
          </div>
          <pre className="scroll-hint-x max-h-56 overflow-auto px-4 py-4 text-left font-mono text-xs leading-6 text-enterprise-text">{CURL_SNIPPET}</pre>
          {/* 模拟 SSE 响应流 — 命令下面的“跑起来”的样子；占位回复文案见 landing.cta.streamReply */}
          <CtaStream reply={String(t('landing.cta.streamReply'))} />
          <CornerMarks />
        </div>
        <div className="mt-8 flex flex-wrap items-center justify-center gap-3">
          {user || !AUTH_CLOSED ? (
            <PublicLink to={user ? '/dashboard' : '/register'} onClick={onSignupCta} className={primaryBtn}>
              {t('landing.cta.startUsing')} <span aria-hidden="true" className="landing-chev ml-1">→</span>
            </PublicLink>
          ) : (
            <span aria-disabled="true" className={closedCtaBtn}>{t('landing.closedCta')}</span>
          )}
          <button type="button" onClick={() => onOpenContact()} className={secondaryBtn}>
            {t('landing.cta.bookDemo')}
          </button>
        </div>
      </div>
    </section>
  )
}
