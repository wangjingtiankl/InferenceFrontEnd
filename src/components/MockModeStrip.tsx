// The MOCK MODE strip — a developer affordance, not product copy.
//
// With VITE_MOCK=true the in-process mock is mounted BEFORE the dev proxy
// (mock/server.ts), so /api/* never reaches a real backend. The only sign of
// that used to be one line in the dev-server log, and the consequence ("why
// doesn't my backend change show up?") is expensive to diagnose. This says it
// where the developer is looking.
//
// It renders NOTHING unless the mock is actually serving — a build without
// VITE_MOCK, and a test run, both get a clean chrome.
import { useTranslation } from 'react-i18next'
import { MOCK_MODE } from '@/lib/mockMode'

export function MockModeStrip() {
  const { t } = useTranslation()
  if (!MOCK_MODE) return null
  return (
    <div role="status" className="border-b border-enterprise-border bg-enterprise-raised">
      <div className="mx-auto flex w-full max-w-[1280px] min-w-0 items-center gap-3 px-4 py-1.5 font-mono text-xs leading-5 text-enterprise-muted sm:px-6 2xl:max-w-[1650px]">
        <span className="h-1.5 w-1.5 shrink-0 rounded-full bg-enterprise-indigo" aria-hidden="true" />
        <span className="min-w-0 flex-1 truncate text-enterprise-text">{t('layout.mockMode')}</span>
      </div>
    </div>
  )
}
