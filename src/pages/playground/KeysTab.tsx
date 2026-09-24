import { useTranslation } from 'react-i18next'
import { ApiKeys } from '@/pages/ApiKeys'
import { JsonViewer } from '@/components/JsonViewer'
import { ListError } from '@/components/ui/list-row'
import type { ApiKey } from '@/types/api'

export function KeysTab({
  keysData,
  keysError,
  onKeysRetry,
}: {
  keysData: ApiKey[] | undefined
  keysError: string | null
  onKeysRetry: () => void
}) {
  const { t } = useTranslation()

  return (
    <div className="space-y-4">
      {/* 密钥管理 = /api-keys 同一份组件（创建/列表/吊销），不再是原始 JSON dump */}
      <ApiKeys embedded />
      {keysError ? <ListError message={keysError} onRetry={onKeysRetry} /> : null}
      {keysData != null ? (
        <details className="rounded-none border border-enterprise-border bg-enterprise-bg">
          <summary className="min-h-10 cursor-pointer list-none px-4 py-2 text-xs text-enterprise-muted hover:text-enterprise-text focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-enterprise-indigo">
            {t('playground.rawData', { defaultValue: '原始数据' })}
          </summary>
          <div className="border-t border-enterprise-border p-3">
            <JsonViewer data={keysData} title={t('playground.tabs.keys', { defaultValue: '密钥' })} defaultCollapsed variant="reference" />
          </div>
        </details>
      ) : null}
    </div>
  )
}
