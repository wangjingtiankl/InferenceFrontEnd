import { useRef } from 'react'
import { useTranslation } from 'react-i18next'
import { X } from 'lucide-react'
import { IconButton } from '@/components/ui/icon-button'
import { Modal } from '@/components/ui/modal'

/**
 * Accessible video dialog for the landing page's "watch demo" action.
 * Plays the pre-rendered product walkthrough (public/media/demo.<lang>.mp4)
 * produced by demo/ — never any Remotion runtime: the video is a plain file.
 *
 * A11y (via ui/Modal): role=dialog + aria-modal, focus moves to the close
 * button on open and is trapped inside while open, Esc / backdrop click /
 * close button all close, focus returns to the trigger on close.
 * Video never autoplays (preload=none).
 */
export function DemoVideoModal({ open, onClose, lang }: { open: boolean; onClose: () => void; lang: 'zh' | 'en' }) {
  const { t } = useTranslation()
  const closeRef = useRef<HTMLButtonElement>(null)

  return (
    <Modal
      open={open}
      onClose={onClose}
      labelledBy="demo-video-title"
      initialFocusRef={closeRef}
      overlayClassName="motion-reduce:transition-none"
      backdropClassName="bg-black/70"
      className="w-full max-w-4xl border border-enterprise-border bg-enterprise-bg"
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
      {/* 无音轨的产品录屏 — 无字幕轨可配，controls 由浏览器提供 */}
      <video
        controls
        preload="none"
        playsInline
        src={`/media/demo.${lang}.mp4`}
        className="block aspect-video w-full bg-black"
      />
    </Modal>
  )
}
