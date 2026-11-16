import { create } from 'zustand'
import type { Settings, SettingsInput } from '@shared/types'

interface SettingsState {
  settings: Settings | null
  load: () => Promise<void>
  update: (input: SettingsInput) => Promise<Settings>
}

export const useSettings = create<SettingsState>((set) => ({
  settings: null,
  async load() {
    set({ settings: await window.api.settings.get() })
  },
  async update(input) {
    const settings = await window.api.settings.set(input)
    set({ settings })
    return settings
  }
}))

export interface ModeInfo {
  ready: boolean
  /** An AI model is configured, so AI features can be offered anywhere. */
  ai: boolean
  /** Which interface to render: AI-first needs a configured model. */
  mode: 'ai' | 'classic'
}

export function useMode(): ModeInfo {
  const settings = useSettings((s) => s.settings)
  const ai = !!settings?.aiConfigured
  return { ready: !!settings, ai, mode: settings?.uiMode !== 'classic' && ai ? 'ai' : 'classic' }
}
