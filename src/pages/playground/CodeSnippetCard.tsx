import { useState } from 'react'
import { useTranslation } from 'react-i18next'
import { Check, Copy } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { TerminalCard } from '@/components/blueprint/TerminalCard'
import { formatJsonPretty } from '@/lib/format'
import { copyText } from '@/lib/unwrap'
import { ROUTE_PATH, clamp } from './shared'
import type { ModelRoute } from './shared'

export type CodeSnippetCardProps = {
  deployment: string
  modelRoute: ModelRoute
  systemPrompt: string
  prompt: string
  temperature: number
  maxTokens: number
  stream: boolean
}

export function CodeSnippetCard({
  deployment,
  modelRoute,
  systemPrompt,
  prompt,
  temperature,
  maxTokens,
  stream,
}: CodeSnippetCardProps) {
  const { t } = useTranslation()
  const [lang, setLang] = useState<'curl' | 'python'>('curl')
  const [copied, setCopied] = useState(false)

  const origin = typeof window !== 'undefined' ? window.location.origin : 'https://togence.com'
  const model = deployment.trim() || 'your-deployment-name'
  const temp = clamp(Number(temperature), 0, 2)
  const maxTok = clamp(Math.floor(Number(maxTokens) || 256), 1, 8192)
  const trimmedSys = systemPrompt.trim()
  const messages = [
    ...(trimmedSys ? [{ role: 'system', content: trimmedSys }] : []),
    { role: 'user', content: prompt || 'Hello' },
  ]

  const payload =
    modelRoute === 'chat'
      ? { model, messages, stream, temperature: temp, max_tokens: maxTok }
      : modelRoute === 'completions'
        ? { model, prompt: prompt || 'Hello', stream, temperature: temp, max_tokens: maxTok }
        : modelRoute === 'embeddings'
          ? { model, input: prompt || 'Hello' }
          : { model, ...(trimmedSys ? { system: trimmedSys } : {}), messages: [{ role: 'user', content: prompt || 'Hello' }], stream, max_tokens: maxTok }

  const curlSnippet = `curl -X POST "${origin}${ROUTE_PATH[modelRoute]}" \\\n  -H "Authorization: Bearer $TOGENCE_API_KEY" \\\n  -H "Content-Type: application/json" \\\n  -d '${formatJsonPretty(payload)}'`

  const pythonSnippet = `from openai import OpenAI

client = OpenAI(
    base_url="${origin}/v1",
    api_key="sk_your_api_key",
)

response = client.chat.completions.create(
    model=${formatJsonPretty(model)},
    messages=${formatJsonPretty(messages)},
    temperature=${temp},
    max_tokens=${maxTok},
    stream=${stream ? 'True' : 'False'},
)
${stream ? '\nfor chunk in response:\n    print(chunk.choices[0].delta.content or "", end="", flush=True)' : '\nprint(response.choices[0].message.content)'}`

  const code = lang === 'curl' ? curlSnippet : pythonSnippet

  const handleCopy = async () => {
    if (!(await copyText(code))) return
    setCopied(true)
    window.setTimeout(() => setCopied(false), 1800)
  }

  return (
    <TerminalCard
      title={t('consoleUx.playground.codeTitle')}
      subtitle={ROUTE_PATH[modelRoute]}
      headerAction={
        <div className="flex items-center gap-1.5">
          <button
            type="button"
            onClick={() => setLang('curl')}
            aria-pressed={lang === 'curl'}
            className={`rounded-full border px-2.5 py-0.5 font-mono text-xs transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-enterprise-indigo ${lang === 'curl' ? 'border-enterprise-indigo bg-enterprise-indigo text-white' : 'border-enterprise-border bg-enterprise-surface text-enterprise-muted hover:text-enterprise-text'}`}
          >
            curl
          </button>
          <button
            type="button"
            onClick={() => setLang('python')}
            aria-pressed={lang === 'python'}
            className={`rounded-full border px-2.5 py-0.5 font-mono text-xs transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-enterprise-indigo ${lang === 'python' ? 'border-enterprise-indigo bg-enterprise-indigo text-white' : 'border-enterprise-border bg-enterprise-surface text-enterprise-muted hover:text-enterprise-text'}`}
          >
            Python
          </button>
          <Button type="button" size="sm" variant="outline" onClick={() => void handleCopy()} className="h-7 gap-1 px-2.5 text-xs">
            {copied ? <Check className="h-3 w-3" aria-hidden="true" /> : <Copy className="h-3 w-3" aria-hidden="true" />}
            {copied ? t('common.copied') : t('common.copy')}
          </Button>
        </div>
      }
    >
      <pre className="max-h-[420px] overflow-auto whitespace-pre rounded-none border border-enterprise-border bg-enterprise-terminal p-4 font-mono text-xs leading-5 text-white">
        {code}
      </pre>
    </TerminalCard>
  )
}
