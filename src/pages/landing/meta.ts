import type { Locale } from '@/i18n/config'

function setMeta(attribute: 'name' | 'property', key: string, content: string) {
  let meta = document.head.querySelector<HTMLMetaElement>(`meta[${attribute}="${key}"]`)
  if (!meta) {
    meta = document.createElement('meta')
    meta.setAttribute(attribute, key)
    document.head.appendChild(meta)
  }
  meta.content = content
}

export function applyLandingMeta({ title, description, locale }: { title: string; description: string; locale: Locale }) {
  document.title = `Togence — ${title}`
  setMeta('name', 'description', description)
  setMeta('property', 'og:title', title)
  setMeta('property', 'og:description', description)
  setMeta('property', 'og:locale', locale === 'zh' ? 'zh_CN' : 'en_US')
}
