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
  const path = window.location.pathname.replace(/^\/en(?=\/|$)/, '') || '/'
  const base = 'https://togence.com'
  const canonical = `${base}${locale === 'en' ? '/en' : ''}${path}`
  const link = document.head.querySelector<HTMLLinkElement>('link[rel="canonical"]')
  if (link) link.href = canonical
  for (const alt of document.head.querySelectorAll<HTMLLinkElement>('link[rel="alternate"][hreflang]')) {
    alt.href = `${base}${alt.hreflang === 'en' ? '/en' : ''}${path}`
  }
  setMeta('property', 'og:url', canonical)
  setMeta('name', 'description', description)
  setMeta('property', 'og:title', title)
  setMeta('property', 'og:description', description)
  setMeta('property', 'og:locale', locale === 'zh' ? 'zh_CN' : 'en_US')
  setMeta('property', 'og:image', ogImage)
  setMeta('name', 'twitter:title', title)
  setMeta('name', 'twitter:description', description)
  setMeta('name', 'twitter:image', ogImage)
}
