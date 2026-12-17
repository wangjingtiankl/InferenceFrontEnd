import { useState } from 'react'
import { useTranslation } from 'react-i18next'
import { Copy, Mail, MessageCircle } from 'lucide-react'
import { IconButton } from '@/components/ui/icon-button'
import { copyText } from '@/lib/unwrap'
import type { ContactInquiry } from '@/pages/landing/content'

export function ContactOptions({
  compact = false,
  sharp = false,
  inquiry = null,
}: {
  compact?: boolean
  sharp?: boolean
  inquiry?: ContactInquiry | null
}) {
  const { t } = useTranslation()
  const [copied, setCopied] = useState<'wechat' | 'email' | 'inquiry' | null>(null)
  const wechatId = String(t('landing.contact.wechatId'))
  const email = String(t('landing.contact.email'))
  const qrSrc = String(import.meta.env.VITE_CONTACT_WECHAT_QR ?? '').trim()
  const inquirySummary = inquiry
    ? String(
        t('landing.contact.inquirySummary', {
          size: inquiry.modelSizeB,
          context: `${inquiry.contextTokens / 1024}K`,
          concurrency: inquiry.peakConcurrency,
          term: String(t(`landing.pricing.tier.${inquiry.tier}`)),
        }),
      )
    : null
  const mailHref =
    inquiry && inquirySummary
      ? `mailto:${email}?subject=${encodeURIComponent(
          String(t('landing.contact.inquiryMailSubject', { size: inquiry.modelSizeB })),
        )}&body=${encodeURIComponent(inquirySummary)}`
      : `mailto:${email}`

  const copyWechat = async () => {
    if (await copyText(wechatId)) {
      setCopied('wechat')
      window.setTimeout(() => setCopied(null), 2000)
    }
  }

  const copyEmail = async () => {
    if (await copyText(email)) {
      setCopied('email')
      window.setTimeout(() => setCopied(null), 2000)
    }
  }

  const copyInquiry = async () => {
    if (!inquirySummary) return
    if (await copyText(inquirySummary)) {
      setCopied('inquiry')
      window.setTimeout(() => setCopied(null), 2000)
    }
  }

  return (
    <div className="space-y-4">
      {inquirySummary ? (
        <div className="border border-enterprise-border bg-enterprise-surface p-3.5">
          <div className="flex items-center justify-between gap-2">
            <p className="font-sans text-xs font-medium text-enterprise-subtle">{t('landing.contact.inquiryLabel')}</p>
            <button
              type="button"
              onClick={copyInquiry}
              className="inline-flex items-center gap-1 font-sans text-xs font-medium text-enterprise-indigo hover:text-enterprise-text focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-enterprise-indigo"
            >
              <Copy className="h-3.5 w-3.5" aria-hidden="true" />
              {copied === 'inquiry' ? t('landing.contact.copiedInquiry') : t('landing.contact.copyInquiry')}
            </button>
          </div>
          <p className="mt-1.5 select-all font-mono text-xs leading-5 text-enterprise-text">{inquirySummary}</p>
        </div>
      ) : null}
      <div className={qrSrc ? (compact ? 'grid gap-4 sm:grid-cols-[96px_minmax(0,1fr)]' : 'grid gap-5 sm:grid-cols-[120px_minmax(0,1fr)]') : undefined}>
        {qrSrc ? (
          <img
            src={qrSrc}
            alt={String(t('landing.contact.qrAlt'))}
            width={120}
            height={120}
            className={compact ? 'h-24 w-24 border border-enterprise-border p-1' : 'h-[120px] w-[120px] border border-enterprise-border p-1'}
          />
        ) : null}
        <div className="min-w-0 space-y-4">
          <div className="flex items-start gap-3">
            <MessageCircle className="mt-0.5 h-5 w-5 shrink-0 text-enterprise-indigo" aria-hidden="true" />
            <div className="min-w-0 flex-1">
              <p className="font-sans text-xs text-enterprise-subtle">{t('landing.contact.wechatLabel')}</p>
              <p className="mt-0.5 select-all font-mono text-base font-semibold tracking-wide text-enterprise-text sm:text-lg">{wechatId}</p>
            </div>
            <IconButton
              type="button"
              sharp={sharp}
              onClick={copyWechat}
              aria-label={String(t('landing.contact.copy'))}
              className="text-enterprise-muted hover:text-enterprise-text focus-visible:ring-enterprise-indigo"
            >
              <Copy className="h-4 w-4" aria-hidden="true" />
            </IconButton>
          </div>
          <div className="flex items-start gap-3">
            <Mail className="mt-0.5 h-5 w-5 shrink-0 text-enterprise-indigo" aria-hidden="true" />
            <div className="min-w-0 flex-1">
              <p className="font-sans text-xs text-enterprise-subtle">{t('landing.contact.emailLabel')}</p>
              <a
                href={mailHref}
                className="mt-0.5 block break-all font-mono text-sm font-semibold text-enterprise-text underline decoration-enterprise-dim underline-offset-4 hover:text-enterprise-indigo focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-enterprise-indigo sm:text-base"
              >
                {email}
              </a>
            </div>
            <IconButton
              type="button"
              sharp={sharp}
              onClick={copyEmail}
              aria-label={String(t('landing.contact.copyEmail'))}
              className="text-enterprise-muted hover:text-enterprise-text focus-visible:ring-enterprise-indigo"
            >
              <Copy className="h-4 w-4" aria-hidden="true" />
            </IconButton>
          </div>
          <p className="font-sans text-xs leading-5 text-enterprise-subtle" role="status">
            {copied === 'wechat'
              ? t('landing.contact.copied')
              : copied === 'email'
                ? t('landing.contact.copiedEmail')
                : copied === 'inquiry'
                  ? t('landing.contact.copiedInquiry')
                  : t('landing.contact.placeholderNote')}
          </p>
        </div>
      </div>
    </div>
  )
}
