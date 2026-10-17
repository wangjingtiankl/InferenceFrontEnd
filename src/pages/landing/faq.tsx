// FAQ section — 左标题+联系（4 列） / 右手风琴（8 列）；坐标纸底。
// 从 Landing.tsx 拆出（#37）。

import { useMemo, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { ChevronDown } from 'lucide-react'
import { SectionHeader } from './chrome'
import { secondaryBtn, sectionShellPapered, blueprintLabel } from './shared'
import { sectionIndex } from './content'

type FaqItem = { q: string; a: string; link?: { href: string; labelKey: string } }

export function FaqSection({ onOpenContact }: { onOpenContact: () => void }) {
  const { t } = useTranslation()
  const [openFaq, setOpenFaq] = useState<number | null>(0)
  const FAQS = useMemo<FaqItem[]>(
    () => [
      { q: t('landing.faq.q1'), a: t('landing.faq.a1'), link: { href: '#compare', labelKey: 'landing.faq.verifyCompare' } },
      { q: t('landing.faq.q2'), a: t('landing.faq.a2'), link: { href: '#delivery', labelKey: 'landing.faq.verifyDelivery' } },
      { q: t('landing.faq.q3'), a: t('landing.faq.a3'), link: { href: '#how', labelKey: 'landing.faq.verifyHow' } },
      { q: t('landing.faq.q4'), a: t('landing.faq.a4') },
      { q: t('landing.faq.q5'), a: t('landing.faq.a5') },
      { q: t('landing.faq.q6'), a: t('landing.faq.a6'), link: { href: '#pricing', labelKey: 'landing.faq.verifyPricing' } },
      { q: t('landing.faq.q7'), a: t('landing.faq.a7') },
    ],
    [t],
  )
  return (
    <section id="faq" className={sectionShellPapered} aria-labelledby="faq-title">
      <div className="landing-paper" aria-hidden="true" />
      <div className="grid gap-10 px-4 sm:px-6 lg:grid-cols-[4fr_8fr] lg:gap-6">
        <div className="flex flex-col">
          <SectionHeader
            eyebrow={String(t('landing.faq.eyebrow'))}
            index={sectionIndex('faq')}
            title={String(t('landing.faq.title'))}
            subtitle={String(t('landing.faq.subtitle'))}
            align="left"
            titleId="faq-title"
          />
          {/* 联系卡贴底并顶对齐 —— 左栏原本 55% 空白（214px 墨 / 479px 盒），重心偏右。
              卡片吸到栏底让两栏等高，栏顶的标题到卡片之间由 grid 行距消化，视觉重量回到左侧。 */}
          <div className="mt-auto pt-10">
            <div className="border-t border-enterprise-border pt-6">
              <p className={blueprintLabel}>{t('landing.faq.contactEyebrow')}</p>
              <p className="mt-3 text-sm font-medium text-enterprise-text">{t('landing.faq.contactTitle')}</p>
              <button type="button" onClick={() => onOpenContact()} className={`${secondaryBtn} mt-3`}>
                {t('landing.faq.contactCta')}
              </button>
            </div>
          </div>
        </div>
        <div className="divide-y divide-enterprise-border rounded-none border border-enterprise-border bg-enterprise-surface">
          {FAQS.map((f, i) => {
            const open = openFaq === i
            return (
              <div key={f.q}>
                <button
                  type="button"
                  aria-expanded={open}
                  aria-controls={`faq-${i}`}
                  onClick={() => setOpenFaq(open ? null : i)}
                  className="flex w-full items-center justify-between gap-4 px-5 py-4 text-left focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-enterprise-indigo focus-visible:ring-inset"
                >
                  <span className="text-sm font-medium leading-6 text-enterprise-text sm:text-base">{f.q}</span>
                  <ChevronDown className={`h-4 w-4 shrink-0 text-enterprise-subtle transition-transform duration-fast ${open ? 'rotate-180 text-enterprise-text' : ''}`} />
                </button>
                <div id={`faq-${i}`} hidden={!open} className={open ? 'landing-fade-in px-5 pb-5' : 'hidden'}>
                  <div className="whitespace-pre-line text-sm leading-7 text-enterprise-muted">{f.a}</div>
                  {f.link ? (
                    <a
                      href={f.link.href}
                      className="mt-3 inline-flex items-center gap-1 font-mono text-xs text-enterprise-indigo underline-offset-4 hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-enterprise-indigo"
                    >
                      {t(f.link.labelKey)}
                      <span aria-hidden="true">→</span>
                    </a>
                  ) : null}
                </div>
              </div>
            )
          })}
        </div>
      </div>
    </section>
  )
}
