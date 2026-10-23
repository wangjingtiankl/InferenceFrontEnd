// 导演表 —— 回路里每一个事件的时间点都在这里，改节奏只改这张表。
//
// 两只钟，别混用：
//   gn   = 回路弧长位置（0 = 部署机出口 = 圈首接缝）
//   depT = 「距部署开始多久」，0 = 包进部署机的那一刻，一圈走 0→1
// 圈首接缝正好落在部署段末尾。把「部署卡三个数亮起 → 闸门翻牌 →
// 三张票飞回训练卡 → 落地」这一整段挂在 depT 上，它就是一条直线，不用跨圈算；
// 几何查询（弧长 g / 采样 sample）仍然用 gn。

import { type Geometry, wrap } from './geometry'

/** 闸门在回流段上的位置比例 —— 原来 0.52，闸门前的空跑有 2.45 秒 */
export const GATE_U = 0.32

export type Timeline = {
  /* gn 空间 */
  depStart: number
  depEnd: number
  gate: number
  trainStart: number
  trainEnd: number
  evalStart: number
  evalEnd: number
  /* depT 空间 */
  depEndT: number
  gateT: number
  trainStartT: number
  trainEndT: number
  evalStartT: number
  evalEndT: number
  /* 闸门：叶片开合 + 牌面第一次翻（正「整包带回」→ 背「只留 3 个数」） */
  gateOpenA: number
  gateOpenB: number
  gateShutA: number
  gateShutB: number
  flipA: number
  flipB: number
  /* 三张票的前导距离：越靠前的越早落位 */
  lead: readonly [number, number, number]
  tick: number
  /* 落点 = 训练口（F 段起点）往前 lead 个单位 */
  land: readonly [number, number, number]
  landT: readonly [number, number, number]
  /* 「上一轮线上」那一行：跟着三个数落地走 */
  rowOpen: number
  rowOpenT: number
  landOff: readonly [number, number, number]
  /* 淡出窗口在评测段：训练时观众正盯着训练卡看新的一轮，
     「上一轮线上」得留在那儿；等眼睛移到评测卡，它再悄悄退场。 */
  arrFadeA: number
  arrFadeB: number
  /* 牌面翻回来：三个数落地之后翻回「整包带回」，
     落在训练口进包之前，接缝处不会硬切。 */
  flip2A: number
  flip2B: number
  /* 部署机上「线上只留」的三个数逐个亮起（部署段末尾，快到接缝） */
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
