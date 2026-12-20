import { getApiKey, getSettings } from './db'
import { enhanceModelsWithCompatibility } from './compatibility'
import type { ModelInfo, SettingsInput } from '../shared/types'

export interface ToolCall {
  id: string
  type: 'function'
  function: { name: string; arguments: string }
}

export interface LlmImage {
  mediaType: string
  /** base64 without the data: prefix */
  data: string
}

/** Provider-neutral message shape (OpenAI-style); converted per provider on send. */
export type LlmMessage =
  | { role: 'system'; content: string }
  | { role: 'user'; content: string; images?: LlmImage[] }
  | { role: 'assistant'; content: string | null; tool_calls?: ToolCall[] }
  | { role: 'tool'; content: string; tool_call_id: string }

export interface ToolSpec {
  type: 'function'
  function: { name: string; description: string; parameters: Record<string, unknown> }
}

interface ChatResult {
  content: string
  toolCalls: ToolCall[]
}

type DeltaFn = (text: string) => void

function config() {
  return { ...getSettings(), key: getApiKey() }
}

/** Anthropic base may be given with or without a trailing /v1. */
const anthropicRoot = (base: string): string => base.replace(/\/+$/, '').replace(/\/v1$/, '')

function anthropicHeaders(key: string): Record<string, string> {
  return {
    'Content-Type': 'application/json',
    'anthropic-version': '2023-06-01',
    ...(key ? { 'x-api-key': key, Authorization: `Bearer ${key}` } : {})
  }
}

function openaiHeaders(key: string): Record<string, string> {
  return { 'Content-Type': 'application/json', ...(key ? { Authorization: `Bearer ${key}` } : {}) }
}

async function ensureOk(res: Response, what: string): Promise<void> {
  if (res.ok) return
  const body = (await res.text()).slice(0, 500)
  throw new Error(`${what} failed (${res.status})${body ? `: ${body}` : ''}`)
}

export async function listModels(draft?: Pick<SettingsInput, 'llmProvider' | 'llmBaseUrl' | 'llmApiKey'>): Promise<ModelInfo[]> {
  const saved = getSettings()
  const base = (draft?.llmBaseUrl ?? saved.llmBaseUrl).trim().replace(/\/+$/, '')
  // The saved key is only decrypted and sent to the endpoint it was saved for, never to a newly typed host or when testing a pasted key.
  const sameEndpoint = base === saved.llmBaseUrl && (draft?.llmProvider ?? saved.llmProvider) === saved.llmProvider
  const draftKey = draft?.llmApiKey?.trim()
  const c = {
    llmProvider: draft?.llmProvider ?? saved.llmProvider,
    llmBaseUrl: base,
    key: draftKey || (sameEndpoint && saved.apiKeySet ? getApiKey() : '')
  }
  const signal = AbortSignal.timeout(10_000)
  if (c.llmProvider === 'anthropic') {
    const res = await fetch(`${anthropicRoot(c.llmBaseUrl)}/v1/models?limit=1000`, { headers: anthropicHeaders(c.key), signal })
    await ensureOk(res, 'Listing models')
    const body = (await res.json()) as { data?: { id: string; display_name?: string }[] }
    const models = (body.data ?? []).map((m) => ({ id: m.id, name: m.display_name || m.id }))
    return enhanceModelsWithCompatibility(models, c.llmProvider)
  }
  const res = await fetch(`${c.llmBaseUrl}/models`, { headers: openaiHeaders(c.key), signal })
  await ensureOk(res, 'Listing models')
  const body = (await res.json()) as { 
    data?: Array<{ id: string; pricing?: { prompt?: number; completion?: number } }> 
  }
  const models = (body.data ?? [])
    .map((m) => ({
      id: m.id,
      name: m.id,
      ...(m.pricing ? { costInput: m.pricing.prompt, costOutput: m.pricing.completion } : {})
    }))
    .sort((a, b) => a.id.localeCompare(b.id))
  return enhanceModelsWithCompatibility(models, c.llmProvider)
}

