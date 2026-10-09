// 最新动态 — 平台公告板（公开端点，与 Landing 顶条同源）。从 Dashboard.tsx 拆出（#37）。

import { Link } from 'react-router-dom'
import { useTranslation } from 'react-i18next'
import { Badge } from '@/components/ui/badge'
import { announcementActionPath, announcementTitle } from '@/lib/resources/announcements'
import type { fetchPublicAnnouncements } from '@/lib/resources/announcements'
import { formatRelativeTimeLocale } from '@/lib/unwrap'
import { useLocale } from '@/stores/locale'
import { errorChip } from './status'

export function UpdatesSection({
  announcementsQ,
}: {
  announcementsQ: { data?: Awaited<ReturnType<typeof fetchPublicAnnouncements>>; isLoading: boolean; isError: boolean; error: unknown; refetch: () => unknown }
}) {
  const { t } = useTranslation()
  const { locale } = useLocale()
  // 空列表整区隐藏：公告不是"本该有但为空"的资源，没有空态引导语义；
  // 错误位走本页 errorChip 惯例。
  return announcementsQ.isLoading ? (
    <div className="border-b border-enterprise-border bg-enterprise-surface px-4 py-4" aria-busy="true">
      <div className="space-y-2.5">
        {[0, 1, 2].map((i) => (
          <div key={i} className="h-5 w-2/3 bg-enterprise-raised motion-safe:animate-pulse" />
        ))}
      </div>
    </div>
  ) : announcementsQ.isError ? (
    <div className="border-b border-enterprise-border bg-enterprise-surface px-4 py-4">
      {errorChip(t, announcementsQ.error, () => void announcementsQ.refetch())}
    </div>
  ) : (announcementsQ.data?.length ?? 0) > 0 ? (
    <section
      role="region"
      aria-label={t('dashboard.updates.regionLabel', { defaultValue: '最新动态' })}
      className="border-b border-enterprise-border bg-enterprise-surface px-4 py-4"
    >
      <div className="flex items-center justify-between gap-3">
        <h3 className="text-sm font-semibold tracking-tight text-enterprise-text">
          {t('dashboard.updates.title', { defaultValue: '最新动态' })}
        </h3>
        <span className="font-mono text-xs text-enterprise-subtle">
          {t('dashboard.updates.count', { defaultValue: '{{count}} 条', count: announcementsQ.data!.length })}
        </span>
      </div>
      <ul className="mt-1 divide-y divide-enterprise-border">
        {announcementsQ.data!.slice(0, 5).map((item) => {
          const actionPath = announcementActionPath(item)
          const rel = formatRelativeTimeLocale(item.createdAt, locale)
          return (
            <li key={item.id} className="flex min-w-0 items-center gap-2.5 py-2">
              <Badge
                variant={item.kind === 'activity' ? 'info' : 'secondary'}
                className="shrink-0 font-mono text-xs"
              >
                {t(`announcements.kind.${item.kind}`)}
              </Badge>
              <span className="min-w-0 flex-1 truncate text-sm text-enterprise-text">
                {announcementTitle(item, locale)}
              </span>
              {actionPath ? (
                <Link
                  to={actionPath}
                  className="hidden shrink-0 text-xs font-medium text-enterprise-indigo underline decoration-enterprise-dim underline-offset-4 hover:text-enterprise-text focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-enterprise-indigo sm:inline"
                >
                  {t('announcements.cta')}
                </Link>
              ) : null}
              <span className="shrink-0 font-mono text-xs text-enterprise-subtle" title={rel.title}>
                {rel.label}
              </span>
            </li>
          )
        })}
      </ul>
    </section>
  ) : null
}
