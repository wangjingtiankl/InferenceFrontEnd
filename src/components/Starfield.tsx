// 星点阵 — features 区环境层：两层视差星点，极慢漂移 + 部分闪烁（与 hero stream 完全不同的安静词汇）。
// 功能格是实底（gap-px 发丝线结构），星星分布在标题带与底部留白两条可视带。
// 坐标由带盐正弦散列确定，刷新/重渲染稳定；纯 CSS 动画，motion-reduce 下整体隐藏。
import type { CSSProperties } from 'react'

type Star = {
  left: string
  top: string
  near: boolean
  green: boolean
  twinkle: boolean
  dur: number
  tw: string
  delay: string
}

const seeded = (i: number, salt: number) => {
  const x = Math.sin(i * 127.1 + salt * 311.7) * 43758.5453
  return x - Math.floor(x)
}

const STARS: Star[] = Array.from({ length: 40 }, (_, i) => ({
  left: `${(seeded(i, 1) * 94 + 3).toFixed(2)}%`,
  top:
    i % 10 < 7
      ? `${(seeded(i, 2) * 26 + 2).toFixed(2)}%` // 顶部标题带
      : `${(seeded(i, 2) * 12 + 85).toFixed(2)}%`, // 底部留白带
  near: i % 4 === 0,
  green: i % 9 === 4,
  twinkle: i % 3 !== 2,
  dur: 46 + Math.round(seeded(i, 3) * 28),
  tw: (3.2 + seeded(i, 4) * 2.8).toFixed(1),
  delay: `-${(seeded(i, 5) * 70).toFixed(1)}s`,
}))

export function Starfield() {
  return (
    <div
      className="starfield pointer-events-none absolute inset-0 -z-10 overflow-hidden motion-reduce:hidden"
      aria-hidden="true"
    >
      {STARS.map((s, i) => (
        <span
          key={i}
          className={`star${s.near ? ' star--near' : ''}${s.green ? ' star--green' : ''}${s.twinkle ? ' star--twinkle' : ''}`}
          style={{ left: s.left, top: s.top, '--d': `${s.dur}s`, '--t': `${s.tw}s`, '--dl': s.delay } as CSSProperties}
        />
      ))}
    </div>
  )
}
