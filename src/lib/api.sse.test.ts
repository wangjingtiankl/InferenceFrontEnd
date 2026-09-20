// SSE frame parser tests — drive sseParseStream chunk-by-chunk plus one
// readSSE pass over a fake-reader Response (same pattern as
// useInferenceRunner.test.tsx's sseResponse). Asserts WHATWG frame semantics:
// all three line endings, first-colon field split, comment/retry skip,
// multi-line data join, blank-line dispatch, flush at stream end.
import { describe, it, expect } from 'vitest'
import { sseParseStream, readSSE } from '@/lib/api'
import type { SSEEvent } from '@/lib/api'

describe('sseParseStream', () => {
  it('anonymous data: frame yields a message event', () => {
    const parse = sseParseStream()
    expect(parse('data: hello\n\n')).toEqual([{ event: 'message', data: 'hello' }])
  })

  it('multi-line data: fields join with \\n', () => {
    const parse = sseParseStream()
    expect(parse('data: a\ndata: b\ndata: c\n\n')).toEqual([{ event: 'message', data: 'a\nb\nc' }])
  })

  it('event: field names the frame', () => {
    const parse = sseParseStream()
    expect(parse('event: content_block_delta\ndata: {"x":1}\n\n')).toEqual([
      { event: 'content_block_delta', data: '{"x":1}' },
    ])
  })

  it('captures id:, ignores : comments and retry:', () => {
    const parse = sseParseStream()
    expect(parse(': heartbeat\nid: 42\nretry: 1000\ndata: x\n\n')).toEqual([
      { event: 'message', data: 'x', id: '42' },
    ])
  })

  it('splits frames on CRLF, CR, and LF alike', () => {
    const parse = sseParseStream()
    expect(parse('data: a\r\n\r\ndata: b\r\rdata: c\n\n')).toEqual([
      { event: 'message', data: 'a' },
      { event: 'message', data: 'b' },
      { event: 'message', data: 'c' },
    ])
  })

  it('holds a partial line until the next chunk completes it', () => {
    const parse = sseParseStream()
    expect(parse('data: hel')).toEqual([])
    expect(parse('lo\n\n')).toEqual([{ event: 'message', data: 'hello' }])
  })

  it('holds a frame split mid-boundary across chunks', () => {
    const parse = sseParseStream()
    expect(parse('data: a\n')).toEqual([])
    expect(parse('\ndata: b\n\n')).toEqual([
      { event: 'message', data: 'a' },
      { event: 'message', data: 'b' },
    ])
  })

  it('holds a trailing CR until the next chunk disambiguates CRLF', () => {
    const parse = sseParseStream()
    // '\r' at chunk end could be a lone CR or half of CRLF — nothing emitted yet
    expect(parse('data: a\r')).toEqual([])
    // the '\n' completes CRLF → empty line dispatches the frame
    expect(parse('\n\ndata: b\n\n')).toEqual([
      { event: 'message', data: 'a' },
      { event: 'message', data: 'b' },
    ])
  })

  it('skips [DONE] and never emits dataless frames', () => {
    const parse = sseParseStream()
    expect(parse('event: ping\n\ndata: [DONE]\n\nid: 1\n\n')).toEqual([])
  })

  it('flush dispatches a trailing partial frame at stream end', () => {
    const parse = sseParseStream()
    expect(parse('data: tail')).toEqual([])
    expect(parse('', true)).toEqual([{ event: 'message', data: 'tail' }])
  })

  it('a field line with no colon parses as field name + empty value', () => {
    const parse = sseParseStream()
    // bare "data" → empty payload → frame is dataless, nothing emitted
    expect(parse('data\nevent: e\n\n')).toEqual([])
    // bare "event" → empty event name → falls back to 'message' at dispatch
    expect(parse('event\ndata: x\n\n')).toEqual([{ event: 'message', data: 'x' }])
  })

  it('strips at most one leading space from the value', () => {
    const parse = sseParseStream()
    expect(parse('data:  two-spaces\n\n')).toEqual([{ event: 'message', data: ' two-spaces' }])
  })
})

describe('readSSE', () => {
  it('yields named-event frames and skips the [DONE] sentinel', async () => {
    const enc = new TextEncoder()
    const chunks = [
      'event: message_start\ndata: {"type":"message_start"}\n\n',
      'event: content_block_delta\ndata: {"delta":{"text":"hi"}}\n\n',
      'data: [DONE]\n\n',
    ].map((c) => enc.encode(c))
    let i = 0
    const res = {
      body: {
        getReader: () => ({
          read: async () => (i < chunks.length ? { done: false, value: chunks[i++] } : { done: true, value: undefined }),
          releaseLock: () => {},
        }),
      },
    } as unknown as Response

    const frames: SSEEvent[] = []
    for await (const f of readSSE(res)) frames.push(f)
    expect(frames).toEqual([
      { event: 'message_start', data: '{"type":"message_start"}' },
      { event: 'content_block_delta', data: '{"delta":{"text":"hi"}}' },
    ])
  })
})
