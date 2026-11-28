
import { type Geometry, wrap } from './geometry'

export const GATE_U = 0.32

export type Timeline = {
  depStart: number
  depEnd: number
  gate: number
  trainStart: number
  trainEnd: number
  evalStart: number
  evalEnd: number
  depEndT: number
  gateT: number
  trainStartT: number
  trainEndT: number
  evalStartT: number
  evalEndT: number
  gateOpenA: number
  gateOpenB: number
  gateShutA: number
  gateShutB: number
  flipA: number
  flipB: number
  lead: readonly [number, number, number]
  tick: number
  land: readonly [number, number, number]
  landT: readonly [number, number, number]
  rowOpen: number
  rowOpenT: number
  landOff: readonly [number, number, number]
  arrFadeA: number
  arrFadeB: number
  flip2A: number
  flip2B: number
  liveAT: number
  liveBT: number
  liveCT: number
}

export function buildTimeline(geo: Geometry): Timeline {
  const depStart = geo.gnOf('D', 0)
  const depEnd = geo.gnOf('D', 1)
  const gate = geo.gnOf('E', GATE_U)
  const trainStart = geo.gnOf('F', 0)
  const trainEnd = geo.gnOf('F', 1)
  const evalStart = geo.gnOf('B', 0)
  const evalEnd = geo.gnOf('B', 1)

  const depEndT = wrap(depEnd - depStart, 1)
  const gateT = wrap(gate - depStart, 1)
  const trainStartT = wrap(trainStart - depStart, 1)
  const trainEndT = wrap(trainEnd - depStart, 1)
  const evalStartT = wrap(evalStart - depStart, 1)
  const evalEndT = wrap(evalEnd - depStart, 1)

  const lead: readonly [number, number, number] = [74, 58, 42]
  const land: readonly [number, number, number] = [
    wrap((geo.cum.F - lead[0]) / geo.total, 1),
    wrap((geo.cum.F - lead[1]) / geo.total, 1),
    wrap((geo.cum.F - lead[2]) / geo.total, 1),
  ]
  const landT: readonly [number, number, number] = [
    wrap(land[0] - depStart, 1),
    wrap(land[1] - depStart, 1),
    wrap(land[2] - depStart, 1),
  ]
  const rowOpen = land[0] - 0.01
  const rowOpenT = wrap(rowOpen - depStart, 1)
  const landOff: readonly [number, number, number] = [land[0] - rowOpen, land[1] - rowOpen, land[2] - rowOpen]

  return {
    depStart,
    depEnd,
    gate,
    trainStart,
    trainEnd,
    evalStart,
    evalEnd,
    depEndT,
    gateT,
    trainStartT,
    trainEndT,
    evalStartT,
    evalEndT,
    gateOpenA: gateT - 0.06,
    gateOpenB: gateT - 0.014,
    gateShutA: gateT + 0.01,
    gateShutB: gateT + 0.042,
    flipA: gateT - 0.01,
    flipB: gateT + 0.02,
    lead,
    tick: gateT + 0.006,
    land,
    landT,
    rowOpen,
    rowOpenT,
    landOff,
    arrFadeA: wrap(evalStart - rowOpen, 1),
    arrFadeB: wrap(evalEnd - rowOpen, 1),
    flip2A: landT[2] + 0.014,
    flip2B: landT[2] + 0.014 + 0.024,
    liveAT: depEndT - 0.045,
    liveBT: depEndT - 0.029,
    liveCT: depEndT - 0.013,
  }
}
