import { useEffect, useRef } from 'react'
import { useTranslation } from 'react-i18next'
import { X } from 'lucide-react'
import { IconButton } from '@/components/ui/icon-button'

/**
 * Accessible video dialog for the landing page's "watch demo" action.
 * Plays the pre-rendered product walkthrough (public/media/demo.<lang>.mp4)
 * produced by demo/ — never any Remotion runtime: the video is a plain file.
 *
 * A11y: role=dialog + aria-modal, focus moves to the close button on open and
 * is trapped inside while open, Esc / backdrop click / close button all close,
 * focus returns to the trigger on close. Video never autoplays (preload=none).
 */
export function DemoVideoModal({ open, onClose, lang }: { open: boolean; onClose: () => void; lang: 'zh' | 'en' }) {
  const { t } = useTranslation()
  const dialogRef = useRef<HTMLDivElement>(null)
  const closeRef = useRef<HTMLButtonElement>(null)
  const restoreFocusRef = useRef<HTMLElement | null>(null)

  useEffect(() => {
    if (!open) return
    restoreFocusRef.current = document.activeElement as HTMLElement | null
    closeRef.current?.focus()

    function onKey(e: KeyboardEvent) {
      if (e.key === 'Escape') {
        e.stopPropagation()
        onClose()
        return
      }
      if (e.key !== 'Tab') return
      const dialog = dialogRef.current
      if (!dialog) return
      const focusables = Array.from(
        dialog.querySelectorAll<HTMLElement>('button:not([disabled]), video, [href], [tabindex]:not([tabindex="-1"])'),
      )
      if (focusables.length === 0) return
      const first = focusables[0]!
      const last = focusables[focusables.length - 1]!
      const active = document.activeElement
      const inside = active instanceof Node && dialog.contains(active)
      if (e.shiftKey && (!inside || active === first)) {
        e.preventDefault()
        last.focus()
      } else if (!e.shiftKey && (!inside || active === last)) {
        e.preventDefault()
        first.focus()
      }
    }
    document.addEventListener('keydown', onKey, true)
    return () => {
      document.removeEventListener('keydown', onKey, true)
      restoreFocusRef.current?.focus?.()
    }
  }, [open, onClose])

  if (!open) return null

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 p-4 motion-reduce:transition-none"
      onClick={onClose}
    >
      <div
        ref={dialogRef}
        role="dialog"
        aria-modal="true"
        aria-labelledby="demo-video-title"
        className="relative w-full max-w-4xl border border-enterprise-border bg-enterprise-bg"
        onClick={(e) => e.stopPropagation()}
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
      </div>
    </div>
  )
}
