// 异步三件套 — 状态位统一 pulsing badge 占位；错误 chip 一律附 retry。
// Dashboard 各分块共用（原 Dashboard 内联 helper，拆出时提升为共享函数，#37）。

import type { TFunction } from 'i18next'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { formatApiError } from '@/lib/api'

export const loadingBadge = (t: TFunction) => (
  <Badge variant="outline" aria-busy="true" className="motion-safe:animate-pulse">{t('common.loading')}</Badge>
)
export const errorChip = (t: TFunction, error: unknown, refetch: () => void) => (
  <span className="inline-flex flex-wrap items-center gap-2">
    <span className="font-mono text-xs text-enterprise-danger">{formatApiError(error, String(error))}</span>
    <Button variant="outline" size="sm" className="h-7 px-3 text-xs" onClick={refetch}>
      {t('common.retry')}
    </Button>
  </span>
)
