// hero「数据流」环境层：lane 细线 + 彗星包 + 脉冲点，纯 CSS 循环（stream 是 hero 独占的品牌签名）。
// 纯 CSS transform/opacity 动画，常驻循环，motion-reduce 下整体隐藏。
type Comet = { delay: number; green?: boolean }

const LANES: { top: string; dur: number; reverse?: boolean; comets: Comet[] }[] = [
  { top: '12%', dur: 8.5, comets: [{ delay: -2 }, { delay: -6.4 }] },
  { top: '30%', dur: 11, reverse: true, comets: [{ delay: -4.2 }, { delay: -9.6, green: true }] },
  { top: '48%', dur: 9, comets: [{ delay: -0.8 }, { delay: -5.4 }] },
  { top: '66%', dur: 12.5, reverse: true, comets: [{ delay: -3.1 }, { delay: -10.2 }] },
  { top: '84%', dur: 7.5, comets: [{ delay: -2.4, green: true }, { delay: -5.9 }] },
]

const DOTS = [
  { left: '10%', top: '30%', delay: -0.5 },
  { left: '88%', top: '12%', delay: -1.8 },
  { left: '30%', top: '66%', delay: -2.6 },
  { left: '70%', top: '84%', delay: -1.1 },
]

export function StreamAmbience() {
  return (
    <div
      className="stream-ambience pointer-events-none absolute inset-0 -z-10 overflow-hidden motion-reduce:hidden"
      aria-hidden="true"
    >
      {LANES.map((lane, i) => (
        <div key={i}>
          <div className="stream-ambience-lane" style={{ top: lane.top }} />
          {lane.comets.map((c, j) => (
            <div
              key={j}
              className={`stream-ambience-track${lane.reverse ? ' stream-ambience-track--rl' : ''}`}
              style={{ top: lane.top, animationDuration: `${lane.dur}s`, animationDelay: `${c.delay}s` }}
            >
              <span
                className={`stream-ambience-comet${c.green ? ' stream-ambience-comet--green' : ''}${lane.reverse ? ' stream-ambience-comet--rl' : ''}`}
              />
            </div>
          ))}
        </div>
      ))}
      {DOTS.map((d, i) => (
        <span
          key={`d${i}`}
          className="stream-ambience-dot"
          style={{ left: d.left, top: d.top, animationDelay: `${d.delay}s` }}
        />
      ))}
    </div>
  )
}
