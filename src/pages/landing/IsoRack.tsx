// hero 右栏的等距线稿 —— 机柜排 + ToR（iso-glow 候选 3，c-row）。
//
// 这张图不是手抄的：`iso-rack.svg` 是从 iso-glow 候选表里那张通过评审的图**生成**出来的
// （iso-glow/emit-hero.py），生成时把类名改写到 landing 的 iso-* 词汇，于是它跟着页面 token
// 走两套主题。手抄 ~200 个构件只会走形，复制挂载结果不会。
//
// 语言：一块底板上的发丝线稿，**一个强调色，只给活着的东西**。这里「活着」的是——风扇在转、
// 盘位/端口指示灯在滚、ToR 小屏上两三个色块在缓慢变化、链路灯常亮、动/灭灯在闪，
// 以及两根线：一根粗护套从左侧进（网线），一根细护套向右出（光模块）。衬线全在。
//
// 与 iso-glow 原版的唯一有意偏离：原版每张图都可点可按键（"a figure you can only watch
// is decoration"），首屏右栏不做成玩具 —— 克制优先，所以这里恒为「运转中」、无交互、
// 无文案、aria-hidden，且只在 lg+ 出现（移动端右栏叠在 CTA 与起价行下面，纯占垂直空间）。
//
// 样式不在本文件：全部在 src/styles/late.css 的 hero 线稿段，改那里，别改这张图。

import rackSvg from './iso-rack.svg?raw'

export function IsoRack() {
  return (
    <div className="hidden items-center justify-center lg:flex" aria-hidden="true">
      {/* 图纸是构建期生成的静态标记，class 全在 late.css 里；这里只负责把它放进 DOM */}
      <div className="iso-rack" dangerouslySetInnerHTML={{ __html: rackSvg }} />
    </div>
  )
}
