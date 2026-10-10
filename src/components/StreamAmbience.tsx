import { useState } from 'react'

// hero「数据流」环境层：彗星包，纯 CSS 循环（stream 是 hero 独占的品牌签名）。
// 纯 CSS transform/opacity 动画，常驻循环，motion-reduce 下整体隐藏。
// lane 位置每次挂载随机（分带内抖动）：固定轨道重复切同一行文字会读作机械底纹；
// 抖动后横穿依旧，但每次访问的落点不同——氛围在、刀口不重复。
type Comet = { delay: number; green?: boolean }
type Lane = { top: string; dur: number; reverse?: boolean; comets: Comet[] }

const rand = (lo: number, hi: number) => lo + Math.random() * (hi - lo)

const LANE_BANDS: [number, number][] = [
  [8, 20],
  [26, 42],
  [46, 62],
  [66, 80],
  [84, 94],
]

function makeLanes(): Lane[] {
  return LANE_BANDS.map(([lo, hi], i) => ({
    top: `${rand(lo, hi).toFixed(1)}%`,
    dur: rand(7.5, 13),
    reverse: i % 2 === 1,
    comets: [
      { delay: -rand(0.5, 5) },
      { delay: -rand(6, 11), green: Math.random() < 0.35 },
    ],
  }))
}

export function StreamAmbience() {
  const [lanes] = useState(makeLanes)

  return (
    <div
      className="stream-ambience pointer-events-none absolute inset-0 overflow-hidden motion-reduce:hidden"
      style={{ zIndex: -1 }}
      aria-hidden="true"
    >
      {lanes.map((lane, i) => (
        // 不再画静态 lane 细线——被不透明底色元素截断时读作「线断了」；
        // 彗星自带尾迹，钻过文字块底部是自然的「穿行」，不需要轨道线。
        <div key={i}>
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
    </div>
  )
}
