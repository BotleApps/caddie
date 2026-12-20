import { useEffect, useMemo, useState } from 'react'
import { useLocation, useNavigate } from 'react-router-dom'
import {
  ArrowLeft,
  ArrowRight,
  Calculator,
  Check,
  CheckCircle2,
  Compass,
  Eye,
  EyeOff,
  ExternalLink,
  KeyRound,
  LayoutGrid,
  Loader2,
  Lock,
  MapPin,
  PlugZap,
  ShieldCheck,
  Sparkles,
  X,
  XCircle
} from 'lucide-react'
import { CURRENCIES } from '@shared/domain'
import type { LlmProvider, ModelInfo } from '@shared/types'
import { BrandMark } from '@/components/BrandMark'
import { Badge, Button, Card, Field, Input, Segmented, Select } from '@/components/ui'
import { PROVIDERS, providerForSettings, type ProviderPreset } from '@/lib/providers'
import { useSettings } from '@/lib/settings'
import { toast } from '@/lib/toast'
import { cn } from '@/lib/utils'

const cleanError = (err: unknown): string =>
  (err instanceof Error ? err.message : String(err)).replace(/^Error invoking remote method '[^']+': (Error: )?/, '')

const CURRENCY_META: Record<string, { symbol: string; name: string }> = {
  INR: { symbol: '₹', name: 'Indian Rupee' },
  USD: { symbol: '$', name: 'US Dollar' },
  EUR: { symbol: '€', name: 'Euro' },
  GBP: { symbol: '£', name: 'British Pound' },
  AED: { symbol: 'د.إ', name: 'UAE Dirham' },
  SGD: { symbol: 'S$', name: 'Singapore Dollar' },
  THB: { symbol: '฿', name: 'Thai Baht' },
  JPY: { symbol: '¥', name: 'Japanese Yen' },
  AUD: { symbol: 'A$', name: 'Australian Dollar' }
}

const HOME_EXAMPLES = ['Indiranagar, Bengaluru', 'Bandra, Mumbai', 'London', 'San Francisco', 'Singapore']

const STEPS = [
  { num: 1, label: 'Welcome' },
  { num: 2, label: 'Travel basics' },
  { num: 3, label: 'Planning mode' }
] as const

type StepNum = (typeof STEPS)[number]['num']

const PRIMARY_PROVIDER_IDS = ['google', 'ollama', 'lmstudio', 'anthropic', 'openai', 'openrouter', 'custom']

const PREFERRED_MODELS = [
  'gemini-2.5-flash',
  'gemini-2.0-flash',
  'gemini-2-flash-exp',
  'claude-sonnet-4',
  'claude-3-7-sonnet',
  'claude-3-5-sonnet',
  'gpt-4.1-mini',
  'gpt-4o-mini',
  'gpt-4o'
]

function pickBestModel(list: ModelInfo[], current: string): string {
  if (!list.length) return ''
  const usable = list.filter((m) => m.compatibility !== 'broken')
  const pool = usable.length ? usable : list
  if (current && pool.some((m) => m.id === current)) return current
  for (const pref of PREFERRED_MODELS) {
    const exact = pool.find((m) => m.id === pref || m.id.endsWith(`/${pref}`))
    if (exact) return exact.id
    const prefix = pool.find((m) => m.id.includes(pref))
    if (prefix) return prefix.id
  }
  return pool[0].id
}

