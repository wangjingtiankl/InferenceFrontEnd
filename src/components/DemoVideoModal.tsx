import { useRef } from 'react'
import { useTranslation } from 'react-i18next'
import { X } from 'lucide-react'
import { IconButton } from '@/components/ui/icon-button'
import { Modal } from '@/components/ui/modal'
import { useEffectiveTheme } from '@/lib/theme'

export function DemoVideoModal({ open, onClose, lang }: { open: boolean; onClose: () => void; lang: 'zh' | 'en' }) {
  const { t } = useTranslation()
  const closeRef = useRef<HTMLButtonElement>(null)
  const effectiveTheme = useEffectiveTheme()
  const poster =
    effectiveTheme === 'dark'
      ? `/media/console-deploy-quote.dark.${lang}.png`
      : `/media/console-deploy-quote.${lang}.png`

  return (
    <Modal
      open={open}
      onClose={onClose}
      labelledBy="demo-video-title"
      initialFocusRef={closeRef}
      overlayClassName="motion-reduce:transition-none"
      backdropClassName="ldg-modal-backdrop bg-black/70"
      className="ldg-modal-panel w-full max-w-4xl border border-enterprise-border bg-enterprise-bg"
    >
      <div className="flex h-11 items-center justify-between gap-2 border-b border-enterprise-border px-4">
        <h2 id="demo-video-title" className="truncate font-mono text-sm font-semibold text-enterprise-text">
          {t('landing.hero.watchDemo')}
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
      <video
        controls
        autoPlay
        muted
        playsInline
        preload="metadata"
        poster={poster}
        src={`/media/demo.${lang}.mp4`}
        className="block aspect-video w-full bg-black"
      >
        <track kind="captions" src={`/media/demo.${lang}.vtt`} srcLang={lang === 'zh' ? 'zh' : 'en'} label={lang === 'zh' ? '中文' : 'English'} default />
      </video>
    </Modal>
  )
}
