// TickerTape — CTA 区信息跑马灯：复用 .landing-marquee 滚动，轨道内容双份实现 -50% 无缝循环，
// 行内条目再翻倍保证宽视口不断流；纯装饰，aria-hidden。
export function TickerTape({ items }: { items: string[] }) {
  return (
    <div className="ticker-tape landing-marquee mb-12 border-y border-enterprise-border py-3.5" aria-hidden="true">
      <div className="landing-marquee-track" style={{ animationDuration: '44s' }}>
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
  )
}
