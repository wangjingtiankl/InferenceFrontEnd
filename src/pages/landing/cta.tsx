// 终章 CTA — 完整 curl 独立代码卡（可复制）；实底带收尾。从 Landing.tsx 拆出（#37）。

import { useState } from 'react'
import { useTranslation } from 'react-i18next'
import { Copy } from 'lucide-react'
import { PublicLink } from '@/components/PublicLink'
import { TickerTape } from '@/components/TickerTape'
import { AUTH_CLOSED } from '@/lib/constants'
import { CtaStream, CornerMarks, SectionHeader } from './chrome'
import { CURL_ENDPOINT_LABEL, CURL_LINES, CURL_SNIPPET, primaryBtn, secondaryBtn, closedCtaBtn, useSignupCta, type CurlToken } from './shared'
import { sectionIndex } from './content'

// 命令 token → 语义色类。命令名最重、端点唯一强调、flag/标点退到背景、键值分两级；
// 全部是 enterprise-* token（无 Tailwind 默认色阶），对比度走 WCAG AA 探测。
// 底线：卡底 landing-keep-dark #16161c 上，subtle #85858e 是 4.93:1（过 AA），
// 再暗一档的 dim #5a5a63 只有 2.64:1 —— 标点与续行符不许用 dim。
const CURL_TOKEN_CLS: Record<CurlToken['c'] & string, string> = {
  cmd: 'font-medium text-enterprise-text',
  url: 'text-enterprise-indigo',
  flag: 'text-enterprise-subtle',
  key: 'text-enterprise-muted',
  val: 'text-enterprise-text',
  punct: 'text-enterprise-subtle',
}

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
  // CTA 规格条 — 只放页面其他位置已出现过的平台事实（冷启动/模型/私有化/发票），
  // 静态不滚动；aria-hidden，纯装饰。
  const ctaFacts = [
    t('landing.coldStart'),
    t('landing.supportedModels'),
    t('landing.delivery.comp1'),
    t('landing.delivery.comp3'),
  ]
  return (
    <section id="cta" aria-labelledby="cta-title" className="relative isolate border-b border-enterprise-border px-4 py-16 sm:px-6 sm:py-24">
      <TickerTape items={ctaFacts} />
      <div className="mx-auto max-w-[760px] text-center">
        <SectionHeader
          eyebrow={String(t('landing.cta.hosted'))}
          index={sectionIndex('cta')}
          title={String(t('landing.cta.title'))}
          subtitle={String(t('landing.cta.subtitle'))}
          tone="accent"
          titleId="cta-title"
          titleClassName="mx-auto mt-3 max-w-[22ch] text-3xl font-semibold leading-none tracking-tight text-enterprise-text sm:text-5xl"
        />
        <div className="landing-keep-dark relative mx-auto mt-16 max-w-[720px] overflow-hidden rounded-none border border-enterprise-border bg-enterprise-surface text-left shadow-hairline">
          {/* 图纸页眉 —— 三颗装饰圆点换成真题签（图纸编号 + 真实端点），高度与 hero 卡页眉同规格；
              原先被 ml-auto 挤到复制按钮左侧的 `curl` 标签一并去掉：端点本身就是窗口题。 */}
          <div className="flex h-10 items-center gap-3 border-b border-enterprise-border px-4 sm:h-8">
            <span aria-hidden="true" className="shrink-0 text-eyebrow uppercase text-enterprise-subtle">Sheet 08</span>
            <span aria-hidden="true" className="min-w-0 truncate font-mono text-xs text-enterprise-text">{CURL_ENDPOINT_LABEL}</span>
            <button
              type="button"
              onClick={handleCtaCopy}
              className="ml-auto inline-flex shrink-0 items-center gap-1.5 rounded-pill border border-enterprise-border bg-enterprise-surface px-3 py-1 font-mono text-xs text-enterprise-text hover:border-enterprise-border-strong focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-enterprise-indigo"
            >
              <Copy className="h-3.5 w-3.5" aria-hidden="true" />
              {ctaCopied ? t('landing.cta.copied') : t('landing.cta.copyCommand')}
            </button>
          </div>
          <pre className="scroll-hint-x max-h-56 overflow-auto px-4 py-4 text-left font-mono text-xs leading-6">
            {CURL_LINES.map((line, i) => (
              <span key={i} className="block whitespace-pre">
                {line.map((tok, j) => (
                  <span key={j} className={CURL_TOKEN_CLS[tok.c ?? 'punct']}>{tok.t}</span>
                ))}
              </span>
            ))}
          </pre>
          {/* 模拟 SSE 响应流 — 命令下面的“跑起来”的样子；占位回复文案见 landing.cta.streamReply */}
          <CtaStream reply={String(t('landing.cta.streamReply'))} />
          <CornerMarks />
        </div>
        <div className="mt-8 flex flex-wrap items-center justify-center gap-3">
          {user || !AUTH_CLOSED ? (
            <PublicLink to={user ? '/dashboard' : '/register'} onClick={onSignupCta} className={`${primaryBtn} group`}>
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
