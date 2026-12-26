import { useState, type KeyboardEvent } from 'react'
import { useTranslation } from 'react-i18next'
import { Check, Copy } from 'lucide-react'
import { copyText } from '@/lib/unwrap'
import { cn } from '@/lib/utils'

export const FOCUS_RING = 'focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-enterprise-indigo'

const CURL_SNIPPET = `curl https://togence.com/api/v1/chat/completions \\
  -H "Authorization: Bearer sk_..." \\
  -H "Content-Type: application/json" \\
  -d '{"model":"my-deployment","messages":[{"role":"user","content":"hi"}]}'`

const PYTHON_SNIPPET = `from openai import OpenAI

client = OpenAI(
    base_url="https://togence.com/api/v1",
    api_key="sk_...",
)

resp = client.chat.completions.create(
    model="my-deployment",  # deployment name
    messages=[{"role": "user", "content": "hi"}],
)
print(resp.choices[0].message.content)`

const NODE_SNIPPET = `const res = await fetch("https://togence.com/api/v1/chat/completions", {
  method: "POST",
  headers: {
    Authorization: "Bearer sk_...",
    "Content-Type": "application/json",
  },
  body: JSON.stringify({
    model: "my-deployment",
    messages: [{ role: "user", content: "hi" }],
    stream: true,
  }),
});

// SSE frames: {event, data, id?}; terminal frame is data: [DONE].
// Mid-stream failures arrive as data:{"error":...} on the 200 stream — branch on content.
const reader = res.body.getReader();
const decoder = new TextDecoder();
let buf = "";
while (true) {
  const { done, value } = await reader.read();
  if (done) break;
  buf += decoder.decode(value, { stream: true });
  const parts = buf.split("\\n\\n");
  buf = parts.pop() ?? "";
  for (const part of parts) {
    const line = part.replace(/^data: ?/gm, "").trim();
    if (!line || line === "[DONE]") continue;
    const payload = JSON.parse(line);
    if (payload.error) throw new Error(payload.error.message ?? "stream error");
    const delta = payload.choices?.[0]?.delta?.content;
    if (delta) process.stdout.write(delta);
  }
}`

export function CodeBlock({ title, code }: { title: string; code: string }) {
  const { t } = useTranslation()
  const [copied, setCopied] = useState(false)
  const onCopy = async () => {
    if (await copyText(code)) {
      setCopied(true)
      window.setTimeout(() => setCopied(false), 1400)
    }
  }
  return (
    <div className="overflow-hidden rounded-none border border-enterprise-border bg-enterprise-surface">
      <div className="flex items-center justify-between gap-2 border-b border-enterprise-border bg-enterprise-raised px-3 py-2">
        <span className="font-mono text-xs text-enterprise-muted">{title}</span>
        <button
          type="button"
          onClick={onCopy}
          className={cn(
            'inline-flex items-center gap-1.5 rounded-none border border-enterprise-border bg-enterprise-surface px-2.5 py-1 font-mono text-xs text-enterprise-text hover:border-enterprise-border-strong',
            FOCUS_RING,
          )}
        >
          {copied ? <Check className="h-3 w-3" aria-hidden="true" /> : <Copy className="h-3 w-3" aria-hidden="true" />}
          {copied ? t('common.copied') : t('common.copy')}
        </button>
      </div>
      <pre className="scroll-hint-x overflow-x-auto px-4 py-3 font-mono text-xs leading-6 text-enterprise-text"><code>{code}</code></pre>
    </div>
  )
}

type SnippetLang = 'curl' | 'python' | 'node'

const SNIPPET_TABS: ReadonlyArray<{ id: SnippetLang; labelKey: string; code: string }> = [
  { id: 'curl', labelKey: 'docs.examples.curl', code: CURL_SNIPPET },
  { id: 'python', labelKey: 'docs.examples.python', code: PYTHON_SNIPPET },
  { id: 'node', labelKey: 'docs.examples.node', code: NODE_SNIPPET },
]

export function CodeExamples() {
  const { t } = useTranslation()
  const [lang, setLang] = useState<SnippetLang>('curl')
  const active = SNIPPET_TABS.find((tab) => tab.id === lang) ?? SNIPPET_TABS[0]!

  const onTabKeyDown = (event: KeyboardEvent<HTMLDivElement>) => {
    if (event.key !== 'ArrowRight' && event.key !== 'ArrowLeft') return
    event.preventDefault()
    const index = SNIPPET_TABS.findIndex((tab) => tab.id === lang)
    const delta = event.key === 'ArrowRight' ? 1 : -1
    const next = SNIPPET_TABS[(index + delta + SNIPPET_TABS.length) % SNIPPET_TABS.length]!
    setLang(next.id)
    document.getElementById(`docs-example-tab-${next.id}`)?.focus()
  }

  return (
    <div>
      <div
        role="tablist"
        aria-label={String(t('docs.examples.title'))}
        onKeyDown={onTabKeyDown}
        className="inline-flex flex-wrap rounded-none border border-enterprise-border bg-enterprise-bg p-0.5"
      >
        {SNIPPET_TABS.map((tab) => {
          const selected = tab.id === lang
          return (
            <button
              key={tab.id}
              type="button"
              role="tab"
              id={`docs-example-tab-${tab.id}`}
              aria-selected={selected}
              aria-controls="docs-example-panel"
              tabIndex={selected ? 0 : -1}
              onClick={() => setLang(tab.id)}
              className={cn(
                'inline-flex h-9 items-center rounded-none border-b-2 border-b-transparent px-3.5 text-xs font-medium tracking-wide text-enterprise-muted transition-colors hover:bg-enterprise-raised/60 hover:text-enterprise-text',
                selected && 'border-b-enterprise-indigo bg-enterprise-raised font-semibold text-enterprise-text',
                FOCUS_RING,
              )}
            >
              {t(tab.labelKey)}
            </button>
          )
        })}
      </div>
      <div
        role="tabpanel"
        id="docs-example-panel"
        aria-labelledby={`docs-example-tab-${active.id}`}
        tabIndex={0}
        className={cn('mt-4 focus-visible:outline-none', FOCUS_RING)}
      >
        <CodeBlock title={String(t(active.labelKey))} code={active.code} />
      </div>
    </div>
  )
}
