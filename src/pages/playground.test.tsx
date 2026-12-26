import { act } from 'react'
import { createRoot } from 'react-dom/client'
import type { ReactElement } from 'react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { MemoryRouter } from 'react-router-dom'
import { QueryClientProvider } from '@tanstack/react-query'
import { flush, flushTask, makeQueryClient, resetOrg, seedOrg, ORG } from '@/test/testkit'
import { setStoredApiKey } from '@/lib/utils'
import { useOrg } from '@/stores/org'
import { Playground } from './Playground'

const state = vi.hoisted(() => ({
  lang: 'zh' as string,
  runs: [] as Array<{ deployment: string; prompt: string }>,
  streamingMode: false,
}))

vi.mock('react-i18next', async () => {
  const actual = await vi.importActual<Record<string, unknown>>('react-i18next')
  return {
    ...actual,
    useTranslation: () => ({
      t: (k: string) => {
        if (k === 'playground.defaultPrompt') return state.lang === 'zh' ? '你好，你是谁？' : 'Hello, who are you?'
        if (k === 'playground.compareTargetRequired') return '请选择对比部署 B 后再发送'
        return k
      },
      i18n: { language: state.lang },
    }),
  }
})

vi.mock('@/pages/playground/useInferenceRunner', async () => {
  const React = await import('react')
  type Params = { deployment: string; prompt: string; onComplete?: (reply: string) => void }
  return {
    useInferenceRunner: () => {
      const [output, setOutput] = React.useState('')
      const [streaming, setStreaming] = React.useState(false)
      const run = React.useCallback((params: Params) => {
        state.runs.push({ deployment: params.deployment, prompt: params.prompt })
        if (state.streamingMode) {
          setStreaming(true)
          setOutput('partial reply')
          return
        }
        setOutput('assistant reply')
        params.onComplete?.('assistant reply')
      }, [])
      return {
        output,
        rawEvents: [],
        err: null,
        errCode: null,
        errStatus: null,
        errKind: null,
        coldStart: null,
        coldStartRemaining: null,
        retryAfter: null,
        retryCountdown: null,
        loading: false,
        isStreaming: streaming,
        ttfbMs: null,
        totalMs: null,
        showUndo: false,
        run,
        abort: () => setStreaming(false),
        clear: () => {
          setOutput('')
          setStreaming(false)
        },
        undo: () => {},
      }
    },
  }
})

vi.mock('@/lib/resources/deployments', async (importOriginal) => {
  const actual = await importOriginal<typeof import('@/lib/resources/deployments')>()
  return {
    ...actual,
    fetchDeployments: vi.fn(async () => ({
      deployments: [
        { id: 'dep-cold', name: 'dep-cold', state: 'provisioning' },
        { id: 'dep-a', name: 'dep-a', state: 'ready' },
        { id: 'dep-b', name: 'dep-b', state: 'ready' },
      ],
    })),
  }
})

vi.mock('@/lib/resources/apiKeys', async (importOriginal) => {
  const actual = await importOriginal<typeof import('@/lib/resources/apiKeys')>()
  return {
    ...actual,
    fetchApiKeys: vi.fn(async () => ({ keys: [] })),
  }
})

function makeTree(): ReactElement {
  return (
    <QueryClientProvider client={makeQueryClient()}>
      <MemoryRouter initialEntries={['/playground']}>
        <Playground />
      </MemoryRouter>
    </QueryClientProvider>
  )
}

async function mount() {
  const container = document.createElement('div')
  document.body.appendChild(container)
  const root = createRoot(container)
  await act(async () => {
    root.render(makeTree())
  })
  await flush()
  await flushTask()
  return { root, container }
}

function buttonByText(container: HTMLElement, text: string): HTMLButtonElement | undefined {
  return Array.from(container.querySelectorAll('button')).find((b) => b.textContent?.includes(text))
}

