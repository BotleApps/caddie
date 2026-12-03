import type { LlmProvider } from '@shared/types'

/** A pre-configured AI provider shown in Settings. Each maps to one of the two wire
 * protocols the app speaks (`protocol`) plus a default endpoint. "Custom" lets the
 * user type any base URL and pick the protocol themselves. */
export interface ProviderPreset {
  id: string
  label: string
  /** Short line under the name in the picker. */
  tagline: string
  /** The wire protocol this provider uses. */
  protocol: LlmProvider
  /** Default base URL; empty for Custom. */
  baseUrl: string
  /** Whether an API key is required to connect. */
  keyRequired: boolean
  /** Where to get a key / learn more. Shown as a hint. */
  keyHelp?: { text: string; url: string }
  /** True for on-device servers that keep requests on this Mac. */
  local?: boolean
  /** Where to get help/documentation for this provider. */
  docsUrl?: string
}

export const PROVIDERS: ProviderPreset[] = [
  {
    id: 'google',
    label: 'Google Gemini',
    tagline: 'Free tier available · Gemini Flash & Pro',
    protocol: 'openai',
    baseUrl: 'https://generativelanguage.googleapis.com/v1beta/openai',
    keyRequired: true,
    keyHelp: { text: 'Get a free API key', url: 'https://aistudio.google.com/apikey' },
    docsUrl: 'https://ai.google.dev/api/rest'
  },
  {
    id: 'ollama',
    label: 'Ollama',
    tagline: 'Free · local models on this Mac',
    protocol: 'openai',
    baseUrl: 'http://localhost:11434/v1',
    keyRequired: false,
    local: true,
    docsUrl: 'https://ollama.ai'
  },
  {
    id: 'lmstudio',
    label: 'LM Studio',
    tagline: 'Free · local models on this Mac',
    protocol: 'openai',
    baseUrl: 'http://localhost:1234/v1',
    keyRequired: false,
    local: true,
    docsUrl: 'https://lmstudio.ai'
  },
  {
    id: 'anthropic',
    label: 'Anthropic',
    tagline: 'Claude models, direct',
    protocol: 'anthropic',
    baseUrl: 'https://api.anthropic.com',
    keyRequired: true,
    keyHelp: { text: 'Get your API key', url: 'https://console.anthropic.com/settings/keys' },
    docsUrl: 'https://docs.anthropic.com/en/api/getting-started'
  },
  {
    id: 'openai',
    label: 'OpenAI',
    tagline: 'GPT models, direct',
    protocol: 'openai',
    baseUrl: 'https://api.openai.com/v1',
    keyRequired: true,
    keyHelp: { text: 'Get your API key', url: 'https://platform.openai.com/account/api-keys' },
    docsUrl: 'https://platform.openai.com/docs/api-reference'
  },
  {
    id: 'openrouter',
    label: 'OpenRouter',
    tagline: 'One key, hundreds of models',
    protocol: 'openai',
    baseUrl: 'https://openrouter.ai/api/v1',
    keyRequired: true,
    keyHelp: { text: 'Get your API key', url: 'https://openrouter.ai/keys' },
    docsUrl: 'https://openrouter.ai/docs/api'
  },
  {
    id: 'proxy-anthropic',
    label: 'Local proxy · Anthropic',
    tagline: 'Anthropic-style proxy on :6655',
    protocol: 'anthropic',
    baseUrl: 'http://localhost:6655/anthropic',
    keyRequired: false,
    local: true
  },
  {
    id: 'proxy-openai',
    label: 'Local proxy · OpenAI',
    tagline: 'OpenAI-style proxy on :6655',
    protocol: 'openai',
    baseUrl: 'http://localhost:6655/openai/v1',
    keyRequired: false,
    local: true
  },
  {
    id: 'custom',
    label: 'Custom',
    tagline: 'Any Anthropic or OpenAI-compatible endpoint',
    protocol: 'openai',
    baseUrl: '',
    keyRequired: false
  }
]

export const CUSTOM_PROVIDER = PROVIDERS[PROVIDERS.length - 1]

const normalizeUrl = (u: string): string => u.trim().replace(/\/+$/, '')

/** Picks the provider that matches a saved protocol + base URL, falling back to Custom.
 * Prefers an exact URL match; otherwise the first provider using that protocol. */
export function providerForSettings(protocol: LlmProvider, baseUrl: string): ProviderPreset {
  const url = normalizeUrl(baseUrl)
  return (
    PROVIDERS.find((p) => p.id !== 'custom' && p.protocol === protocol && normalizeUrl(p.baseUrl) === url) ?? CUSTOM_PROVIDER
  )
}
