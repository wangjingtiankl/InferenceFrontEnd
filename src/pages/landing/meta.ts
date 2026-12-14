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
  const ogImage = locale === 'zh' ? 'https://togence.com/og-card.png' : 'https://togence.com/og-card-en.png'
  document.title = `Togence — ${title}`
  setMeta('name', 'description', description)
  setMeta('property', 'og:title', title)
  setMeta('property', 'og:description', description)
  setMeta('property', 'og:locale', locale === 'zh' ? 'zh_CN' : 'en_US')
  setMeta('property', 'og:image', ogImage)
  setMeta('name', 'twitter:title', title)
  setMeta('name', 'twitter:description', description)
  setMeta('name', 'twitter:image', ogImage)
}