describe('Playground desktop UX', () => {
  beforeEach(() => {
    state.lang = 'zh'
    state.runs = []
    state.streamingMode = false
    seedOrg()
    setStoredApiKey(ORG.id, 'sk_test_1234567890abcd')
  })

  afterEach(() => {
    resetOrg()
    sessionStorage.clear()
    document.body.innerHTML = ''
  })

  it('stacks deployment and API key vertically and shows the organization name', async () => {
    const { root, container } = await mount()

    const deploymentSelect = container.querySelector<HTMLSelectElement>('#deployment')
    expect(deploymentSelect?.closest('.grid')?.className).not.toContain('md:grid-cols-2')
    expect(container.textContent).toContain('Org One')

    await act(async () => {
      root.unmount()
    })
  })

  it('auto-selects the first ready deployment when none is in the URL', async () => {
    const { root, container } = await mount()

    const deploymentSelect = container.querySelector<HTMLSelectElement>('#deployment')
    expect(deploymentSelect?.value).toBe('dep-a')

    await act(async () => {
      root.unmount()
    })
  })

  it('uses a localized default prompt and follows language switches until edited', async () => {
    const { root, container } = await mount()

    const prompt = container.querySelector<HTMLTextAreaElement>('#pg-prompt')
    expect(prompt?.value).toBe('你好，你是谁？')

    state.lang = 'en'
    await act(async () => {
      root.render(makeTree())
    })
    await flush()
    expect(container.querySelector<HTMLTextAreaElement>('#pg-prompt')?.value).toBe('Hello, who are you?')

    await act(async () => {
      root.unmount()
    })
  })

  it('clears the prompt after a chat send and does not repeat the reply in the terminal', async () => {
    const { root, container } = await mount()

    const runButton = buttonByText(container, 'playground.runStream')
    expect(runButton?.disabled).toBe(false)
    await act(async () => {
      runButton?.click()
    })
    await flush()
    await flushTask()

    expect(state.runs).toEqual([{ deployment: 'dep-a', prompt: '你好，你是谁？' }])
    expect(container.querySelector<HTMLTextAreaElement>('#pg-prompt')?.value).toBe('')
    expect(container.textContent).toContain('assistant reply')
    const outputPre = container.querySelector('pre[aria-label="playground.aria.modelOutput"]')
    expect(outputPre).toBeNull()

    await act(async () => {
      root.unmount()
    })
  })

  it('keeps the terminal visible while a chat reply is still streaming', async () => {
    state.streamingMode = true
    const { root, container } = await mount()

    const runButton = buttonByText(container, 'playground.runStream')
    await act(async () => {
      runButton?.click()
    })
    await flush()
    await flushTask()

    const outputPre = container.querySelector('pre[aria-label="playground.aria.modelOutput"]')
    expect(outputPre).not.toBeNull()
    expect(outputPre?.textContent).toContain('partial reply')

    await act(async () => {
      root.unmount()
    })
  })

  it('does not grab back a deployment the user switched or cleared manually', async () => {
    const { root, container } = await mount()

    const deploymentSelect = container.querySelector<HTMLSelectElement>('#deployment')
    expect(deploymentSelect?.value).toBe('dep-a')

    await act(async () => {
      deploymentSelect!.value = 'dep-b'
      deploymentSelect!.dispatchEvent(new Event('change', { bubbles: true }))
    })
    await flush()
    expect(container.querySelector<HTMLSelectElement>('#deployment')?.value).toBe('dep-b')

    const cleared = container.querySelector<HTMLSelectElement>('#deployment')!
    await act(async () => {
      cleared.value = ''
      cleared.dispatchEvent(new Event('change', { bubbles: true }))
    })
    await flush()
    expect(container.querySelector<HTMLSelectElement>('#deployment')?.value).toBe('')

    await act(async () => {
      root.unmount()
    })
  })

  it('omits the organization subtitle while the org list is still loading', async () => {
    act(() => {
      useOrg.setState({ orgs: [], activeOrgId: ORG.id, loading: true, error: null })
    })
    const { root, container } = await mount()

    expect(container.textContent).not.toContain('Org One')
    expect(container.textContent).not.toContain('org-1')

    await act(async () => {
      root.unmount()
    })
  })

  it('disables sending in compare mode until deployment B is selected', async () => {
    const { root, container } = await mount()

    const compareToggle = Array.from(container.querySelectorAll('button')).find((b) => b.getAttribute('aria-pressed') === 'false' && b.textContent?.includes('consoleUx.playground.compareToggle'))
    await act(async () => {
      compareToggle?.click()
    })
    await flush()

    const runButton = buttonByText(container, 'playground.runStream')
    expect(runButton?.disabled).toBe(true)
    expect(container.textContent).toContain('请选择对比部署 B 后再发送')

    await act(async () => {
      root.unmount()
    })
  })
})
