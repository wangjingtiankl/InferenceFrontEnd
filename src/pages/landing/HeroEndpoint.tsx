// hero 右栏的等距线稿 —— 一台端点：模型卡插进去，端点醒来，结果从端口一串 token 流出。
//
// 这张图不是手抄的：`hero-endpoint.svg` 是从 iso-glow 候选表里那张图**生成**出来的
// （iso-glow/emit-hero.py），生成时把类名改写到 landing 的 iso-* 词汇，于是它跟着页面 token
// 走两套主题。手抄 ~100 个构件只会走形，复制挂载结果不会。
//
// 主体为什么从机柜间换成端点：机柜间只会说「我们有硬件」—— 每家都有的说法，而公开面还不许
// 出现带宽档、卡数、卡型、卡时单价。画「模型进 → token 出」，画的是首屏那句话本身，
// 也给 hero 唯一那句主张配上了第一屏的证据。
//
// 与 iso-glow 原版的两处有意偏离：
//  1) 原版每张图都可点可按键（"a figure you can only watch is decoration"），首屏右栏不做成
//     玩具 —— 克制优先，所以这里无交互、图内无文案。
//  2) 原版是 aria-hidden 的装饰；这张图讲的是产品动作，替代文案要能被读屏读到，所以外层是
//     role="img" + 一句本地化描述（landing.hero.figureLabel）—— 描述走 i18n，图里一个字都不写
//     （同一张 SVG 被 / 与 /en/ 共用，嵌中文会漏进英文版）。
//
// 样式不在本文件：全部在 src/styles/late.css 的 hero 线稿段，改那里，别改这张图。

import { useTranslation } from 'react-i18next'
import endpointSvg from './hero-endpoint.svg?raw'

export function HeroEndpoint() {
  const { t } = useTranslation()
  return (
    <div className="hidden items-center justify-center lg:flex">
      {/* role="img" 落在这个 div 上：图是构建期生成的静态标记，自带不了文案，
          描述由 i18n 给（zh/en 各一份）。role="img" 同时把内部结构整体呈现为一张图，
          读屏不会逐个念出图里的矩形。 */}
      <div
        className="iso-figure"
        role="img"
        aria-label={t('landing.hero.figureLabel')}
        dangerouslySetInnerHTML={{ __html: endpointSvg }}
      />
    </div>
  )
}
