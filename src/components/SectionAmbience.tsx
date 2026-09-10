// 章节环境光效 — hero「数据流」的 DOM 版：lane 细线 + 彗星包 + 脉冲点。
// 纯 CSS transform/opacity 动画（无视频解码开销），常驻循环，motion-reduce 下整体隐藏。
// variant="hero"：展示位加强版（5 条 lane 铺满整高、更亮、彗星更长），样式见 .section-ambience--hero。
type Comet = { delay: number; green?: boolean }
type Lane = { top: string; dur: number; reverse?: boolean; comets: Comet[] }

const SECTION_LANES: Lane[] = [
  { top: '24%', dur: 9.5, comets: [{ delay: -3 }, { delay: -7.75 }] },
  { top: '52%', dur: 12, reverse: true, comets: [{ delay: -5 }, { delay: -11, green: true }] },
  { top: '78%', dur: 8, comets: [{ delay: -1 }, { delay: -5 }] },
]

const HERO_LANES: Lane[] = [
  { top: '12%', dur: 8.5, comets: [{ delay: -2 }, { delay: -6.4 }] },
  { top: '30%', dur: 11, reverse: true, comets: [{ delay: -4.2 }, { delay: -9.6, green: true }] },
  { top: '48%', dur: 9, comets: [{ delay: -0.8 }, { delay: -5.4 }] },
  { top: '66%', dur: 12.5, reverse: true, comets: [{ delay: -3.1 }, { delay: -10.2 }] },
  { top: '84%', dur: 7.5, comets: [{ delay: -2.4, green: true }, { delay: -5.9 }] },
]

const SECTION_DOTS = [
  { left: '14%', top: '24%', delay: -0.5 },
  { left: '86%', top: '52%', delay: -1.8 },
  { left: '38%', top: '78%', delay: -2.6 },
]

const HERO_DOTS = [
  { left: '10%', top: '30%', delay: -0.5 },
  { left: '88%', top: '12%', delay: -1.8 },
  { left: '30%', top: '66%', delay: -2.6 },
  { left: '70%', top: '84%', delay: -1.1 },
]

export function SectionAmbience({ variant = 'section' }: { variant?: 'section' | 'hero' }) {
  const hero = variant === 'hero'
  const lanes = hero ? HERO_LANES : SECTION_LANES
  const dots = hero ? HERO_DOTS : SECTION_DOTS
  return (
    <div
      className={`section-ambience pointer-events-none absolute inset-0 -z-10 overflow-hidden motion-reduce:hidden${hero ? ' section-ambience--hero' : ''}`}
      aria-hidden="true"
    >
      {lanes.map((lane, i) => (
        <div key={i}>
          <div className="section-ambience-lane" style={{ top: lane.top }} />
          {lane.comets.map((c, j) => (
            <div
              key={j}
              className={`section-ambience-track${lane.reverse ? ' section-ambience-track--rl' : ''}`}
              style={{ top: lane.top, animationDuration: `${lane.dur}s`, animationDelay: `${c.delay}s` }}
            >
              <span
                className={`section-ambience-comet${c.green ? ' section-ambience-comet--green' : ''}${lane.reverse ? ' section-ambience-comet--rl' : ''}`}
              />
            </div>
          ))}
        </div>
      ))}
      {dots.map((d, i) => (
        <span
          key={`d${i}`}
          className="section-ambience-dot"
          style={{ left: d.left, top: d.top, animationDelay: `${d.delay}s` }}
        />
      ))}
    </div>
  )
}
