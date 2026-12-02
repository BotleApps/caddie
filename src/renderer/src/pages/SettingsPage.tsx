import { useEffect, useMemo, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { ArrowLeft, Check, CheckCircle2, ChevronRight, Edit2, ExternalLink, KeyRound, Loader2, PlugZap, XCircle } from 'lucide-react'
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
  const [settings, setSettings] = useState<Settings | null>(null)
  const [section, setSection] = useState<Section>('menu')

  // AI Connection state
  const [providerId, setProviderId] = useState<string>('ollama')
  const [provider, setProvider] = useState<LlmProvider>('openai')
  const [baseUrl, setBaseUrl] = useState('')
  const [apiKey, setApiKey] = useState('')
  const [models, setModels] = useState<ModelInfo[]>([])
  const [filter, setFilter] = useState('')
  const [maxTokens, setMaxTokens] = useState('8192')
  const [conn, setConn] = useState<{ state: 'idle' | 'loading' | 'ok' | 'error'; message?: string }>({ state: 'idle' })
  const [isEditing, setIsEditing] = useState(false)

  // Interface state
  const [uiMode, setUiMode] = useState<UiMode>('auto')

  // Defaults state
  const [currency, setCurrency] = useState('INR')
  const [homeArea, setHomeArea] = useState('')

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
      setUiMode(s.uiMode)
      setCurrency(s.defaultCurrency)
      setHomeArea(s.homeArea)
      setIsEditing(!s.aiConfigured)
    })
  }, [])

  const notify = (msg: string): void => {
    toast.success(msg)
  }

  const resetModels = (): void => {
    setModels([])
    setConn({ state: 'idle' })
  }

  function selectProvider(p: ProviderPreset): void {
    setProviderId(p.id)
    setProvider(p.protocol)
    if (p.id !== 'custom') setBaseUrl(p.baseUrl)
    resetModels()
  }

  async function connect(): Promise<void> {
    setConn({ state: 'loading' })
    try {
      const endpointChanged =
        !settings || settings.llmProvider !== provider || settings.llmBaseUrl !== baseUrl.trim().replace(/\/+$/, '')
      const saved = await useSettings.getState().update({
        llmProvider: provider,
        llmBaseUrl: baseUrl,
        ...(endpointChanged ? { llmModel: '' } : {}),
        ...(apiKey ? { llmApiKey: apiKey } : {})
      })
      setSettings(saved)
      setApiKey('')
      const list = await window.api.settings.listModels()
      setModels(list)
      setConn({ state: 'ok', message: `Connected · ${list.length} model${list.length === 1 ? '' : 's'} available` })
      if (list.length && !list.some((m) => m.id === saved.llmModel))
        setSettings(await useSettings.getState().update({ llmModel: list[0].id }))
    } catch (err) {
      setConn({ state: 'error', message: cleanError(err) })
    }
  }

  async function chooseModel(id: string): Promise<void> {
    const n = Math.round(Number(maxTokens))
    if (!Number.isFinite(n) || n <= 0) {
      notify('Invalid token count')
      return
    }
    setSettings(await useSettings.getState().update({ llmModel: id, llmMaxTokens: n }))
    notify('Model and tokens saved')
  }

  async function updateTokens(value: string): Promise<void> {
    setMaxTokens(value)
    const n = Math.round(Number(value))
    if (Number.isFinite(n) && n > 0) {
      await useSettings.getState().update({ llmMaxTokens: n })
    }
  }

  async function saveSettings(): Promise<void> {
    try {
      await useSettings.getState().update({ uiMode, defaultCurrency: currency, homeArea })
      setIsEditing(false)
      setSection('menu')
      notify('Settings saved')
    } catch (err) {
      notify(cleanError(err))
    }
  }

  async function clearKey(): Promise<void> {
    await useSettings.getState().update({ llmApiKey: '' })
    setApiKey('')
    resetModels()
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
                <Button variant="ghost" size="sm" onClick={() => navigate(-1)}>
                  <ArrowLeft /> Back
                </Button>
              </div>

              <h1 className="font-display text-3xl font-semibold">Settings</h1>
              <p className="mt-1 text-ink-500">All trip data stays on this Mac. Only assistant requests go to the endpoint you choose.</p>

              <div className="mt-8 space-y-2">
                {/* AI Connection */}
                <button
                  onClick={() => setSection('ai')}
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
                  onClick={() => setSection('interface')}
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
                  onClick={() => setSection('defaults')}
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
              </div>
            </>
          ) : section === 'ai' ? (
            <>
              <div className="mb-6 flex items-center justify-between">
                <Button variant="ghost" size="sm" onClick={() => setSection('menu')}>
                  <ArrowLeft /> Back
                </Button>
                {aiConfigured && !isEditing && (
                  <Button variant="ghost" size="sm" onClick={() => setIsEditing(true)}>
                    <Edit2 className="size-4" /> Edit
                  </Button>
                )}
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
                </Card>
              ) : (
                <>
                  <h2 className="text-lg font-semibold mb-4">AI Connection</h2>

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
                            {p.label}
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
                        }}
                        placeholder={provider === 'anthropic' ? 'https://api.anthropic.com' : 'https://api.openai.com/v1'}
                      />
                    </Field>

                    <Field
                      label="API key"
                      hint={
                        settings?.apiKeySet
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
                            onChange={(e) => setApiKey(e.target.value)}
                            placeholder={settings?.apiKeySet ? '••••••••••••  (saved)' : 'Paste key'}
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
                        <a
                          href={active.keyHelp.url}
                          target="_blank"
                          rel="noreferrer"
                          className="mt-1 inline-flex items-center gap-1 text-xs text-ocean-700 hover:underline"
                        >
                          {active.keyHelp.text} <ExternalLink className="size-3" />
                        </a>
                      )}
                      {active.docsUrl && (
                        <a
                          href={active.docsUrl}
                          target="_blank"
                          rel="noreferrer"
                          className="mt-1 ml-3 inline-flex items-center gap-1 text-xs text-ink-500 hover:text-ink-700 hover:underline"
                        >
                          Docs <ExternalLink className="size-3" />
                        </a>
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
                          const active = settings?.llmModel === m.id
                          const hasCost = m.costInput !== undefined && m.costOutput !== undefined
                          return (
                            <button
                              key={m.id}
                              type="button"
                              onClick={() => void chooseModel(m.id)}
                              className={cn(
                                'w-full flex items-start gap-3 rounded-lg border px-3 py-2.5 text-left transition',
                                active
                                  ? 'border-ocean-500 bg-ocean-50 ring-2 ring-ocean-500/20'
                                  : 'border-sand-200 bg-white/70 hover:border-sand-400'
                              )}
                            >
                              <span
                                className={cn(
                                  'flex size-4 shrink-0 items-center justify-center rounded-full border mt-0.5',
                                  active ? 'border-ocean-600 bg-ocean-600' : 'border-sand-400'
                                )}
                              >
                                {active && <Check className="size-2.5 text-white" />}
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
                              </div>
                            </button>
                          )
                        })}
                      </div>

                      {settings?.llmModel && (
                        <div className="mt-6 p-3 bg-ocean-50 rounded-lg border border-ocean-200">
                          <div className="text-xs font-medium text-ocean-900 mb-3">Model selected: {settings.llmModel}</div>
                          <Field label="Max reply tokens" className="mb-0">
                            <Input
                              type="number"
                              min={256}
                              max={64000}
                              step={256}
                              value={maxTokens}
                              onChange={(e) => void updateTokens(e.target.value)}
                              className="w-40"
                            />
                          </Field>
                          <p className="mt-2 text-xs text-ocean-700">Updated instantly as you type</p>
                        </div>
                      )}
                    </>
                  )}
                </>
              )}
            </>
          ) : section === 'interface' ? (
            <>
              <Button variant="ghost" size="sm" onClick={() => setSection('menu')} className="mb-6">
                <ArrowLeft /> Back
              </Button>

              <h2 className="text-lg font-semibold mb-4">Interface</h2>

              <Card className="p-6 space-y-4">
                <Field label="UI Mode" hint="Auto enables AI mode when a model is configured">
                  <Segmented<UiMode>
                    value={uiMode}
                    onChange={setUiMode}
                    options={[
                      { value: 'auto', label: 'Automatic' },
                      { value: 'ai', label: 'AI-first' },
                      { value: 'classic', label: 'Classic' }
                    ]}
                  />
                </Field>
              </Card>

              <div className="mt-6 flex gap-2">
                <Button variant="primary" onClick={saveSettings}>
                  Save settings
                </Button>
                <Button variant="outline" onClick={() => setSection('menu')}>
                  Cancel
                </Button>
              </div>
            </>
          ) : section === 'defaults' ? (
            <>
              <Button variant="ghost" size="sm" onClick={() => setSection('menu')} className="mb-6">
                <ArrowLeft /> Back
              </Button>

              <h2 className="text-lg font-semibold mb-4">Defaults</h2>

              <Card className="p-6 space-y-4">
                <Field label="Currency for new trips">
                  <Select value={currency} onChange={(e) => setCurrency(e.target.value)}>
                    {CURRENCIES.map((c) => (
                      <option key={c}>{c}</option>
                    ))}
                  </Select>
                </Field>

                <Field label="Home address or area">
                  <Input
                    value={homeArea}
                    onChange={(e) => setHomeArea(e.target.value)}
                    placeholder="e.g. Indiranagar, Bengaluru"
                  />
                </Field>
              </Card>

              <div className="mt-6 flex gap-2">
                <Button variant="primary" onClick={saveSettings}>
                  Save settings
                </Button>
                <Button variant="outline" onClick={() => setSection('menu')}>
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