export default function OnboardingPage() {
  const navigate = useNavigate()
  const location = useLocation()
  const settings = useSettings((s) => s.settings)
  const update = useSettings((s) => s.update)

  const isReplay = location.pathname === '/onboarding' && !!settings?.onboardingComplete
  const [step, setStep] = useState<StepNum>(1)
  const [saving, setSaving] = useState(false)

  // Step 2: Travel defaults
  const [currency, setCurrency] = useState('INR')
  const [homeArea, setHomeArea] = useState('')

  // Step 3: Planning mode & AI connection
  const [planStyle, setPlanStyle] = useState<'ai' | 'classic'>('ai')
  const [providerId, setProviderId] = useState<string>('google')
  const [provider, setProvider] = useState<LlmProvider>('openai')
  const [baseUrl, setBaseUrl] = useState('https://generativelanguage.googleapis.com/v1beta/openai')
  const [showUrlField, setShowUrlField] = useState(false)
  const [apiKey, setApiKey] = useState('')
  const [showKey, setShowKey] = useState(false)
  const [models, setModels] = useState<ModelInfo[]>([])
  const [filter, setFilter] = useState('')
  const [selectedModel, setSelectedModel] = useState('')
  const [conn, setConn] = useState<{ state: 'idle' | 'loading' | 'ok' | 'error'; message?: string }>({ state: 'idle' })

  const [initialized, setInitialized] = useState(false)
  useEffect(() => {
    if (!settings || initialized) return
    setCurrency(settings.defaultCurrency || 'INR')
    setHomeArea(settings.homeArea || '')
    if (settings.aiConfigured) {
      const matched = providerForSettings(settings.llmProvider, settings.llmBaseUrl)
      setProviderId(matched.id)
      setProvider(settings.llmProvider)
      setBaseUrl(settings.llmBaseUrl)
      setSelectedModel(settings.llmModel)
      setPlanStyle(settings.uiMode === 'classic' ? 'classic' : 'ai')
    } else {
      // Default new users to Google Gemini (free tier) so they have an easy zero-cost cloud option alongside Ollama.
      const gemini = PROVIDERS[0]
      setProviderId(gemini.id)
      setProvider(gemini.protocol)
      setBaseUrl(gemini.baseUrl)
    }
    setInitialized(true)
  }, [settings, initialized])

  const active = useMemo<ProviderPreset>(() => PROVIDERS.find((p) => p.id === providerId) ?? PROVIDERS[0], [providerId])
  const isCustom = active.id === 'custom' || active.id.startsWith('proxy-')

  const providerCards = useMemo(
    () => PROVIDERS.filter((p) => PRIMARY_PROVIDER_IDS.includes(p.id)),
    []
  )

  const visibleModels = useMemo(() => {
    const q = filter.trim().toLowerCase()
    return q ? models.filter((m) => m.id.toLowerCase().includes(q) || m.name.toLowerCase().includes(q)) : models
  }, [models, filter])

  function selectProvider(p: ProviderPreset): void {
    setProviderId(p.id)
    setProvider(p.protocol)
    setBaseUrl(p.baseUrl)
    setShowUrlField(p.id === 'custom' || p.id.startsWith('proxy-'))
    setModels([])
    setSelectedModel('')
    setFilter('')
    setConn({ state: 'idle' })
  }

  async function saveBasicsAndContinue(): Promise<void> {
    setSaving(true)
    try {
      await update({ defaultCurrency: currency, homeArea })
      setStep(3)
    } finally {
      setSaving(false)
    }
  }

  async function connectModels(): Promise<void> {
    setConn({ state: 'loading' })
    try {
      // Tests the endpoint in memory without saving to disk, so macOS Keychain is NOT touched yet.
      const list = await window.api.settings.listModels({
        llmProvider: provider,
        llmBaseUrl: baseUrl,
        ...(apiKey.trim() ? { llmApiKey: apiKey.trim() } : {})
      })
      setModels(list)
      setConn({
        state: 'ok',
        message: list.length
          ? `Connected · ${list.length} model${list.length === 1 ? '' : 's'} ready`
          : 'Connected, but this endpoint returned 0 models'
      })
      setSelectedModel((prev) => pickBestModel(list, prev || settings?.llmModel || ''))
    } catch (err) {
      setConn({ state: 'error', message: cleanError(err) })
    }
  }

  async function finishWithClassic(): Promise<void> {
    setSaving(true)
    try {
      await update({
        defaultCurrency: currency,
        homeArea,
        uiMode: 'classic',
        onboardingComplete: true
      })
      toast.success('Ready to plan', { text: 'Classic workbench enabled — connect AI anytime in Settings.' })
      navigate('/', { replace: true })
    } catch (err) {
      toast.error(cleanError(err))
    } finally {
      setSaving(false)
    }
  }

  async function finishWithAi(): Promise<void> {
    if (!selectedModel.trim()) {
      toast.error('Connect and choose a model first, or skip AI to use Classic mode.')
      return
    }
    setSaving(true)
    try {
      await update({
        defaultCurrency: currency,
        homeArea,
        llmProvider: provider,
        llmBaseUrl: baseUrl,
        ...(apiKey.trim() ? { llmApiKey: apiKey.trim() } : {}),
        llmModel: selectedModel.trim(),
        uiMode: 'ai',
        onboardingComplete: true
      })
      toast.success("You're all set!", { text: `${active.label} · ${selectedModel}` })
      navigate('/', { replace: true })
    } catch (err) {
      toast.error(cleanError(err))
    } finally {
      setSaving(false)
    }
  }

  const willPromptKeychain = planStyle === 'ai' && apiKey.trim().length > 0 && (settings?.apiKeyPersistent ?? true)

  return (
    <div data-testid="onboarding-page" className="relative flex h-full flex-col overflow-hidden bg-sand-100">
      {/* Subtle ambient background */}
      <div className="pointer-events-none absolute inset-0">
        <div className="hero-dots absolute inset-0 opacity-75" />
        <div className="absolute -top-44 left-1/2 h-[500px] w-[880px] -translate-x-1/2 animate-drift rounded-full bg-[radial-gradient(closest-side,rgba(255,184,28,0.18),transparent)]" />
        <div className="absolute top-28 left-[60%] h-[420px] w-[540px] animate-drift rounded-full bg-[radial-gradient(closest-side,rgba(18,165,143,0.16),transparent)] [animation-delay:-6s]" />
      </div>

      {/* Top macOS drag bar + step progress */}
      <header className="drag relative z-10 flex h-14 shrink-0 items-center justify-between gap-4 pr-6 pl-24">
        <div className="flex items-center gap-2 text-ink-900">
          <BrandMark className="size-8" />
          <span className="font-display text-[17px] font-bold tracking-tight">Caddie</span>
        </div>

        <nav aria-label="Onboarding steps" className="flex items-center gap-1.5 rounded-full bg-sand-200/75 p-1">
          {STEPS.map((s) => {
            const activeStep = step === s.num
            const completed = step > s.num
            return (
              <button
                key={s.num}
                type="button"
                onClick={() => setStep(s.num)}
                aria-current={activeStep ? 'step' : undefined}
                className={cn(
                  'flex items-center gap-1.5 rounded-full px-3 py-1 text-xs font-medium transition',
                  activeStep
                    ? 'bg-ink-900 text-white shadow-card'
                    : completed
                      ? 'bg-ocean-50 text-ocean-700 hover:bg-ocean-100'
                      : 'text-ink-500 hover:text-ink-800'
                )}
              >
                <span
                  className={cn(
                    'flex size-4 items-center justify-center rounded-full text-[10px] font-bold',
                    activeStep
                      ? 'bg-white/20 text-white'
                      : completed
                        ? 'bg-ocean-600 text-white'
                        : 'bg-sand-300/80 text-ink-700'
                  )}
                >
                  {completed ? <Check className="size-2.5" /> : s.num}
                </span>
                {s.label}
              </button>
            )
          })}
        </nav>

        <div className="flex items-center justify-end min-w-[120px]">
          {isReplay ? (
            <Button variant="ghost" size="sm" onClick={() => navigate('/')}>
              <X /> Close
            </Button>
          ) : (
            <Button variant="ghost" size="sm" disabled={saving} onClick={() => void finishWithClassic()}>
              Skip setup
            </Button>
          )}
        </div>
      </header>

      {/* Main content */}
      <main className="relative z-10 flex-1 overflow-y-auto">
        <div className="mx-auto flex min-h-full max-w-3xl flex-col justify-center px-8 py-5">
          {step === 1 && (
            <section aria-label="Welcome" className="animate-rise">
              <div className="text-center">
                <Badge tone="coral" className="px-3 py-1 text-xs">
                  <Sparkles /> Welcome to Caddie
                </Badge>
                <h1 className="mt-4 font-display text-[44px] leading-[1.06] font-extrabold tracking-tight text-ink-900">
                  Plan the whole trip,{' '}
                  <span className="bg-gradient-to-r from-coral-500 via-sun-400 to-ocean-500 bg-clip-text text-transparent">
                    without the tab chaos.
                  </span>
                </h1>
                <p className="mx-auto mt-3.5 max-w-xl text-base leading-relaxed text-ink-500">
                  Instead of leaving ideas buried in browser tabs or chat threads, Caddie keeps your route, stays, flights, activities, and costs in one editable plan.
                </p>
              </div>

              <div className="mt-8 grid grid-cols-1 gap-3.5 sm:grid-cols-2">
                <Card className="bg-white/85 p-5">
                  <div className="flex size-10 items-center justify-center rounded-xl bg-coral-50 text-coral-600">
                    <Sparkles className="size-5" />
                  </div>
                  <h2 className="mt-3.5 font-display text-base font-bold text-ink-900">Chat or Classic — your choice</h2>
                  <p className="mt-1 text-sm leading-relaxed text-ink-500">
                    Describe your trip in plain words with your own AI model, or plan manually with structured boards and forms. Switch anytime.
                  </p>
                </Card>

                <Card className="bg-white/85 p-5">
                  <div className="flex size-10 items-center justify-center rounded-xl bg-ocean-50 text-ocean-600">
                    <Calculator className="size-5" />
                  </div>
                  <h2 className="mt-3.5 font-display text-base font-bold text-ink-900">Party-aware comparisons</h2>
                  <p className="mt-1 text-sm leading-relaxed text-ink-500">
                    Shortlist flights, hotels, and activities side by side with accurate package totals for adults, kids, and seniors.
                  </p>
                </Card>

                <Card className="bg-white/85 p-5">
                  <div className="flex size-10 items-center justify-center rounded-xl bg-sky-50 text-sky-600">
                    <Compass className="size-5" />
                  </div>
                  <h2 className="mt-3.5 font-display text-base font-bold text-ink-900">Built-in browser, map & PDF</h2>
                  <p className="mt-1 text-sm leading-relaxed text-ink-500">
                    Research live pages beside your plan, see stops on an interactive map, build a packing list, and export clean PDFs.
                  </p>
                </Card>

                <Card className="bg-white/85 p-5">
                  <div className="flex size-10 items-center justify-center rounded-xl bg-sun-50 text-sun-600">
                    <ShieldCheck className="size-5" />
                  </div>
                  <h2 className="mt-3.5 font-display text-base font-bold text-ink-900">Local-first & human booking</h2>
                  <p className="mt-1 text-sm leading-relaxed text-ink-500">
                    Trips stay in SQLite on this Mac. Caddie organises your decisions and never clicks book or enters payment details.
                  </p>
                </Card>
              </div>

              <div className="mt-8 flex items-center justify-center">
                <Button
                  size="lg"
                  onClick={() => setStep(2)}
                  className="rounded-full bg-ink-900 px-7 text-white hover:bg-ink-800"
                >
                  Get started <ArrowRight />
                </Button>
              </div>
            </section>
          )}

          {step === 2 && (
            <section aria-label="Travel basics" className="animate-rise">
              <div className="text-center">
                <Badge tone="ocean" className="px-3 py-1 text-xs">
                  <MapPin /> Step 2 of 3 · Travel basics
                </Badge>
                <h1 className="mt-3 font-display text-3xl font-extrabold tracking-tight text-ink-900">
                  Set your travel defaults
                </h1>
                <p className="mx-auto mt-2 max-w-lg text-sm leading-relaxed text-ink-500">
                  Pre-filled when you start a new trip so budgets and airport transfers work out of the box. You can override both per trip.
                </p>
              </div>

              <Card className="mt-7 space-y-6 bg-white/90 p-6">
                <div>
                  <span className="text-[12px] font-medium tracking-wide text-ink-500 uppercase">
                    Default currency
                  </span>
                  <div
                    role="radiogroup"
                    aria-label="Default currency"
                    className="mt-2.5 grid grid-cols-3 gap-2.5"
                  >
                    {CURRENCIES.map((code) => {
                      const meta = CURRENCY_META[code] ?? { symbol: code, name: code }
                      const selected = currency === code
                      return (
                        <button
                          key={code}
                          type="button"
                          role="radio"
                          aria-checked={selected}
                          onClick={() => setCurrency(code)}
                          className={cn(
                            'flex items-center gap-3 rounded-xl border px-3.5 py-2.5 text-left transition',
                            selected
                              ? 'border-ocean-500 bg-ocean-50 ring-2 ring-ocean-500/20'
                              : 'border-sand-200 bg-white hover:border-sand-400'
                          )}
                        >
                          <span
                            className={cn(
                              'flex size-8 shrink-0 items-center justify-center rounded-lg font-display text-sm font-bold',
                              selected ? 'bg-ocean-600 text-white' : 'bg-sand-100 text-ink-700'
                            )}
                          >
                            {meta.symbol}
                          </span>
                          <span className="min-w-0">
                            <span className="block text-sm font-semibold text-ink-900">{code}</span>
                            <span className="block truncate text-xs text-ink-500">{meta.name}</span>
                          </span>
                        </button>
                      )
                    })}
                  </div>
                </div>

                <div>
                  <div className="flex items-center justify-between">
                    <label htmlFor="onboarding-home-area" className="text-[12px] font-medium tracking-wide text-ink-500 uppercase">
                      Home city or neighbourhood
                    </label>
                    <span className="text-xs text-ink-400">Optional</span>
                  </div>
                  <div className="relative mt-2">
                    <MapPin className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-ink-400" />
                    <Input
                      id="onboarding-home-area"
                      className="h-10 pl-9"
                      value={homeArea}
                      onChange={(e) => setHomeArea(e.target.value)}
                      placeholder="e.g. Indiranagar, Bengaluru"
                    />
                  </div>
                  <p className="mt-1.5 text-xs text-ink-400">
                    Helps fill in departure flights and home-to-airport or station transfer legs.
                  </p>
                  <div className="mt-2.5 flex flex-wrap gap-1.5">
                    {HOME_EXAMPLES.map((ex) => (
                      <button
                        key={ex}
                        type="button"
                        onClick={() => setHomeArea(ex)}
                        className="rounded-full border border-sand-200 bg-sand-100 px-2.5 py-1 text-xs text-ink-600 transition hover:border-sand-400 hover:bg-white hover:text-ink-900"
                      >
                        {ex}
                      </button>
                    ))}
                  </div>
                </div>
              </Card>

              <div className="mt-6 flex items-center justify-between">
                <Button variant="ghost" onClick={() => setStep(1)}>
                  <ArrowLeft /> Back
                </Button>
                <Button
                  variant="default"
                  size="lg"
                  disabled={saving}
                  onClick={() => void saveBasicsAndContinue()}
                  className="rounded-full px-6"
                >
                  Continue <ArrowRight />
                </Button>
              </div>
            </section>
          )}

          {step === 3 && (
            <section aria-label="Planning mode" className="animate-rise">
              <div className="text-center">
                <Badge tone="sun" className="px-3 py-1 text-xs">
                  <Sparkles /> Step 3 of 3 · Planning mode
                </Badge>
                <h1 className="mt-3 font-display text-3xl font-extrabold tracking-tight text-ink-900">
                  How would you like to plan?
                </h1>
                <p className="mx-auto mt-2 max-w-lg text-sm leading-relaxed text-ink-500">
                  Connect your own AI provider (cloud key or free local model on this Mac), or start right away in Classic mode without AI.
                </p>
              </div>

              {/* Mode choice cards */}
              <div role="radiogroup" aria-label="Planning mode choice" className="mt-4 grid grid-cols-1 gap-3 sm:grid-cols-2">
                <button
                  type="button"
                  role="radio"
                  aria-checked={planStyle === 'ai'}
                  onClick={() => setPlanStyle('ai')}
                  className={cn(
                    'flex items-start gap-3 rounded-2xl border p-3.5 text-left transition',
                    planStyle === 'ai'
                      ? 'border-ocean-500 bg-white shadow-card ring-2 ring-ocean-500/20'
                      : 'border-sand-200 bg-white/70 hover:border-sand-400'
                  )}
                >
                  <div
                    className={cn(
                      'flex size-9 shrink-0 items-center justify-center rounded-xl',
                      planStyle === 'ai' ? 'bg-coral-50 text-coral-600' : 'bg-sand-100 text-ink-500'
                    )}
                  >
                    <Sparkles className="size-4" />
                  </div>
                  <div className="min-w-0 flex-1">
                    <div className="flex items-center gap-2">
                      <span className="font-display text-[15px] font-bold text-ink-900">AI-assisted planning</span>
                      <Badge tone="ocean">Recommended</Badge>
                    </div>
                    <p className="mt-0.5 text-xs leading-relaxed text-ink-500">
                      Describe trips in plain words with Gemini, Ollama, Claude, OpenAI, OpenRouter, or custom endpoints.
                    </p>
                  </div>
                </button>

                <button
                  type="button"
                  role="radio"
                  aria-checked={planStyle === 'classic'}
                  onClick={() => setPlanStyle('classic')}
                  className={cn(
                    'flex items-start gap-3 rounded-2xl border p-3.5 text-left transition',
                    planStyle === 'classic'
                      ? 'border-ocean-500 bg-white shadow-card ring-2 ring-ocean-500/20'
                      : 'border-sand-200 bg-white/70 hover:border-sand-400'
                  )}
                >
                  <div
                    className={cn(
                      'flex size-9 shrink-0 items-center justify-center rounded-xl',
                      planStyle === 'classic' ? 'bg-ocean-50 text-ocean-600' : 'bg-sand-100 text-ink-500'
                    )}
                  >
                    <LayoutGrid className="size-4" />
                  </div>
                  <div className="min-w-0 flex-1">
                    <div className="flex items-center gap-2">
                      <span className="font-display text-[15px] font-bold text-ink-900">Classic manual mode</span>
                      <Badge tone="neutral">No AI key</Badge>
                    </div>
                    <p className="mt-0.5 text-xs leading-relaxed text-ink-500">
                      Structured boards, comparisons, budgets, maps, and PDF itineraries — zero AI or Keychain setup.
                    </p>
                  </div>
                </button>
              </div>

              {planStyle === 'ai' ? (
                <Card className="mt-3.5 space-y-4 bg-white/90 p-5">
                  {/* Provider presets */}
                  <div>
                    <span className="text-[12px] font-medium tracking-wide text-ink-500 uppercase">
                      1. Choose an AI provider
                    </span>
                    <div className="mt-2 grid grid-cols-2 gap-2 sm:grid-cols-4">
                      {providerCards.map((p) => {
                        const selected = providerId === p.id || (p.id === 'custom' && providerId.startsWith('proxy-'))
                        return (
                          <button
                            key={p.id}
                            type="button"
                            onClick={() => selectProvider(p)}
                            className={cn(
                              'flex flex-col items-start rounded-xl border px-3 py-2.5 text-left transition',
                              selected
                                ? 'border-ocean-500 bg-ocean-50/80 ring-2 ring-ocean-500/20'
                                : 'border-sand-200 bg-white hover:border-sand-400'
                            )}
                          >
                            <div className="flex w-full items-center justify-between gap-1.5">
                              <span className="truncate text-[13px] font-semibold text-ink-900">
                                {p.id === 'google' ? 'Gemini' : p.label}
                              </span>
                              {p.id === 'google' && <Badge tone="ocean" className="shrink-0 whitespace-nowrap">Free tier</Badge>}
                              {p.local && <Badge tone="sky" className="shrink-0 whitespace-nowrap">Local</Badge>}
                            </div>
                            <span className="mt-0.5 line-clamp-1 text-[11px] text-ink-500">{p.tagline}</span>
                          </button>
                        )
                      })}
                    </div>
                  </div>

                  {/* Custom / Proxy protocol & endpoint controls */}
                  {isCustom ? (
                    <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                      <Field label="Endpoint preset">
                        <Select
                          value={providerId}
                          onChange={(e) => {
                            const found = PROVIDERS.find((p) => p.id === e.target.value)
                            if (found) selectProvider(found)
                          }}
                        >
                          {PROVIDERS.filter((p) => p.id === 'custom' || p.id.startsWith('proxy-')).map((p) => (
                            <option key={p.id} value={p.id}>
                              {p.label}
                            </option>
                          ))}
                        </Select>
                      </Field>
                      <Field label="Protocol">
                        <Segmented<LlmProvider>
                          value={provider}
                          onChange={(p) => {
                            setProvider(p)
                            setModels([])
                            setSelectedModel('')
                            setConn({ state: 'idle' })
                          }}
                          options={[
                            { value: 'openai', label: 'OpenAI-compatible' },
                            { value: 'anthropic', label: 'Anthropic' }
                          ]}
                        />
                      </Field>
                      <Field label="Base URL" className="sm:col-span-2">
                        <Input
                          value={baseUrl}
                          onChange={(e) => {
                            setBaseUrl(e.target.value)
                            setModels([])
                            setSelectedModel('')
                            setConn({ state: 'idle' })
                          }}
                          placeholder={provider === 'anthropic' ? 'https://api.anthropic.com' : 'https://api.openai.com/v1'}
                        />
                      </Field>
                    </div>
                  ) : showUrlField ? (
                    <Field label="Base URL" hint={`Default for ${active.label}`}>
                      <Input
                        value={baseUrl}
                        onChange={(e) => {
                          setBaseUrl(e.target.value)
                          setModels([])
                          setSelectedModel('')
                          setConn({ state: 'idle' })
                        }}
                      />
                    </Field>
                  ) : (
                    <div className="flex items-center justify-between rounded-xl bg-sand-100/80 px-3.5 py-2 text-xs text-ink-500">
                      <span className="truncate font-mono">{baseUrl}</span>
                      <button
                        type="button"
                        onClick={() => setShowUrlField(true)}
                        className="ml-3 shrink-0 font-medium text-ink-700 hover:text-ink-900 hover:underline"
                      >
                        Edit URL
                      </button>
                    </div>
                  )}

                  {/* API key or Local server notice */}
                  {active.local && !isCustom ? (
                    <div className="flex items-start gap-2.5 rounded-xl border border-ocean-200 bg-ocean-50/70 px-3.5 py-2.5 text-xs text-ocean-700">
                      <ShieldCheck className="mt-0.5 size-4 shrink-0 text-ocean-600" />
                      <div>
                        <strong className="font-semibold">Runs locally on this Mac.</strong> Make sure {active.label} is running, then click{' '}
                        <strong>Connect & load models</strong>. No API key or Keychain access is needed.
                      </div>
                    </div>
                  ) : (
                    <div>
                      <div className="flex items-center justify-between">
                        <label htmlFor="onboarding-api-key" className="text-[12px] font-medium tracking-wide text-ink-500 uppercase">
                          2. API key {!active.keyRequired && <span className="font-normal text-ink-400 normal-case">(optional)</span>}
                        </label>
                        {active.keyHelp && (
                          <a
                            href={active.keyHelp.url}
                            target="_blank"
                            rel="noreferrer"
                            className="inline-flex items-center gap-1 text-xs font-medium text-ocean-700 hover:text-ocean-600 hover:underline"
                          >
                            {active.keyHelp.text} <ExternalLink className="size-3" />
                          </a>
                        )}
                      </div>
                      <div className="relative mt-2">
                        <KeyRound className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-ink-400" />
                        <Input
                          id="onboarding-api-key"
                          type={showKey ? 'text' : 'password'}
                          className="h-10 pr-10 pl-9"
                          value={apiKey}
                          onChange={(e) => setApiKey(e.target.value)}
                          placeholder={
                            settings?.apiKeySet && provider === settings.llmProvider && baseUrl === settings.llmBaseUrl
                              ? '•••••••••••• (saved — leave blank to keep)'
                              : `Paste your ${active.label} API key`
                          }
                          autoComplete="off"
                        />
                        <button
                          type="button"
                          aria-label={showKey ? 'Hide API key' : 'Show API key'}
                          onClick={() => setShowKey((s) => !s)}
                          className="absolute top-1/2 right-2.5 -translate-y-1/2 rounded-md p-1 text-ink-400 hover:bg-sand-200/70 hover:text-ink-800"
                        >
                          {showKey ? <EyeOff className="size-4" /> : <Eye className="size-4" />}
                        </button>
                      </div>
                    </div>
                  )}

                  {/* Connect & pick model */}
                  <div className="space-y-3">
                    <div className="flex flex-wrap items-center gap-3">
                      <Button
                        type="button"
                        variant="primary"
                        onClick={() => void connectModels()}
                        disabled={conn.state === 'loading' || !baseUrl.trim() || (active.keyRequired && !apiKey.trim() && !settings?.apiKeySet)}
                      >
                        {conn.state === 'loading' ? <Loader2 className="animate-spin" /> : <PlugZap />}
                        Connect & load models
                      </Button>
                      {conn.state === 'ok' && (
                        <span className="flex items-center gap-1.5 text-sm font-medium text-ocean-700">
                          <CheckCircle2 className="size-4" /> {conn.message}
                        </span>
                      )}
                    </div>

                    {conn.state === 'error' && (
                      <p className="flex items-start gap-2 rounded-xl bg-coral-50 px-3.5 py-2.5 text-xs text-coral-600 break-all">
                        <XCircle className="mt-0.5 size-4 shrink-0" /> {conn.message}
                      </p>
                    )}

                    {models.length > 0 && (
                      <div className="space-y-2 pt-1">
                        <div className="flex items-center justify-between">
                          <span className="text-[12px] font-medium tracking-wide text-ink-500 uppercase">
                            3. Choose default model
                          </span>
                          <span className="text-xs text-ink-400">
                            {visibleModels.length} of {models.length}
                          </span>
                        </div>
                        {models.length > 6 && (
                          <Input
                            value={filter}
                            onChange={(e) => setFilter(e.target.value)}
                            placeholder="Filter models…"
                          />
                        )}
                        <div className="max-h-48 space-y-1.5 overflow-y-auto pr-1">
                          {visibleModels.map((m) => {
                            const isSelected = selectedModel === m.id
                            const broken = m.compatibility === 'broken'
                            const partial = m.compatibility === 'partial'
                            return (
                              <button
                                key={m.id}
                                type="button"
                                disabled={broken}
                                onClick={() => setSelectedModel(m.id)}
                                className={cn(
                                  'flex w-full items-start gap-2.5 rounded-xl border px-3 py-2 text-left transition disabled:cursor-not-allowed disabled:opacity-50',
                                  isSelected
                                    ? 'border-ocean-500 bg-ocean-50 ring-2 ring-ocean-500/20'
                                    : 'border-sand-200 bg-white hover:border-sand-400'
                                )}
                              >
                                <span
                                  className={cn(
                                    'mt-0.5 flex size-4 shrink-0 items-center justify-center rounded-full border',
                                    isSelected ? 'border-ocean-600 bg-ocean-600' : 'border-sand-400'
                                  )}
                                >
                                  {isSelected && <Check className="size-2.5 text-white" />}
                                </span>
                                <div className="min-w-0 flex-1">
                                  <div className="flex items-center justify-between gap-2">
                                    <span className="truncate text-sm font-medium text-ink-900">{m.name}</span>
                                    {m.id !== m.name && (
                                      <span className="shrink-0 font-mono text-[11px] text-ink-400">{m.id}</span>
                                    )}
                                  </div>
                                  {(broken || partial) && m.compatibilityReason && (
                                    <div className={cn('mt-0.5 text-xs', broken ? 'text-coral-600' : 'text-sun-600')}>
                                      {broken ? '❌' : '⚠️'} {m.compatibilityReason}
                                    </div>
                                  )}
                                </div>
                              </button>
                            )
                          })}
                        </div>
                      </div>
                    )}
                  </div>

                  {/* Explicit Keychain explanation right before saving an API key */}
                  {willPromptKeychain && (
                    <div
                      data-testid="keychain-notice"
                      className="flex items-start gap-3 rounded-xl border border-sky-100 bg-sky-50/90 px-4 py-3 text-xs leading-relaxed text-ink-700"
                    >
                      <div className="flex size-7 shrink-0 items-center justify-center rounded-lg bg-white text-sky-600 shadow-card">
                        <Lock className="size-3.5" />
                      </div>
                      <div>
                        <p className="font-semibold text-ink-900">Keychain access happens on the next click</p>
                        <p className="mt-0.5 text-ink-500">
                          When you click <strong>Finish & start planning</strong>, Caddie encrypts your API key inside{' '}
                          <span className="font-mono text-[11px] text-ink-700">Caddie Safe Storage</span> in macOS Keychain. If macOS asks for permission, click <strong>Allow</strong> or <strong>Always Allow</strong>.
                        </p>
                      </div>
                    </div>
                  )}
                </Card>
              ) : (
                <Card className="mt-4 bg-white/90 p-6">
                  <div className="flex items-start gap-4">
                    <div className="flex size-11 shrink-0 items-center justify-center rounded-xl bg-ocean-50 text-ocean-600">
                      <ShieldCheck className="size-6" />
                    </div>
                    <div className="space-y-2">
                      <h2 className="font-display text-lg font-bold text-ink-900">
                        Zero AI keys, zero Keychain prompts
                      </h2>
                      <p className="text-sm leading-relaxed text-ink-500">
                        You'll go straight to the Classic trip workbench — build multi-stop routes, add flight & hotel options, weigh pros and cons side by side, map stops, track budgets, and export PDFs.
                      </p>
                      <p className="text-xs text-ink-400">
                        Changed your mind later? Click <strong>AI</strong> in the top bar or open <strong>Settings → AI Connection</strong> anytime.
                      </p>
                    </div>
                  </div>
                </Card>
              )}

              <div className="mt-4 flex flex-wrap items-center justify-between gap-3">
                <Button variant="ghost" onClick={() => setStep(2)}>
                  <ArrowLeft /> Back
                </Button>

                <div className="flex items-center gap-2.5">
                  {planStyle === 'ai' && (
                    <Button variant="outline" disabled={saving} onClick={() => void finishWithClassic()}>
                      Skip AI — use Classic mode
                    </Button>
                  )}
                  {planStyle === 'ai' ? (
                    <Button
                      variant="default"
                      size="lg"
                      disabled={saving || !selectedModel.trim()}
                      onClick={() => void finishWithAi()}
                      className="rounded-full px-6"
                    >
                      Finish & start planning <ArrowRight />
                    </Button>
                  ) : (
                    <Button
                      variant="default"
                      size="lg"
                      disabled={saving}
                      onClick={() => void finishWithClassic()}
                      className="rounded-full px-6"
                    >
                      Start in Classic mode <ArrowRight />
                    </Button>
                  )}
                </div>
              </div>
            </section>
          )}
        </div>
      </main>
    </div>
  )
}