/** Streams one completion, returning the final text and any tool calls requested. */
export async function streamChat(messages: LlmMessage[], tools: ToolSpec[], onDelta: DeltaFn, signal: AbortSignal): Promise<ChatResult> {
  const c = config()
  if (!c.llmModel) throw new Error('No model selected. Open Settings, load models and pick a default.')
  return c.llmProvider === 'anthropic'
    ? streamAnthropic(c.llmBaseUrl, c.key, c.llmModel, c.llmMaxTokens, messages, tools, onDelta, signal)
    : streamOpenAI(c.llmBaseUrl, c.key, c.llmModel, c.llmMaxTokens, messages, tools, onDelta, signal)
}

/** Yields parsed JSON payloads from an SSE `data:` stream. */
async function* sse(res: Response): AsyncGenerator<Record<string, unknown>> {
  const reader = res.body!.getReader()
  const decoder = new TextDecoder()
  let buffer = ''
  for (;;) {
    const { done, value } = await reader.read()
    buffer += done ? decoder.decode() : decoder.decode(value, { stream: true })
    const lines = buffer.split('\n')
    buffer = done ? '' : (lines.pop() ?? '')
    for (const raw of lines) {
      const line = raw.trim()
      if (!line.startsWith('data:')) continue
      const data = line.slice(5).trim()
      if (!data || data === '[DONE]') continue
      try {
        yield JSON.parse(data)
      } catch {
        // ignore keep-alives and non-JSON noise
      }
    }
    if (done) break
  }
}

// ---------- OpenAI-compatible (Ollama, LM Studio, proxies) ----------

function toOpenAI(messages: LlmMessage[]): unknown[] {
  return messages.map((m) =>
    m.role === 'user' && m.images?.length
      ? {
          role: 'user',
          content: [
            ...m.images.map((img) => ({ type: 'image_url', image_url: { url: `data:${img.mediaType};base64,${img.data}` } })),
            { type: 'text', text: m.content }
          ]
        }
      : m
  )
}

