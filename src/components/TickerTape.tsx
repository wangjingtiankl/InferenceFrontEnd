import { useState } from 'react'
import { useTranslation } from 'react-i18next'
import { Pause, Play } from 'lucide-react'

// TickerTape — CTA 区信息跑马灯：复用 .landing-marquee 滚动，轨道内容双份实现 -50% 无缝循环，
// 行内条目再翻倍保证宽视口不断流。文字本身 aria-hidden（装饰带），
// 但无限滚动必须可停：WCAG 2.2.2 要求 >5s 的自动运动可暂停。hover / 聚焦即停，
// 并给显式开关；减弱动效下 CSS 本身不播（late.css 的 no-preference 门），开关同步禁用。
export function TickerTape({ items }: { items: string[] }) {
  const { t } = useTranslation()
  const [paused, setPaused] = useState(false)
  return (
    <div className="group relative mb-12">
      <div
        className="ticker-tape landing-marquee border-y border-enterprise-border py-3.5"
        aria-hidden="true"
        onMouseEnter={() => setPaused(true)}
        onMouseLeave={() => setPaused(false)}
      >
        <div
          className="landing-marquee-track group-hover:[animation-play-state:paused] group-focus-within:[animation-play-state:paused]"
          style={{ animationDuration: '44s', animationPlayState: paused ? 'paused' : 'running' }}
        >
          {[0, 1].map((half) => (
            <span key={half} className="inline-flex items-center">
              {[...items, ...items].map((it, i) => (
                <span key={i} className="ticker-tape-item font-mono text-xs text-enterprise-subtle">
                  {it}
                </span>
              ))}
            </span>
          ))}
        </div>
      </div>
      {/* 键盘可达的显式暂停（hover 只是附加手势）。按钮覆盖在带的右端，
          不占布局高度，减弱动效时 disabled——那时 CSS 本来就不播。 */}
      <button
        type="button"
        onClick={() => setPaused((p) => !p)}
        aria-pressed={paused}
        className="absolute right-2 top-1/2 hidden h-8 w-8 -translate-y-1/2 items-center justify-center border border-enterprise-border bg-enterprise-surface text-enterprise-subtle hover:text-enterprise-text focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-enterprise-indigo motion-reduce:hidden md:flex"
      >
        {paused ? <Play className="h-3.5 w-3.5" aria-hidden="true" /> : <Pause className="h-3.5 w-3.5" aria-hidden="true" />}
        <span className="sr-only">{paused ? t('landing.hero.demo.controls.play') : t('landing.hero.demo.controls.pause')}</span>
      </button>
    </div>
  )
}
