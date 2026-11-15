import { useRef, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { Copy, MessageCircle, X } from 'lucide-react'
import { copyText } from '@/lib/unwrap'
import { IconButton } from '@/components/ui/icon-button'
import { Modal } from '@/components/ui/modal'

/**
 * Contact dialog for the landing page's sales-assisted CTAs
 * ("预约演示" / "项目咨询" / footer 联系我们). Shows the WeChat id from
 * `landing.contact.wechatId` — a locale string so ops can swap it without
 * touching markup. Same a11y contract as DemoVideoModal via ui/Modal.
 */
export function ContactModal({ open, onClose }: { open: boolean; onClose: () => void }) {
  const { t } = useTranslation()
  const closeRef = useRef<HTMLButtonElement>(null)
  const [copied, setCopied] = useState(false)
  const wechatId = String(t('landing.contact.wechatId'))

  // Single clipboard entry point (unwrap.copyText) — non-secure contexts get the
  // textarea fallback instead of a TypeError on the missing navigator.clipboard.
  const handleCopy = async () => {
    if (await copyText(wechatId)) {
      setCopied(true)
      window.setTimeout(() => setCopied(false), 2000)
    }
  }

  return (
    <Modal
      open={open}
      onClose={onClose}
      labelledBy="contact-modal-title"
      initialFocusRef={closeRef}
      overlayClassName="motion-reduce:transition-none"
      backdropClassName="bg-black/70"
      className="w-full max-w-md border border-enterprise-border bg-enterprise-bg"
    >
      <div className="flex h-11 items-center justify-between gap-2 border-b border-enterprise-border px-4">
        <h2 id="contact-modal-title" className="truncate font-mono text-sm font-semibold text-enterprise-text">
          {t('landing.contact.title')}
        </h2>
        <IconButton
          ref={closeRef}
          type="button"
          onClick={onClose}
          aria-label={t('common.close')}
          className="text-enterprise-muted hover:text-enterprise-text focus-visible:ring-enterprise-indigo"
        >
          <X className="h-4 w-4" aria-hidden="true" />
        </IconButton>
      </div>
      <div className="p-6">
        <div className="flex items-center gap-3">
          <MessageCircle className="h-5 w-5 shrink-0 text-enterprise-indigo" aria-hidden="true" />
          <div className="min-w-0 flex-1">
            <p className="font-mono text-xs text-enterprise-subtle">{t('landing.contact.wechatLabel')}</p>
            <p className="mt-0.5 select-all font-mono text-lg font-semibold tracking-wide text-enterprise-text">{wechatId}</p>
          </div>
          <IconButton
            type="button"
            onClick={handleCopy}
            aria-label={String(t('landing.contact.copy'))}
            className="text-enterprise-muted hover:text-enterprise-text focus-visible:ring-enterprise-indigo"
          >
            <Copy className="h-4 w-4" aria-hidden="true" />
          </IconButton>
        </div>
        <p className="mt-3 min-h-5 font-mono text-xs text-enterprise-success" role="status">
          {copied ? t('landing.contact.copied') : ''}
        </p>
      </div>
    </Modal>
  )
}
