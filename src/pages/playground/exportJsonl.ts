import type { ChatMessage } from './useInferenceRunner'

function jsonStr(value: string): string {
  return `"${value
    .replace(/\\/g, '\\\\')
    .replace(/"/g, '\\"')
    .replace(/\n/g, '\\n')
    .replace(/\r/g, '\\r')
    .replace(/\t/g, '\\t')}"`
}

export function buildPlaygroundJsonl(params: {
  chatHistory: ChatMessage[]
  prompt: string
  output: string
  systemPrompt: string
}): string {
  const records: Array<{ input: string; output: string; system?: string }> = []
  const sys = params.systemPrompt.trim() || undefined
  if (params.chatHistory.length >= 2) {
    for (let i = 0; i + 1 < params.chatHistory.length; i += 2) {
      const u = params.chatHistory[i]
      const a = params.chatHistory[i + 1]
      if (u && a) {
        records.push({ input: u.content, output: a.content, ...(sys ? { system: sys } : {}) })
      }
    }
  } else if (params.prompt.trim() && params.output.trim()) {
    records.push({ input: params.prompt, output: params.output, ...(sys ? { system: sys } : {}) })
  }
  return records
    .map((r) => {
      const parts = [`"input":${jsonStr(r.input)}`, `"output":${jsonStr(r.output)}`]
      if (r.system) parts.push(`"system":${jsonStr(r.system)}`)
      return `{${parts.join(',')}}`
    })
    .join('\n')
}
