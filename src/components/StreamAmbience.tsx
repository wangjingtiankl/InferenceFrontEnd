import { useState, type CSSProperties } from 'react'

type Comet = { delay: number; green?: boolean }
type Band = { base: [number, number]; md: [number, number]; lg: [number, number] }
type Lane = { top: { base: string; md: string; lg: string }; dur: number; reverse?: boolean; comets: Comet[] }
type LaneStyle = CSSProperties & { '--lane-base': string; '--lane-md': string; '--lane-lg': string }

const rand = (lo: number, hi: number) => lo + Math.random() * (hi - lo)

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
