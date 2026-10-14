import { useState, type CSSProperties } from 'react'

// hero「数据流」环境层：彗星包，纯 CSS 循环（stream 是 hero 独占的品牌签名）。
// 纯 CSS transform/opacity 动画，常驻循环，motion-reduce 下整体隐藏。
// lane 位置每次挂载随机（分带内抖动）：固定轨道重复切同一行文字会读作机械底纹；
// 抖动后横穿依旧，但每次访问的落点不同——氛围在、刀口不重复。
type Comet = { delay: number; green?: boolean }
type Band = { base: [number, number]; md: [number, number]; lg: [number, number] }
type Lane = { top: { base: string; md: string; lg: string }; dur: number; reverse?: boolean; comets: Comet[] }
// 内联自定义属性 TS 不认类型：轨道纵向位置由 late.css 按断点读这三个变量
type LaneStyle = CSSProperties & { '--lane-base': string; '--lane-md': string; '--lane-lg': string }

const rand = (lo: number, hi: number) => lo + Math.random() * (hi - lo)

// 分带是量出来的，不是估的。彗星横穿整个 hero，只要任一条分带压住文案块
// （.landing-hero-stagger：徽章→题→副题→CTA→起价行），静止帧就是一道划穿标题的
// 横线。各断点下文案块占 hero 高度的 headless 实测最不利上沿：
//   <640      6.7%      <640 是单列，文案只占上半屏
//   640–1024  10.3%
//   ≥1024    19.6%      lg 起左右分栏，文案几乎填满整列
// 所以全部轨道都收进文案块上方的顶部留白，并按档留出余量（上沿减去本档最高轨道
// ≥1.2% hero 高度，彗星头点 ±3px 也让得开）。
//
// 不要把轨道改放「文案块底沿与下方不透明面板之间那道窄缝」：缝的位置是
// (H − 标尺条高 − 24px)/H → (H − 标尺条高)/H，而标尺条高**随语种和徽章件数变化**
// （zh 三条徽章 37.5px，en 三条徽章 59.5px）。同一个百分数在两种语言里落在缝的两侧
// ——实测 zh 要 ≥93%、en@1440 要 ≥90.1%、en@1024 又要 ≤89.7%，无解，窄缝档已撤。
const LANE_BANDS: Band[] = [
  { base: [0.5, 1.3], md: [0.9, 1.9], lg: [1.8, 3.6] },
  { base: [1.9, 2.7], md: [3.0, 4.0], lg: [6.0, 7.8] },
  { base: [3.3, 4.1], md: [5.1, 6.1], lg: [10.2, 12.0] },
  { base: [4.7, 5.5], md: [7.2, 8.2], lg: [14.4, 16.2] },
]

function makeLanes(): Lane[] {
  return LANE_BANDS.map((band, i) => ({
    top: {
      base: `${rand(...band.base).toFixed(2)}%`,
      md: `${rand(...band.md).toFixed(2)}%`,
      lg: `${rand(...band.lg).toFixed(2)}%`,
    },
    dur: rand(7.5, 13),
    reverse: i % 2 === 1,
    comets: [
      { delay: -rand(0.5, 5) },
      { delay: -rand(6, 11), green: Math.random() < 0.35 },
    ],
  }))
}

const laneStyle = (lane: Lane, c: Comet): LaneStyle => ({
  '--lane-base': lane.top.base,
  '--lane-md': lane.top.md,
  '--lane-lg': lane.top.lg,
  animationDuration: `${lane.dur}s`,
  animationDelay: `${c.delay}s`,
})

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
              style={laneStyle(lane, c)}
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
