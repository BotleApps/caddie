import { useEffect, useMemo, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { ArrowLeft, Check, CheckCircle2, KeyRound, Loader2, PlugZap, Search, XCircle } from 'lucide-react'
import { CURRENCIES } from '@shared/domain'
import type { LlmProvider, ModelInfo, Settings, UiMode } from '@shared/types'
import { TopBar } from '@/components/TopBar'
import { Button, Card, Field, Input, Segmented, Select } from '@/components/ui'
import { useSettings } from '@/lib/settings'
import { toast } from '@/lib/toast'
import { cn } from '@/lib/utils'

const PRESETS: { label: string; provider: LlmProvider; url: string }[] = [
  { label: 'Local proxy · Anthropic', provider: 'anthropic', url: 'http://localhost:6655/anthropic' },
  { label: 'Local proxy · OpenAI', provider: 'openai', url: 'http://localhost:6655/openai/v1' },
  { label: 'Ollama', provider: 'openai', url: 'http://localhost:11434/v1' },
  { label: 'LM Studio', provider: 'openai', url: 'http://localhost:1234/v1' }
]

const cleanError = (err: unknown): string =>
  (err instanceof Error ? err.message : String(err)).replace(/^Error invoking remote method '[^']+': (Error: )?/, '')

export default function SettingsPage() {
  const navigate = useNavigate()
  const [settings, setSettings] = useState<Settings | null>(null)
  const [provider, setProvider] = useState<LlmProvider>('openai')
  const [baseUrl, setBaseUrl] = useState('')
  const [apiKey, setApiKey] = useState('')
  const [models, setModels] = useState<ModelInfo[]>([])
  const [filter, setFilter] = useState('')
  const [maxTokens, setMaxTokens] = useState('8192')
  const [conn, setConn] = useState<{ state: 'idle' | 'loading' | 'ok' | 'error'; message?: string }>({ state: 'idle' })

  useEffect(() => {
    void window.api.settings.get().then((s) => {
      setSettings(s)
      setProvider(s.llmProvider)
      setBaseUrl(s.llmBaseUrl)
      setMaxTokens(String(s.llmMaxTokens))
    })
  }, [])

  const notify = (msg: string): void => {
    toast.success(msg)
  }

  const resetModels = (): void => {
    setModels([])
    setConn({ state: 'idle' })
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

  async function saveMaxTokens(): Promise<void> {
    const n = Math.round(Number(maxTokens))
    if (!Number.isFinite(n) || n <= 0) {
      setMaxTokens(String(settings?.llmMaxTokens ?? 8192))
      return
    }
    const saved = await useSettings.getState().update({ llmMaxTokens: n })
    setSettings(saved)
    setMaxTokens(String(saved.llmMaxTokens))
    notify('Reply length saved')
  }

  async function chooseModel(id: string): Promise<void> {
    setSettings(await useSettings.getState().update({ llmModel: id }))
    notify('Default model saved')
  }

  async function clearKey(): Promise<void> {
    setSettings(await useSettings.getState().update({ llmApiKey: '' }))
    resetModels()
  }

  const visible = useMemo(() => {
    const q = filter.trim().toLowerCase()
    return q ? models.filter((m) => m.id.toLowerCase().includes(q) || m.name.toLowerCase().includes(q)) : models
  }, [models, filter])

  return (
    <div className="flex h-full flex-col">
      <TopBar />
      <main className="flex-1 overflow-y-auto">
        <div className="mx-auto max-w-3xl px-10 py-10">
          <Button variant="ghost" size="sm" onClick={() => navigate(-1)}>
            <ArrowLeft /> Back
          </Button>
          <div className="mt-3 flex items-end justify-between">
            <div>
              <h1 className="font-display text-3xl font-semibold">Settings</h1>
              <p className="mt-1 text-ink-500">All trip data stays on this Mac. Only assistant requests go to the endpoint you choose.</p>
            </div>
          </div>

          <Card className="mt-8 p-6">
            <div className="flex items-start justify-between gap-4">
              <div>
                <h2 className="text-lg font-semibold">AI connection</h2>
                <p className="text-sm text-ink-500">Anthropic-style APIs (including your local proxy) or any OpenAI-compatible server.</p>
              </div>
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
            </div>

            <div className="mt-4 flex flex-wrap gap-1.5">
              {PRESETS.map((p) => {
                const active = provider === p.provider && baseUrl === p.url
                return (
                  <button
                    key={p.label}
                    type="button"
                    onClick={() => {
                      setProvider(p.provider)
                      setBaseUrl(p.url)
                      resetModels()
                    }}
                    className={cn(
                      'rounded-full border px-3 py-1 text-[13px] transition',
                      active ? 'border-ocean-500 bg-ocean-50 text-ocean-700' : 'border-sand-300 bg-white/70 text-ink-700 hover:border-sand-400'
                    )}
                  >
                    {p.label}
                  </button>
                )
              })}
            </div>

            <div className="mt-5 space-y-4">
              <Field
                label="Base URL"
                hint={provider === 'anthropic' ? 'Root of the Anthropic API — /v1/messages is appended' : 'Usually ends in /v1'}
              >
                <Input
                  value={baseUrl}
                  onChange={(e) => {
                    setBaseUrl(e.target.value)
                    resetModels()
                  }}
                  placeholder={provider === 'anthropic' ? 'http://localhost:6655/anthropic' : 'http://localhost:11434/v1'}
                />
              </Field>

              <Field
                label="API key"
                hint={settings?.apiKeySet ? 'A key is stored, encrypted with your macOS keychain. Leave blank to keep it.' : 'Only needed if your endpoint requires one.'}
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
                      Remove key
                    </Button>
                  )}
                </div>
              </Field>

              <Field label="Max reply length (tokens)" hint="Upper limit for one assistant reply. Higher allows longer answers; 256 to 64000.">
                <Input
                  type="number"
                  min={256}
                  max={64000}
                  step={256}
                  value={maxTokens}
                  onChange={(e) => setMaxTokens(e.target.value)}
                  onBlur={() => void saveMaxTokens()}
                  className="w-40"
                />
              </Field>

              <div className="flex items-center gap-3">
                <Button variant="primary" onClick={connect} disabled={conn.state === 'loading' || !baseUrl.trim()}>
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
                <p className="selectable flex items-start gap-2 rounded-lg bg-coral-50 px-3 py-2 text-sm break-all text-coral-600">
                  <XCircle className="mt-0.5 size-4 shrink-0" /> {conn.message}
                </p>
              )}
            </div>
          </Card>

          <Card className="mt-6 p-6">
            <div className="flex items-center justify-between gap-4">
              <div>
                <h2 className="text-lg font-semibold">Default model</h2>
                <p className="text-sm text-ink-500">
                  {settings?.llmModel ? (
                    <>
                      The assistant uses <span className="font-mono text-ink-800">{settings.llmModel}</span>
                    </>
                  ) : (
                    'Connect above, then pick a model. It needs tool-calling support.'
                  )}
                </p>
              </div>
              {models.length > 8 && (
                <div className="relative w-56">
                  <Search className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-ink-400" />
                  <Input className="pl-9" value={filter} onChange={(e) => setFilter(e.target.value)} placeholder="Filter models" />
                </div>
              )}
            </div>

            {models.length > 0 && (
              <div className="mt-4 grid max-h-96 grid-cols-2 gap-2 overflow-y-auto pr-1">
                {visible.map((m) => {
                  const active = settings?.llmModel === m.id
                  return (
                    <button
                      key={m.id}
                      type="button"
                      onClick={() => void chooseModel(m.id)}
                      className={cn(
                        'flex items-center gap-3 rounded-xl border px-3 py-2.5 text-left transition',
                        active ? 'border-ocean-500 bg-ocean-50 ring-2 ring-ocean-500/20' : 'border-sand-200 bg-white/70 hover:border-sand-400'
                      )}
                    >
                      <span
                        className={cn(
                          'flex size-4 shrink-0 items-center justify-center rounded-full border',
                          active ? 'border-ocean-600 bg-ocean-600 text-white' : 'border-sand-400'
                        )}
                      >
                        {active && <Check className="size-3" />}
                      </span>
                      <span className="min-w-0">
                        <span className="block truncate text-sm font-medium text-ink-900">{m.name}</span>
                        {m.name !== m.id && <span className="block truncate font-mono text-[11px] text-ink-400">{m.id}</span>}
                      </span>
                    </button>
                  )
                })}
              </div>
            )}
          </Card>

          <Card className="mt-6 p-6">
            <h2 className="text-lg font-semibold">Interface</h2>
            <p className="text-sm text-ink-500">Chat-first planning needs a model above. Without one, you get the classic forms and boards.</p>
            <div className="mt-4">
              <Segmented<UiMode>
                value={settings?.uiMode ?? 'auto'}
                onChange={async (m) => {
                  setSettings(await useSettings.getState().update({ uiMode: m }))
                  notify('Saved')
                }}
                options={[
                  { value: 'auto', label: 'Automatic' },
                  { value: 'ai', label: 'AI-first' },
                  { value: 'classic', label: 'Classic' }
                ]}
              />
            </div>
          </Card>

          <Card className="mt-6 p-6">
            <h2 className="text-lg font-semibold">Defaults</h2>
            <div className="mt-4 w-48">
              <Field label="Currency for new trips">
                <Select
                  value={settings?.defaultCurrency ?? 'INR'}
                  onChange={async (e) => {
                    setSettings(await useSettings.getState().update({ defaultCurrency: e.target.value }))
                    notify('Saved')
                  }}
                >
                  {CURRENCIES.map((c) => (
                    <option key={c}>{c}</option>
                  ))}
                </Select>
              </Field>
            </div>
          </Card>

          <Card className="mt-6 p-6">
            <h2 className="text-lg font-semibold">Home</h2>
            <p className="mt-1 text-sm text-ink-500">Where you start from. Used as the start point for transfers on every trip.</p>
            <div className="mt-4 max-w-md">
              <Field label="Home address or area">
                <Input
                  key={settings ? 'loaded' : 'loading'}
                  defaultValue={settings?.homeArea ?? ''}
                  placeholder="e.g. Indiranagar, Bengaluru"
                  onBlur={async (e) => {
                    const v = e.target.value.trim()
                    if (v === (settings?.homeArea ?? '')) return
                    setSettings(await useSettings.getState().update({ homeArea: v }))
                    notify('Saved')
                  }}
                />
              </Field>
            </div>
          </Card>
        </div>
      </main>
    </div>
  )
}
