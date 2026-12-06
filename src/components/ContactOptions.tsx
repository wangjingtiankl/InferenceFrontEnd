import { useState } from 'react'
import { useTranslation } from 'react-i18next'
import { Copy, Mail, MessageCircle } from 'lucide-react'
import { IconButton } from '@/components/ui/icon-button'
import { copyText } from '@/lib/unwrap'

export function ContactOptions({ compact = false }: { compact?: boolean }) {
  const { t } = useTranslation()
  const [copied, setCopied] = useState(false)
  const wechatId = String(t('landing.contact.wechatId'))
  const email = String(t('landing.contact.email'))

  const copyWechat = async () => {
    if (await copyText(wechatId)) {
      setCopied(true)
      window.setTimeout(() => setCopied(false), 2000)
    }
  }

  return (
    <div className={compact ? 'grid gap-4 sm:grid-cols-[96px_minmax(0,1fr)]' : 'grid gap-5 sm:grid-cols-[120px_minmax(0,1fr)]'}>
      <img
        src="/media/wechat-qr-placeholder.svg"
        alt={String(t('landing.contact.qrAlt'))}
        width={120}
        height={120}
        className={compact ? 'h-24 w-24 border border-enterprise-border p-1' : 'h-[120px] w-[120px] border border-enterprise-border p-1'}
      />
      <div className="min-w-0 space-y-4">
        <div className="flex items-start gap-3">
          <MessageCircle className="mt-0.5 h-5 w-5 shrink-0 text-enterprise-indigo" aria-hidden="true" />
          <div className="min-w-0 flex-1">
            <p className="font-sans text-sm text-enterprise-subtle">{t('landing.contact.wechatLabel')}</p>
            <p className="mt-0.5 select-all font-mono text-lg font-semibold tracking-wide text-enterprise-text">{wechatId}</p>
          </div>
          <IconButton
            type="button"
            onClick={copyWechat}
            aria-label={String(t('landing.contact.copy'))}
            className="text-enterprise-muted hover:text-enterprise-text focus-visible:ring-enterprise-indigo"
          >
            <Copy className="h-4 w-4" aria-hidden="true" />
          </IconButton>
        </div>
        <div className="flex items-start gap-3">
          <Mail className="mt-0.5 h-5 w-5 shrink-0 text-enterprise-indigo" aria-hidden="true" />
          <div className="min-w-0">
            <p className="font-sans text-sm text-enterprise-subtle">{t('landing.contact.emailLabel')}</p>
            <a
              href={`mailto:${email}`}
              className="mt-0.5 block break-all font-mono text-base font-semibold text-enterprise-text underline decoration-enterprise-dim underline-offset-4 hover:text-enterprise-indigo focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-enterprise-indigo"
            >
              {email}
            </a>
          </div>
        </div>
        <p className="font-sans text-xs leading-5 text-enterprise-subtle" role="status">
          {copied ? t('landing.contact.copied') : t('landing.contact.placeholderNote')}
        </p>
      </div>
    </div>
  )
}
