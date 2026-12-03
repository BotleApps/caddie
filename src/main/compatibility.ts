import type { LlmProvider, ModelInfo } from '../shared/types'

/**
 * Compatibility matrix: which models work well with Caddie's tool calling.
 * Updated as issues are discovered.
 */
const COMPATIBILITY_DATA: Record<
  string,
  Record<string, { status: 'full' | 'partial' | 'broken'; reason?: string; suggestion?: string }>
> = {
  'google': {
    'gemini-3.8-flash': {
      status: 'broken',
      reason: 'Requires thought_signature for tool calling (Google API requirement)',
      suggestion: 'Use gemini-2-flash-exp or gemini-2-pro instead'
    },
    'gemini-2-flash-exp': { status: 'full' },
    'gemini-2-pro': { status: 'full' }
  },
  'openrouter-free': {
    '*:free': {
      status: 'partial',
      reason: 'Free tier is rate-limited on shared pool',
      suggestion: 'Use paid tier with your API key or pick a different model'
    }
  }
}

/**
 * Get compatibility status for a model on a given provider.
 * Returns 'full' by default for unknown models (assume they work).
 */
export function getModelCompatibility(
  modelId: string,
  provider: LlmProvider
): { status: 'full' | 'partial' | 'broken'; reason?: string; suggestion?: string } {
  // Google models
  if (provider === 'openai' && modelId.includes('gemini-')) {
    const data = COMPATIBILITY_DATA['google']?.[modelId]
    if (data) return data
  }

  // OpenRouter free models
  if (modelId.includes(':free')) {
    const freeData = COMPATIBILITY_DATA['openrouter-free']?.['*:free']
    if (freeData) return freeData
  }

  // Default: assume full compatibility
  return { status: 'full' }
}

/**
 * Enhance a ModelInfo with compatibility data.
 */
export function enhanceModelWithCompatibility(model: ModelInfo, provider: LlmProvider): ModelInfo {
  const compat = getModelCompatibility(model.id, provider)
  return {
    ...model,
    compatibility: compat.status,
    compatibilityReason: compat.reason,
    compatibilitySuggestion: compat.suggestion
  }
}

/**
 * Enhance a list of models with compatibility data.
 */
export function enhanceModelsWithCompatibility(models: ModelInfo[], provider: LlmProvider): ModelInfo[] {
  return models.map((m) => enhanceModelWithCompatibility(m, provider))
}