/** OpenAI's own API wants max_completion_tokens (newer models reject max_tokens); compatible servers take max_tokens. */
const tokenParam = (base: string): string => (/^https:\/\/api\.openai\.com\//.test(base) ? 'max_completion_tokens' : 'max_tokens')

async function streamOpenAI(
  base: string,
  key: string,
  model: string,
  maxTokens: number,
  messages: LlmMessage[],
  tools: ToolSpec[],
  onDelta: DeltaFn,
  signal: AbortSignal
): Promise<ChatResult> {
  const param = tokenParam(base)
  const send = (withLimit: boolean): Promise<Response> =>
    fetch(`${base}/chat/completions`, {
      method: 'POST',
      headers: openaiHeaders(key),
      signal,
      body: JSON.stringify({
        model,
        messages: toOpenAI(messages),
        stream: true,
        ...(withLimit ? { [param]: maxTokens } : {}),
        ...(tools.length ? { tools, tool_choice: 'auto' } : {})
      })
    })
  let res = await send(true)
  // Some servers reject the limit (unknown parameter, or above the model's maximum); the reply should not fail over it.
  if (res.status === 400) {
    const body = await res.clone().text()
    if (body.includes(param)) res = await send(false)
  }
  await ensureOk(res, 'Model request')

  let content = ''
  const calls: ToolCall[] = []
  for await (const chunk of sse(res)) {
    const delta = (
      chunk as {
        choices?: {
          delta?: {
            content?: string | null
            tool_calls?: { index?: number; id?: string; function?: { name?: string; arguments?: string } }[]
          }
        }[]
      }
    ).choices?.[0]?.delta
    if (!delta) continue
    if (delta.content) {
      content += delta.content
      onDelta(delta.content)
    }
    for (const tc of delta.tool_calls ?? []) {
      const i = tc.index ?? calls.length
      calls[i] ??= { id: tc.id ?? `call_${i}`, type: 'function', function: { name: '', arguments: '' } }
      if (tc.id) calls[i].id = tc.id
      if (tc.function?.name) calls[i].function.name += tc.function.name
      if (tc.function?.arguments) calls[i].function.arguments += tc.function.arguments
    }
  }
  return { content, toolCalls: calls.filter(Boolean) }
}

// ---------- Anthropic Messages API ----------

type AnthropicBlock =
  | { type: 'text'; text: string }
  | { type: 'image'; source: { type: 'base64'; media_type: string; data: string } }
  | { type: 'tool_use'; id: string; name: string; input: unknown }
  | { type: 'tool_result'; tool_use_id: string; content: string }

interface AnthropicMessage {
  role: 'user' | 'assistant'
  content: AnthropicBlock[]
}

function safeJson(s: string): unknown {
  try {
    return JSON.parse(s || '{}')
  } catch {
    return {}
  }
}

function toAnthropic(messages: LlmMessage[]): { system: string; messages: AnthropicMessage[] } {
  const system: string[] = []
  const out: AnthropicMessage[] = []
  const push = (role: AnthropicMessage['role'], blocks: AnthropicBlock[]): void => {
    if (!blocks.length) return
    const last = out[out.length - 1]
    // Anthropic requires alternating roles, so merge consecutive same-role turns.
    if (last?.role === role) last.content.push(...blocks)
    else out.push({ role, content: blocks })
  }

  for (const m of messages) {
    if (m.role === 'system') system.push(m.content)
    else if (m.role === 'user')
      push('user', [
        ...(m.images ?? []).map((img): AnthropicBlock => ({ type: 'image', source: { type: 'base64', media_type: img.mediaType, data: img.data } })),
        ...(m.content.trim() ? [{ type: 'text' as const, text: m.content }] : [])
      ])
    else if (m.role === 'tool') push('user', [{ type: 'tool_result', tool_use_id: m.tool_call_id, content: m.content }])
    else if (m.role === 'assistant') {
      const blocks: AnthropicBlock[] = []
      if (m.content?.trim()) blocks.push({ type: 'text', text: m.content })
      for (const tc of m.tool_calls ?? [])
        blocks.push({ type: 'tool_use', id: tc.id, name: tc.function.name, input: safeJson(tc.function.arguments) })
      push('assistant', blocks)
    }
  }
  while (out.length && out[0].role !== 'user') out.shift()
  return { system: system.join('\n\n'), messages: out }
}

async function streamAnthropic(
  base: string,
  key: string,
  model: string,
  maxTokens: number,
  messages: LlmMessage[],
  tools: ToolSpec[],
  onDelta: DeltaFn,
  signal: AbortSignal
): Promise<ChatResult> {
  const { system, messages: converted } = toAnthropic(messages)
  const res = await fetch(`${anthropicRoot(base)}/v1/messages`, {
    method: 'POST',
    headers: anthropicHeaders(key),
    signal,
    body: JSON.stringify({
      model,
      max_tokens: maxTokens,
      stream: true,
      system,
      messages: converted,
      ...(tools.length
        ? { tools: tools.map((t) => ({ name: t.function.name, description: t.function.description, input_schema: t.function.parameters })) }
        : {})
    })
  })
  await ensureOk(res, 'Model request')

  let content = ''
  const calls = new Map<number, ToolCall>()
  for await (const ev of sse(res)) {
    if (ev.type === 'content_block_start') {
      const block = ev.content_block as { type: string; id?: string; name?: string }
      if (block.type === 'tool_use')
        calls.set(ev.index as number, { id: block.id!, type: 'function', function: { name: block.name!, arguments: '' } })
    } else if (ev.type === 'content_block_delta') {
      const delta = ev.delta as { type: string; text?: string; partial_json?: string }
      if (delta.type === 'text_delta' && delta.text) {
        content += delta.text
        onDelta(delta.text)
      } else if (delta.type === 'input_json_delta') {
        const call = calls.get(ev.index as number)
        if (call) call.function.arguments += delta.partial_json ?? ''
      }
    } else if (ev.type === 'error') {
      throw new Error((ev.error as { message?: string } | undefined)?.message ?? 'Model stream error')
    }
  }
  return { content, toolCalls: [...calls.values()] }
}
