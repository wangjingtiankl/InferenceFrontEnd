import { useLocale } from '@/stores/locale'
import { useCountUp } from '@/lib/use-count-up'
import { formatPrice } from '@/lib/format'

// Count-up 金额/合计 — hook 住在叶子组件里，Billing 主体（有早退分支）零 hook 改动。
// 金额走 precision:2，配合 tabular-nums 逐帧不抖宽；日期区间切换时从当前显示值平滑过渡。
export function AnimatedCny({ value, className }: { value: number; className?: string }) {
  const { locale } = useLocale()
  const display = useCountUp(value, { precision: 2 })
  return <span className={className}>{formatPrice(display, { locale })}</span>
}
