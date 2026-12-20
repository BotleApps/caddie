import { useEffect, useMemo, useState } from 'react'
import { useNavigate, useSearchParams } from 'react-router-dom'
import { ArrowLeft, AlertCircle, Check, CheckCircle2, ChevronRight, Edit2, ExternalLink, KeyRound, Loader2, Lock, PlugZap, Sparkles, XCircle } from 'lucide-react'
import { CURRENCIES } from '@shared/domain'
import type { LlmProvider, ModelInfo, Settings, UiMode } from '@shared/types'
import { TopBar } from '@/components/TopBar'
import { Button, Card, Field, Input, Segmented, Select } from '@/components/ui'
import { PROVIDERS, providerForSettings, type ProviderPreset } from '@/lib/providers'
import { useSettings } from '@/lib/settings'
import { toast } from '@/lib/toast'
import { cn } from '@/lib/utils'

const cleanError = (err: unknown): string =>
  (err instanceof Error ? err.message : String(err)).replace(/^Error invoking remote method '[^']+': (Error: )?/, '')

type Section = 'menu' | 'ai' | 'interface' | 'defaults'

export default function SettingsPage() {
  const navigate = useNavigate()
  const [searchParams, setSearchParams] = useSearchParams()
  const initialSection = (['ai', 'interface', 'defaults'] as const).find((s) => s === searchParams.get('section')) ?? 'menu'
  const [settings, setSettings] = useState<Settings | null>(null)
  const [section, setSection] = useState<Section>(initialSection)

  // AI Connection state
  const [providerId, setProviderId] = useState<string>('google')
  const [provider, setProvider] = useState<LlmProvider>('openai')
  const [baseUrl, setBaseUrl] = useState('')
  const [apiKey, setApiKey] = useState('')
  const [models, setModels] = useState<ModelInfo[]>([])
  const [filter, setFilter] = useState('')
  const [selectedModel, setSelectedModel] = useState<string>('')
  const [maxTokens, setMaxTokens] = useState('8192')
  const [conn, setConn] = useState<{ state: 'idle' | 'loading' | 'ok' | 'error'; message?: string }>({ state: 'idle' })
  const [isEditing, setIsEditing] = useState(false)
  const [hasUnsavedAIChanges, setHasUnsavedAIChanges] = useState(false)

  // Interface state
  const [uiMode, setUiMode] = useState<UiMode>('auto')
  const [hasUnsavedInterfaceChanges, setHasUnsavedInterfaceChanges] = useState(false)

  // Defaults state
  const [currency, setCurrency] = useState('INR')
  const [homeArea, setHomeArea] = useState('')
  const [hasUnsavedDefaultsChanges, setHasUnsavedDefaultsChanges] = useState(false)

  const active = useMemo<ProviderPreset>(() => PROVIDERS.find((p) => p.id === providerId) ?? PROVIDERS[0], [providerId])
  const isCustom = active.id === 'custom'

  const visible = useMemo(() => {
    const q = filter.trim().toLowerCase()
    return q ? models.filter((m) => m.id.toLowerCase().includes(q) || m.name.toLowerCase().includes(q)) : models
  }, [models, filter])

  useEffect(() => {
    void window.api.settings.get().then((s) => {
      setSettings(s)
      const matched = providerForSettings(s.llmProvider, s.llmBaseUrl)
      setProviderId(matched.id)
      setProvider(s.llmProvider)
      setBaseUrl(s.llmBaseUrl)
      setMaxTokens(String(s.llmMaxTokens))
      setSelectedModel(s.llmModel)
      setUiMode(s.uiMode)
      setCurrency(s.defaultCurrency)
      setHomeArea(s.homeArea)
      setIsEditing(!s.aiConfigured)
    })
  }, [])

  // Warn on unsaved changes when navigating away
  useEffect(() => {
    const hasUnsaved = hasUnsavedAIChanges || hasUnsavedInterfaceChanges || hasUnsavedDefaultsChanges
    if (!hasUnsaved) return

    const handleBeforeUnload = (e: BeforeUnloadEvent) => {
      e.preventDefault()
      e.returnValue = ''
    }

    // In-app links (the logo, the trip breadcrumb) change the hash, which beforeunload never sees.
    const handleLink = (e: MouseEvent) => {
      const link = (e.target as Element | null)?.closest?.('a[href^="#/"]')
      if (link && !window.confirm('You have unsaved settings. Leave without saving?')) {
        e.preventDefault()
        e.stopPropagation()
      }
    }

    window.addEventListener('beforeunload', handleBeforeUnload)
    document.addEventListener('click', handleLink, true)
    return () => {
      window.removeEventListener('beforeunload', handleBeforeUnload)
      document.removeEventListener('click', handleLink, true)
    }
  }, [hasUnsavedAIChanges, hasUnsavedInterfaceChanges, hasUnsavedDefaultsChanges])

  const notify = (msg: string): void => {
    toast.success(msg)
  }
  const fail = (msg: string): void => {
    toast.error(msg)
  }

  const resetModels = (): void => {
    setModels([])
    setSelectedModel('')
    setConn({ state: 'idle' })
  }

  function selectProvider(p: ProviderPreset): void {
    setProviderId(p.id)
    setProvider(p.protocol)
    if (p.id !== 'custom') setBaseUrl(p.baseUrl)
    resetModels()
    setHasUnsavedAIChanges(true)
  }

  async function connect(): Promise<void> {
    setConn({ state: 'loading' })
    try {
      // Try the endpoint without saving it; nothing changes on disk until Save.
      const list = await window.api.settings.listModels({ llmProvider: provider, llmBaseUrl: baseUrl, ...(apiKey ? { llmApiKey: apiKey } : {}) })
      setModels(list)
      setConn({ state: 'ok', message: `Connected · ${list.length} model${list.length === 1 ? '' : 's'} available` })
      const current = settings?.llmModel ?? ''
      setSelectedModel(list.length && !list.some((m) => m.id === current) ? list[0].id : current)
      setHasUnsavedAIChanges(true)
    } catch (err) {
      setConn({ state: 'error', message: cleanError(err) })
    }
  }

  function chooseModel(id: string): void {
    setSelectedModel(id)
    setHasUnsavedAIChanges(true)
  }

  function updateTokens(value: string): void {
    setMaxTokens(value)
    setHasUnsavedAIChanges(true)
  }

  async function saveAISettings(): Promise<void> {
    const n = Math.round(Number(maxTokens))
    if (!Number.isFinite(n) || n <= 0) {
      fail('Invalid token count')
      return
    }
    if (!selectedModel) {
      fail('Please select a model')
      return
    }
    try {
      const saved = await useSettings.getState().update({
        llmProvider: provider,
        llmBaseUrl: baseUrl,
        ...(apiKey ? { llmApiKey: apiKey } : {}),
        llmModel: selectedModel,
        llmMaxTokens: n
      })
      setSettings(saved)
      setApiKey('')
      setHasUnsavedAIChanges(false)
      notify('AI settings saved')
    } catch (err) {
      fail(cleanError(err))
    }
  }

  async function saveInterfaceSettings(): Promise<void> {
    try {
      await useSettings.getState().update({ uiMode })
      setHasUnsavedInterfaceChanges(false)
      setSection('menu')
      notify('Interface settings saved')
    } catch (err) {
      fail(cleanError(err))
    }
  }

  async function saveDefaultsSettings(): Promise<void> {
    try {
      await useSettings.getState().update({ defaultCurrency: currency, homeArea })
      setHasUnsavedDefaultsChanges(false)
      setSection('menu')
      notify('Default settings saved')
    } catch (err) {
      fail(cleanError(err))
    }
  }

  async function clearKey(): Promise<void> {
    if (!window.confirm('Remove the saved API key? The assistant stops working until you add one again.')) return
    setSettings(await useSettings.getState().update({ llmApiKey: '' }))
    setApiKey('')
    resetModels()
  }

  function handleSectionChange(newSection: Section): void {
    if (section === 'ai' && hasUnsavedAIChanges) {
      const confirmed = window.confirm('You have unsaved AI settings changes. Are you sure you want to leave without saving?')
      if (!confirmed) return
    }
    if (section === 'interface' && hasUnsavedInterfaceChanges) {
      const confirmed = window.confirm('You have unsaved interface changes. Are you sure you want to leave without saving?')
      if (!confirmed) return
    }
    if (section === 'defaults' && hasUnsavedDefaultsChanges) {
      const confirmed = window.confirm('You have unsaved default settings changes. Are you sure you want to leave without saving?')
      if (!confirmed) return
    }
    if (searchParams.has('section')) setSearchParams({}, { replace: true })
    setSection(newSection)
  }

  const aiConfigured = settings?.aiConfigured

  return (
    <div className="flex h-full flex-col">
      <TopBar />
      <main className="flex-1 overflow-y-auto">
        <div className="mx-auto max-w-2xl px-10 py-10">
          {section === 'menu' ? (
            <>
              <div className="mb-8">
                <Button
                  variant="ghost"
                  size="sm"
                  onClick={() =>
                    (!(hasUnsavedAIChanges || hasUnsavedInterfaceChanges || hasUnsavedDefaultsChanges) ||
                      window.confirm('You have unsaved settings. Leave without saving?')) &&
                    navigate(-1)
                  }
                >
                  <ArrowLeft /> Back
                </Button>
              </div>

              <h1 className="font-display text-3xl font-semibold">Settings</h1>
              <p className="mt-1 text-ink-500">All trip data stays on this Mac. Only assistant requests go to the endpoint you choose.</p>

              <div className="mt-8 space-y-2">
                {/* AI Connection */}
                <button
                  onClick={() => handleSectionChange('ai')}
                  className={cn(
                    'w-full flex items-center justify-between gap-4 rounded-xl border px-4 py-3 text-left transition hover:border-sand-400',
                    'border-sand-200 bg-white/70'
                  )}
                >
                  <div>
                    <div className="font-medium text-ink-900">AI Connection</div>
                    <div className="mt-0.5 text-sm text-ink-500">
                      {aiConfigured ? `${active.label} · ${settings?.llmModel}` : 'Not configured'}
                    </div>
                  </div>
                  <ChevronRight className="size-5 shrink-0 text-ink-400" />
                </button>

                {/* Interface */}
                <button
                  onClick={() => handleSectionChange('interface')}
                  className={cn(
                    'w-full flex items-center justify-between gap-4 rounded-xl border px-4 py-3 text-left transition hover:border-sand-400',
                    'border-sand-200 bg-white/70'
                  )}
                >
                  <div>
                    <div className="font-medium text-ink-900">Interface</div>
                    <div className="mt-0.5 text-sm text-ink-500">UI mode and appearance</div>
                  </div>
                  <ChevronRight className="size-5 shrink-0 text-ink-400" />
                </button>

                {/* Defaults */}
                <button
                  onClick={() => handleSectionChange('defaults')}
                  className={cn(
                    'w-full flex items-center justify-between gap-4 rounded-xl border px-4 py-3 text-left transition hover:border-sand-400',
                    'border-sand-200 bg-white/70'
                  )}
                >
                  <div>
                    <div className="font-medium text-ink-900">Defaults</div>
                    <div className="mt-0.5 text-sm text-ink-500">Currency and home location</div>
                  </div>
                  <ChevronRight className="size-5 shrink-0 text-ink-400" />
                </button>

                {/* Welcome guide & setup */}
                <button
                  onClick={() => navigate('/onboarding')}
                  className={cn(
                    'w-full flex items-center justify-between gap-4 rounded-xl border px-4 py-3 text-left transition hover:border-sand-400',
                    'border-sand-200 bg-white/70'
                  )}
                >
                  <div className="flex items-center gap-3">
                    <span className="flex size-9 shrink-0 items-center justify-center rounded-lg bg-coral-50 text-coral-600">
                      <Sparkles className="size-4" />
                    </span>
                    <div>
                      <div className="font-medium text-ink-900">Welcome guide & setup</div>
                      <div className="mt-0.5 text-sm text-ink-500">Replay the onboarding tour and guided AI setup</div>
                    </div>
                  </div>
                  <ChevronRight className="size-5 shrink-0 text-ink-400" />
                </button>
              </div>
            </>
          ) : section === 'ai' ? (
            <>
              <div className="mb-6 flex items-center justify-between">
                <Button
                  variant="ghost"
                  size="sm"
                  onClick={() => {
                    if (searchParams.has('section')) {
                      if (!hasUnsavedAIChanges || window.confirm('You have unsaved AI settings changes. Are you sure you want to leave without saving?')) {
                        navigate(-1)
                      }
                      return
                    }
                    handleSectionChange('menu')
                  }}
                >
                  <ArrowLeft /> Back
                </Button>
              </div>

              {aiConfigured && !isEditing ? (
                <Card className="p-6">
                  <div className="space-y-3">
                    <div>
                      <span className="text-xs font-medium uppercase tracking-wide text-ink-500">Provider</span>
                      <div className="mt-1 text-sm font-medium text-ink-900">{active.label}</div>
                    </div>
                    <div>
                      <span className="text-xs font-medium uppercase tracking-wide text-ink-500">Base URL</span>
                      <div className="mt-1 break-all font-mono text-xs text-ink-700">{baseUrl}</div>
                    </div>
                    <div>
                      <span className="text-xs font-medium uppercase tracking-wide text-ink-500">Model</span>
                      <div className="mt-1 font-mono text-sm text-ink-900">{settings?.llmModel}</div>
                    </div>
                    <div>
                      <span className="text-xs font-medium uppercase tracking-wide text-ink-500">Max reply tokens</span>
                      <div className="mt-1 text-sm text-ink-900">{maxTokens}</div>
                    </div>
                  </div>
                  <Button variant="ghost" size="sm" onClick={() => setIsEditing(true)} className="mt-4">
                    <Edit2 className="size-4" /> Edit
                  </Button>
                </Card>
              ) : (
                <>
                  <h2 className="text-lg font-semibold mb-4">AI Connection</h2>

                  {hasUnsavedAIChanges && (
                    <div className="mb-4 p-3 bg-amber-50 border border-amber-200 rounded-lg flex items-start gap-2">
                      <AlertCircle className="size-4 text-amber-600 mt-0.5 shrink-0" />
                      <div className="text-sm text-amber-800">
                        <strong>Unsaved changes.</strong> Click "Save AI Settings" to persist your selections.
                      </div>
                    </div>
                  )}

                  <div className="space-y-4">
                    <Field label="Provider">
                      <Select
                        value={providerId}
                        onChange={(e) => {
                          const p = PROVIDERS.find((pr) => pr.id === e.target.value)
                          if (p) selectProvider(p)
                        }}
                      >
                        {PROVIDERS.map((p) => (
                          <option key={p.id} value={p.id}>
                            {p.id === 'google'
                              ? `${p.label} — free tier`
                              : p.local
                                ? `${p.label} — free`
                                : p.label}
                          </option>
                        ))}
                      </Select>
                    </Field>

                    {isCustom && (
                      <Field label="Protocol" hint="Anthropic for /v1/messages, OpenAI for /chat/completions">
                        <Segmented<LlmProvider>
                          value={provider}
                          onChange={(p) => {
                            setProvider(p)
                            resetModels()
                            setHasUnsavedAIChanges(true)
                          }}
                          options={[
                            { value: 'anthropic', label: 'Anthropic API' },
                            { value: 'openai', label: 'OpenAI-compatible' }
                          ]}
                        />
                      </Field>
                    )}

                    <Field
                      label="Base URL"
                      hint={isCustom ? 'Enter the endpoint URL' : 'Default from ' + active.label}
                    >
                      <Input
                        value={baseUrl}
                        onChange={(e) => {
                          setBaseUrl(e.target.value)
                          resetModels()
                          setHasUnsavedAIChanges(true)
                        }}
                        placeholder={provider === 'anthropic' ? 'https://api.anthropic.com' : 'https://api.openai.com/v1'}
                      />
                    </Field>

                    <Field
                      label="API key"
                      hint={
                        settings && !settings.apiKeyPersistent
                          ? 'This system has no keychain, so the key is kept only until you quit Caddie and is never written to disk.'
                          : settings?.apiKeySet
                          ? 'Saved securely. Leave blank to keep it.'
                          : active.keyRequired
                            ? 'Required for this provider'
                            : 'Optional'
                      }
                    >
                      <div className="flex gap-2">
                        <div className="relative flex-1">
                          <KeyRound className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-ink-400" />
                          <Input
                            type="password"
                            className="pl-9"
                            value={apiKey}
                            onChange={(e) => {
                              setApiKey(e.target.value)
                              setHasUnsavedAIChanges(true)
                            }}
                            placeholder={settings?.apiKeySet ? `••••••••••••  (${settings.apiKeyPersistent ? 'saved' : 'kept until you quit'})` : 'Paste key'}
                            autoComplete="off"
                          />
                        </div>
                        {settings?.apiKeySet && (
                          <Button variant="danger" type="button" onClick={clearKey}>
                            Remove
                          </Button>
                        )}
                      </div>
                      
                      {active.keyHelp && !settings?.apiKeySet && (
                        <div className="mt-3 p-3 bg-blue-50 border border-blue-200 rounded-lg">
                          <p className="text-xs font-medium text-blue-900 mb-2">Get API key here:</p>
                          <a
                            href={active.keyHelp.url}
                            target="_blank"
                            rel="noreferrer"
                            className="text-xs text-blue-700 hover:text-blue-900 break-all font-mono hover:underline flex items-center gap-1"
                          >
                            {active.keyHelp.url}
                            <ExternalLink className="size-3 shrink-0" />
                          </a>
                        </div>
                      )}
                      
                      {active.docsUrl && (
                        <div className="mt-2">
                          <a
                            href={active.docsUrl}
                            target="_blank"
                            rel="noreferrer"
                            className="text-xs text-ink-600 hover:text-ink-900 hover:underline inline-flex items-center gap-1"
                          >
                            📚 Documentation <ExternalLink className="size-3" />
                          </a>
                        </div>
                      )}
                    </Field>

                    <div className="flex items-center gap-3">
                      <Button
                        variant="primary"
                        onClick={connect}
                        disabled={conn.state === 'loading' || !baseUrl.trim()}
                      >
                        {conn.state === 'loading' ? <Loader2 className="animate-spin" /> : <PlugZap />}
                        Connect & load models
                      </Button>
                      {conn.state === 'ok' && (
                        <span className="flex items-center gap-1.5 text-sm text-ocean-700">
                          <CheckCircle2 className="size-4" /> {conn.message}
                        </span>
                      )}
                    </div>
                    {conn.state === 'error' && (
                      <p className="flex items-start gap-2 rounded-lg bg-coral-50 px-3 py-2 text-sm text-coral-600 break-all">
                        <XCircle className="mt-0.5 size-4 shrink-0" /> {conn.message}
                      </p>
                    )}
                  </div>

                  {models.length > 0 && (
                    <>
                      <div className="mt-6 space-y-3">
                        <div className="flex items-center justify-between">
                          <h3 className="text-sm font-semibold">Select a model</h3>
                          <span className="text-xs text-ink-500">{visible.length} of {models.length}</span>
                        </div>
                        {models.length > 8 && (
                          <div className="relative">
                            <Input
                              className="pl-9"
                              value={filter}
                              onChange={(e) => setFilter(e.target.value)}
                              placeholder="Search models..."
                            />
                          </div>
                        )}
                      </div>

                      <div className="mt-4 space-y-2 max-h-96 overflow-y-auto">
                        {visible.map((m) => {
                          const isSelected = selectedModel === m.id
                          const hasCost = m.costInput !== undefined && m.costOutput !== undefined
                          const compatIcon =
                            m.compatibility === 'full' ? '✅' : m.compatibility === 'partial' ? '⚠️' : '❌'
                          const compatColor =
                            m.compatibility === 'full'
                              ? 'text-ocean-600'
                              : m.compatibility === 'partial'
                                ? 'text-amber-600'
                                : 'text-coral-600'
                          return (
                            <button
                              key={m.id}
                              type="button"
                              onClick={() => chooseModel(m.id)}
                              disabled={m.compatibility === 'broken'}
                              className={cn(
                                'w-full flex items-start gap-3 rounded-lg border px-3 py-2.5 text-left transition disabled:opacity-50 disabled:cursor-not-allowed',
                                isSelected
                                  ? 'border-ocean-500 bg-ocean-50 ring-2 ring-ocean-500/20'
                                  : 'border-sand-200 bg-white/70 hover:border-sand-400'
                              )}
                            >
                              <span
                                className={cn(
                                  'flex size-4 shrink-0 items-center justify-center rounded-full border mt-0.5',
                                  isSelected ? 'border-ocean-600 bg-ocean-600' : 'border-sand-400'
                                )}
                              >
                                {isSelected && <Check className="size-2.5 text-white" />}
                              </span>
                              <div className="flex-1 min-w-0">
                                <div className="font-medium text-sm text-ink-900 truncate">{m.name}</div>
                                {m.name !== m.id && (
                                  <div className="font-mono text-xs text-ink-400 truncate">{m.id}</div>
                                )}
                                {hasCost && (
                                  <div className="mt-1 text-xs text-ink-500">
                                    💵 ${(m.costInput! / 1_000_000).toFixed(6)}/1K in · ${(m.costOutput! / 1_000_000).toFixed(6)}/1K out
                                  </div>
                                )}
                                {m.compatibility && m.compatibility !== 'full' && (
                                  <div className={cn('mt-1 text-xs', compatColor)}>
                                    {compatIcon} {m.compatibilityReason}
                                  </div>
                                )}
                              </div>
                            </button>
                          )
                        })}
                      </div>

                      {selectedModel && (
                        <div className="mt-6 p-3 bg-ocean-50 rounded-lg border border-ocean-200">
                          <div className="text-xs font-medium text-ocean-700 mb-3">Model selected: {selectedModel}</div>
                          <Field label="Max reply tokens" className="mb-0">
                            <Input
                              type="number"
                              min={256}
                              max={64000}
                              step={256}
                              value={maxTokens}
                              onChange={(e) => updateTokens(e.target.value)}
                              className="w-40"
                            />
                          </Field>
                          <p className="mt-2 text-xs text-ocean-700">The longest reply the model may write. Lower it to cap cost; raise it if replies get cut off.</p>
                        </div>
                      )}

                      {apiKey.trim().length > 0 && settings?.apiKeyPersistent && (
                        <div className="mt-5 flex items-start gap-2.5 rounded-xl border border-sky-100 bg-sky-50/90 px-3.5 py-2.5 text-xs leading-relaxed text-ink-600">
                          <Lock className="mt-0.5 size-4 shrink-0 text-sky-600" />
                          <span>
                            Saving stores your API key encrypted inside <strong>Caddie Safe Storage</strong> in your OS Keychain. If macOS prompts for Keychain access, click <strong>Allow</strong> or <strong>Always Allow</strong>.
                          </span>
                        </div>
                      )}

                      <div className="mt-6 flex gap-2">
                        <Button
                          variant="primary"
                          onClick={saveAISettings}
                          disabled={!selectedModel || !hasUnsavedAIChanges}
                        >
                          Save AI Settings
                        </Button>
                        <Button
                          variant="outline"
                          onClick={() => {
                            if (hasUnsavedAIChanges) {
                              const confirmed = window.confirm(
                                'You have unsaved changes. Are you sure you want to discard them?'
                              )
                              if (!confirmed) return
                              setHasUnsavedAIChanges(false)
                            }
                            handleSectionChange('menu')
                          }}
                        >
                          Cancel
                        </Button>
                      </div>
                    </>
                  )}
                </>
              )}
            </>
          ) : section === 'interface' ? (
            <>
              <div className="mb-6 flex items-center justify-between">
                <Button variant="ghost" size="sm" onClick={() => handleSectionChange('menu')}>
                  <ArrowLeft /> Back
                </Button>
              </div>

              <h2 className="text-lg font-semibold mb-4">Interface</h2>

              {hasUnsavedInterfaceChanges && (
                <div className="mb-4 p-3 bg-amber-50 border border-amber-200 rounded-lg flex items-start gap-2">
                  <AlertCircle className="size-4 text-amber-600 mt-0.5 shrink-0" />
                  <div className="text-sm text-amber-800">
                    <strong>Unsaved changes.</strong> Click "Save" to persist your selections.
                  </div>
                </div>
              )}

              <Card className="p-6 space-y-4">
                <Field label="UI Mode" hint="Auto enables AI mode when a model is configured">
                  <Segmented<UiMode>
                    value={uiMode}
                    onChange={(v) => {
                      setUiMode(v)
                      setHasUnsavedInterfaceChanges(true)
                    }}
                    options={[
                      { value: 'auto', label: 'Automatic' },
                      { value: 'ai', label: 'AI-first' },
                      { value: 'classic', label: 'Classic' }
                    ]}
                  />
                </Field>
              </Card>

              <div className="mt-6 flex gap-2">
                <Button variant="primary" onClick={saveInterfaceSettings} disabled={!hasUnsavedInterfaceChanges}>
                  Save
                </Button>
                <Button
                  variant="outline"
                  onClick={() => {
                    if (hasUnsavedInterfaceChanges) {
                      const confirmed = window.confirm(
                        'You have unsaved changes. Are you sure you want to discard them?'
                      )
                      if (!confirmed) return
                      setHasUnsavedInterfaceChanges(false)
                    }
                    handleSectionChange('menu')
                  }}
                >
                  Cancel
                </Button>
              </div>
            </>
          ) : section === 'defaults' ? (
            <>
              <div className="mb-6 flex items-center justify-between">
                <Button variant="ghost" size="sm" onClick={() => handleSectionChange('menu')}>
                  <ArrowLeft /> Back
                </Button>
              </div>

              <h2 className="text-lg font-semibold mb-4">Defaults</h2>

              {hasUnsavedDefaultsChanges && (
                <div className="mb-4 p-3 bg-amber-50 border border-amber-200 rounded-lg flex items-start gap-2">
                  <AlertCircle className="size-4 text-amber-600 mt-0.5 shrink-0" />
                  <div className="text-sm text-amber-800">
                    <strong>Unsaved changes.</strong> Click "Save" to persist your selections.
                  </div>
                </div>
              )}

              <Card className="p-6 space-y-4">
                <Field label="Currency for new trips">
                  <Select
                    value={currency}
                    onChange={(e) => {
                      setCurrency(e.target.value)
                      setHasUnsavedDefaultsChanges(true)
                    }}
                  >
                    {CURRENCIES.map((c) => (
                      <option key={c}>{c}</option>
                    ))}
                  </Select>
                </Field>

                <Field label="Home address or area">
                  <Input
                    value={homeArea}
                    onChange={(e) => {
                      setHomeArea(e.target.value)
                      setHasUnsavedDefaultsChanges(true)
                    }}
                    placeholder="e.g. Indiranagar, Bengaluru"
                  />
                </Field>
              </Card>

              <div className="mt-6 flex gap-2">
                <Button variant="primary" onClick={saveDefaultsSettings} disabled={!hasUnsavedDefaultsChanges}>
                  Save
                </Button>
                <Button
                  variant="outline"
                  onClick={() => {
                    if (hasUnsavedDefaultsChanges) {
                      const confirmed = window.confirm(
                        'You have unsaved changes. Are you sure you want to discard them?'
                      )
                      if (!confirmed) return
                      setHasUnsavedDefaultsChanges(false)
                    }
                    handleSectionChange('menu')
                  }}
                >
                  Cancel
                </Button>
              </div>
            </>
          ) : null}
        </div>
      </main>
    </div>
  )
}
