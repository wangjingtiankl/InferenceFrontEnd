import type { ReactNode } from 'react'
import { Check } from 'lucide-react'

// 功能小瓦片切片 — 每格主张的「微缩证物」（零新增 i18n 文案；GPU 条/点线/状态色
// 全部复用页面既有词汇，04 用代码字面量而非文案，都坐在带底比卡面低一档的数据带上）：
//   01 模型识别 = 文件行 + ✓   04 代码接入 = 两行真实配置片段（base_url / api_key）
//   05 冷启动   = 503→唤醒→200 时间轴（hero 剧本的静态版）   06 选卡 = 卡型条 + 选中格
// 文件名是 ModelScope 仓库的真实构件名（语言无关字面量，同 04 的处置：不进 i18n）
const DETECTED_FILES = ['config.json', 'model.safetensors', 'tokenizer.json']

export function StripDetect() {
  return (
    <div className="flex w-full flex-col gap-1.5 font-mono text-[10px] leading-4">
      {DETECTED_FILES.map((f) => (
        <div key={f} className="flex min-w-0 items-center gap-2">
          <span className="truncate text-enterprise-muted">{f}</span>
          <span className="h-px min-w-2 flex-1 bg-enterprise-border" />
          <Check className="h-3 w-3 shrink-0 text-enterprise-success" aria-hidden="true" />
        </div>
      ))}
    </div>
  )
}

// 04 — 两行真实接入配置（等宽字 + enterprise 令牌色）：键名 muted、赋值符 subtle、
// 字符串值 indigo。片段是语言无关的代码字面量，不进 i18n；与其余切片同占地
// （剖面线带内两行，超宽截断），纯装饰、由宿主带 aria-hidden 兜住
export function StripCode() {
  return (
    <div className="flex w-full flex-col gap-1.5 font-mono text-[10px] leading-4">
      <div className="truncate">
        <span className="text-enterprise-muted">base_url</span>
        <span className="text-enterprise-subtle"> = </span>
        <span className="text-enterprise-indigo">"https://togence.com/api/v1"</span>
      </div>
      <div className="truncate">
        <span className="text-enterprise-muted">api_key</span>
        <span className="text-enterprise-subtle"> = </span>
        <span className="text-enterprise-indigo">"sk-..."</span>
      </div>
    </div>
  )
}

export function StripColdStart() {
  return (
    <div className="flex w-full items-center gap-1">
      <span className="h-1.5 min-w-0 flex-1 bg-enterprise-border" />
      <span className="h-1.5 w-4 shrink-0 bg-enterprise-danger/80" />
      <span className="h-1.5 w-8 shrink-0 bg-enterprise-indigo" />
      <span className="h-1.5 w-12 shrink-0 bg-enterprise-success/80" />
      <span className="h-1.5 w-1.5 shrink-0 rounded-full bg-enterprise-success" />
    </div>
  )
}

export function StripGpuPick() {
  return (
    <div className="flex w-full items-end gap-1.5">
      <span className="h-3 w-8 bg-enterprise-border-strong" />
      <span className="h-5 w-8 bg-enterprise-border-strong" />
      <span className="h-4 w-8 bg-enterprise-border" />
      <span className="h-6 w-8 bg-enterprise-indigo" />
      <span className="ml-1 h-1.5 min-w-0 flex-1 bg-enterprise-border" />
    </div>
  )
}

// 内容键（landing.features.NN 的后缀）→ 该格主张的微缩证物组件。键跟内容走而非
// 版面序号：显示序号由 sections 的 Feature.num 分配（大瓦片占 01/02）
export const TILE_STRIPS: Record<string, () => ReactNode> = {
  '01': StripDetect,
  '04': StripCode,
  '05': StripColdStart,
  '06': StripGpuPick,
}
