import { useEffect, useRef, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { ArrowRight, ArrowUp, CalendarDays, FileText, Loader2, MapPin, Paperclip, PenLine, Plus, Trash2, Users, X } from 'lucide-react'
import { formatDateRange, formatMoney, travellerCount } from '@shared/domain'
import type { AttachmentInput, ModelInfo, Trip } from '@shared/types'
import { TopBar } from '@/components/TopBar'
import { BrandMark } from '@/components/BrandMark'
import { TripDialog } from '@/components/TripDialog'
import { Button, Card, CardTitle, Tip } from '@/components/ui'
import { ACCEPT, MAX_ATTACHMENTS, processFile, useAttachmentSlots } from '@/lib/attachments'
import { cn } from '@/lib/utils'
import { toast } from '@/lib/toast'
import { useMode, useSettings } from '@/lib/settings'
import { useTrip, useUi } from '@/lib/store'

const EXAMPLES = [
  'A long weekend in Goa in December, 2 of us, relaxed beach vibe',
  'Family week in Kerala with 2 kids, around ₹1.5 lakh',
  'Just find me a good hotel in Jaipur for 3 nights',
  'Honeymoon in Bali next March, mix of beaches and culture'
]

const TINTS = ['from-ocean-500 to-sky-500', 'from-coral-500 to-sun-400', 'from-sky-500 to-ocean-700', 'from-sun-400 to-coral-600', 'from-ink-700 to-ocean-600']
const tint = (id: string): string => TINTS[Math.abs([...id].reduce((h, c) => (h * 31 + c.charCodeAt(0)) | 0, 0)) % TINTS.length]

function useTrips(): { trips: Trip[] | null; remove: (t: Trip) => Promise<void> } {
  const [trips, setTrips] = useState<Trip[] | null>(null)
  useEffect(() => {
    const load = (): void => void window.api.trips.list().then(setTrips)
    load()
    return window.api.onDataChanged(load)
  }, [])
  return {
    trips,
    remove: async (t) => {
      if (confirm(`Delete “${t.name}” and all its options?`)) {
        await window.api.trips.remove(t.id)
        toast.info('Trip deleted', { text: t.name })
      }
    }
  }
}

export default function HomePage() {
  const { ready, mode, ai } = useMode()
  const { trips, remove } = useTrips()
  const navigate = useNavigate()
  const currency = useSettings((s) => s.settings?.defaultCurrency ?? 'INR')
  const [manual, setManual] = useState(false)

  const dialog = (
    <TripDialog
      open={manual}
      onOpenChange={setManual}
      defaultCurrency={currency}
      onSubmit={async (input, seeds) => {
        const trip = await window.api.trips.create(input, seeds)
        toast.success('Trip created', { text: trip.name })
        navigate(`/trip/${trip.id}`)
      }}
    />
  )

  if (!ready) return <div className="h-full" />

  if (mode === 'ai')
    return (
      <>
        <AiHome trips={trips} remove={remove} onManual={() => setManual(true)} />
        {dialog}
      </>
    )

  return (
    <div className="flex h-full flex-col">
      <TopBar />
      <main className="flex-1 overflow-y-auto">
        <div className="mx-auto max-w-6xl px-10 py-10">
          <div className="flex items-end justify-between gap-6">
            <div>
              <h1 className="font-display text-4xl font-bold tracking-tight">Your trips</h1>
              <p className="mt-1.5 max-w-xl text-ink-500">Plan a whole package or just one piece: collect options, shortlist, compare and decide.</p>
            </div>
            <Button variant="default" size="lg" onClick={() => setManual(true)}>
              <Plus /> New trip
            </Button>
          </div>

          {!ai && (
            <Card className="mt-8 flex items-center gap-5 overflow-hidden p-5">
              <BrandMark className="size-11" />
              <div className="flex-1">
                <p className="font-semibold">Plan by chat instead</p>
                <p className="text-sm text-ink-500">Connect an AI model and just describe your trip. It fills in the details, asks only what's missing, and researches real options.</p>
              </div>
              <Button variant="primary" onClick={() => navigate('/settings?section=ai')}>
                Set up AI <ArrowRight />
              </Button>
            </Card>
          )}

          {trips && trips.length === 0 && (
            <Card className="mt-8 flex flex-col items-center px-10 py-16 text-center">
              <div className="flex size-14 items-center justify-center rounded-2xl bg-ocean-50 text-ocean-600">
                <MapPin className="size-6" />
              </div>
              <h2 className="mt-4 font-display text-2xl font-bold">No trips yet</h2>
              <p className="mt-1 max-w-md text-ink-500">Start with a destination and rough dates.</p>
              <Button variant="primary" className="mt-6" onClick={() => setManual(true)}>
                <Plus /> Plan your first trip
              </Button>
            </Card>
          )}

          <TripGrid trips={trips} remove={remove} />
        </div>
      </main>
      {dialog}
    </div>
  )
}

function TripGrid({ trips, remove }: { trips: Trip[] | null; remove: (t: Trip) => Promise<void> }) {
  const navigate = useNavigate()
  return (
    <div className="mt-8 grid grid-cols-1 gap-5 md:grid-cols-2 xl:grid-cols-3">
      {trips?.map((trip) => (
        <Card
          key={trip.id}
          onClick={() => navigate(`/trip/${trip.id}`)}
          className="group cursor-pointer overflow-hidden transition hover:-translate-y-0.5 hover:shadow-lift"
        >
          <div className={`relative h-24 bg-gradient-to-br ${tint(trip.id)} p-5`}>
            <span className="text-[11px] font-semibold tracking-wider text-white/80 uppercase">{trip.tripType}</span>
            <h3 className="mt-1 line-clamp-2 font-display text-xl leading-tight font-bold text-white">
              <CardTitle onOpen={() => navigate(`/trip/${trip.id}`)}>{trip.name}</CardTitle>
            </h3>
            <Button
              variant="ghost"
              size="icon-sm"
              aria-label="Delete trip"
              className="absolute top-3 right-3 text-white/70 opacity-0 group-hover:opacity-100 focus-visible:opacity-100 hover:bg-white/15 hover:text-white"
              onClick={(e) => {
                e.stopPropagation()
                void remove(trip)
              }}
            >
              <Trash2 />
            </Button>
          </div>
          <div className="space-y-1.5 p-4 text-sm text-ink-700">
            <div className="flex items-center gap-2">
              <MapPin className="size-4 text-ink-400" />
              {trip.destinations.join(' · ') || 'Destination open'}
            </div>
            <div className="flex items-center gap-2">
              <CalendarDays className="size-4 text-ink-400" />
              {formatDateRange(trip.startDate, trip.endDate)}
            </div>
            <div className="flex items-center justify-between">
              <span className="flex items-center gap-2">
                <Users className="size-4 text-ink-400" />
                {travellerCount(trip)} traveller{travellerCount(trip) === 1 ? '' : 's'}
              </span>
              {trip.budget != null && <span className="font-medium text-ink-900">{formatMoney(trip.budget, trip.currency)}</span>}
            </div>
          </div>
        </Card>
      ))}
    </div>
  )
}

function AiHome({ trips, remove, onManual }: { trips: Trip[] | null; remove: (t: Trip) => Promise<void>; onManual: () => void }) {
  const navigate = useNavigate()
  const askAssistant = useUi((s) => s.askAssistant)
  const settings = useSettings((s) => s.settings)
  const [text, setText] = useState('')
  const [starting, setStarting] = useState(false)
  const [attachments, setAttachments] = useState<AttachmentInput[]>([])
  const [reading, setReading] = useState(0)
  const slots = useAttachmentSlots(attachments.length)
  const [attachError, setAttachError] = useState<string | null>(null)
  const [models, setModels] = useState<ModelInfo[]>([])
  const [modelsLoaded, setModelsLoaded] = useState(false)
  const [dragging, setDragging] = useState(false)
  const input = useRef<HTMLTextAreaElement>(null)
  const fileRef = useRef<HTMLInputElement>(null)
  const canStart = (!!text.trim() || attachments.length > 0) && reading === 0 && !starting

  useEffect(() => input.current?.focus(), [])
  useEffect(() => {
    // Avoid touching OS Keychain just to render the home screen when a cloud API key is saved;
    // load model list lazily when the user opens the model selector (or immediately for keyless local endpoints).
    if (settings && !settings.apiKeySet) {
      setModelsLoaded(true)
      void window.api.settings.listModels().then(setModels).catch(() => setModels([]))
    }
  }, [settings])

  function ensureModelsLoaded(): void {
    if (modelsLoaded) return
    setModelsLoaded(true)
    void window.api.settings.listModels().then(setModels).catch(() => setModels([]))
  }

  async function addFiles(files: File[]): Promise<void> {
    const picked = files.slice(0, slots.claim(files.length))
    if (picked.length < files.length) setAttachError(`You can attach up to ${MAX_ATTACHMENTS} files at a time.`)
    if (!picked.length) return
    if (picked.length === files.length) setAttachError(null)
    setReading((n) => n + picked.length)
    for (const file of picked) {
      let ok = false
      try {
        const processed = await processFile(file)
        setAttachments((a) => [...a, processed])
        ok = true
      } catch (err) {
        setAttachError(err instanceof Error ? err.message : String(err))
      } finally {
        slots.release(ok)
        setReading((n) => n - 1)
      }
    }
  }

  async function start(): Promise<void> {
    if (!canStart) return
    const t = text.trim() || 'Plan a trip from the attached files'
    setStarting(true)
    try {
      const trip = await window.api.trips.create({ name: 'New trip' }, [])
      // Load it before navigating so the trip screen and the first message appear immediately.
      await useTrip.getState().load(trip.id)
      askAssistant(t, attachments)
      navigate(`/trip/${trip.id}`)
    } finally {
      setStarting(false)
    }
  }

  return (
    <div className="relative flex h-full flex-col overflow-hidden">
      <div className="pointer-events-none absolute inset-0">
        <div className="hero-dots absolute inset-0" />
        <div className="absolute -top-40 left-1/2 h-[520px] w-[900px] -translate-x-1/2 animate-drift rounded-full bg-[radial-gradient(closest-side,rgba(255,184,28,0.22),transparent)]" />
        <div className="absolute top-20 left-[58%] h-[420px] w-[560px] animate-drift rounded-full bg-[radial-gradient(closest-side,rgba(18,165,143,0.2),transparent)] [animation-delay:-6s]" />
      </div>

      <div className="relative z-10 flex h-full flex-col">
        <TopBar />
        <main className="flex-1 overflow-y-auto">
          <div className="mx-auto flex min-h-full max-w-3xl flex-col px-8 pt-[11vh] pb-12">
            <div className="animate-rise text-center">
              <h1 className="font-display text-[64px] leading-[1.02] font-extrabold tracking-tight text-ink-900">
                Where to{' '}
                <span className="bg-gradient-to-r from-coral-500 via-sun-400 to-ocean-500 bg-clip-text text-transparent">next?</span>
              </h1>
              <p className="mx-auto mt-4 max-w-lg text-lg text-ink-500">Describe the trip in your own words. I'll fill in the details, ask what's missing, and find real options.</p>
            </div>

            <form
              className={cn(
                'ai-edge animate-rise mt-9 rounded-[28px] p-3 shadow-glow [animation-delay:90ms] transition',
                dragging && 'bg-ocean-50/60 ring-2 ring-ocean-500'
              )}
              onDragOver={(e) => {
                if ([...e.dataTransfer.types].includes('Files')) {
                  e.preventDefault()
                  setDragging(true)
                }
              }}
              onDragLeave={(e) => e.currentTarget === e.target && setDragging(false)}
              onDrop={(e) => {
                e.preventDefault()
                setDragging(false)
                void addFiles([...e.dataTransfer.files])
              }}
              onSubmit={(e) => {
                e.preventDefault()
                void start()
              }}
            >
              {(attachments.length > 0 || reading > 0) && (
                <div className="flex flex-wrap gap-2 px-2 pt-1 pb-2" aria-label="Attachments">
                  {attachments.map((a) => (
                    <div key={a.id} className="flex max-w-[210px] items-center gap-2 rounded-xl bg-sand-100 py-1 pr-1.5 pl-1">
                      {a.thumb ? (
                        <img src={a.thumb} alt="" className="size-9 rounded-lg object-cover" />
                      ) : (
                        <span className="flex size-9 items-center justify-center rounded-lg bg-sand-200 text-ink-500">
                          <FileText className="size-4" />
                        </span>
                      )}
                      <span className="min-w-0 truncate text-xs font-medium text-ink-800">{a.name}</span>
                      <button
                        type="button"
                        aria-label={`Remove ${a.name}`}
                        onClick={() => setAttachments((list) => list.filter((x) => x.id !== a.id))}
                        className="rounded-full p-1 text-ink-400 hover:bg-sand-200 hover:text-ink-900"
                      >
                        <X className="size-3.5" />
                      </button>
                    </div>
                  ))}
                  {reading > 0 && (
                    <div className="flex items-center gap-2 rounded-xl bg-sand-100 px-3 py-2 text-xs text-ink-500">
                      <Loader2 className="size-3.5 animate-spin" /> Reading {reading} file{reading === 1 ? '' : 's'}…
                    </div>
                  )}
                </div>
              )}
              {attachError && <p className="px-3 pt-1 text-xs text-coral-600">{attachError}</p>}
              <textarea
                ref={input}
                value={text}
                onChange={(e) => setText(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter' && !e.shiftKey && !e.nativeEvent.isComposing) {
                    e.preventDefault()
                    void start()
                  }
                }}
                rows={3}
                placeholder="e.g. 5 days in Kerala in December with my parents, relaxed pace, around ₹1.5 lakh…"
                className="w-full resize-none bg-transparent px-3 pt-2 text-[18px] leading-relaxed placeholder:text-ink-300 focus:outline-none"
              />
              <div className="flex items-center justify-between gap-2 px-2 pt-1">
                <div className="flex min-w-0 items-center gap-1">
                  <input
                    ref={fileRef}
                    type="file"
                    multiple
                    accept={ACCEPT}
                    aria-label="Attach files"
                    className="hidden"
                    onChange={(e) => {
                      void addFiles([...(e.target.files ?? [])])
                      e.target.value = ''
                    }}
                  />
                  <Tip content="Attach a PDF, screenshot or document">
                    <button
                      type="button"
                      aria-label="Attach"
                      onClick={() => fileRef.current?.click()}
                      className="flex size-9 shrink-0 items-center justify-center rounded-full text-ink-500 transition hover:bg-sand-200 hover:text-ink-900"
                    >
                      <Paperclip className="size-[18px]" />
                    </button>
                  </Tip>
                  <Tip content="Model used by the assistant">
                    <select
                      aria-label="Model"
                      value={settings?.llmModel ?? ''}
                      onFocus={ensureModelsLoaded}
                      onMouseDown={ensureModelsLoaded}
                      onChange={(e) => void useSettings.getState().update({ llmModel: e.target.value })}
                      className="min-w-0 max-w-[260px] truncate rounded-full bg-transparent px-2.5 py-1.5 font-mono text-xs text-ink-600 transition hover:bg-sand-100 focus:outline-none"
                    >
                      {!settings?.llmModel && <option value="">No model set</option>}
                      {settings?.llmModel && !models.some((m) => m.id === settings.llmModel) && <option value={settings.llmModel}>{settings.llmModel}</option>}
                      {models.map((m) => (
                        <option key={m.id} value={m.id}>
                          {m.id}
                        </option>
                      ))}
                    </select>
                  </Tip>
                </div>
                <div className="flex shrink-0 items-center gap-3">
                  <span className="hidden text-xs text-ink-400 sm:inline">Press Enter to start</span>
                  <button
                    type="submit"
                    disabled={!canStart}
                    className="flex h-10 items-center gap-2 rounded-full bg-ink-900 pr-3 pl-5 text-sm font-semibold text-white transition hover:bg-ink-700 disabled:bg-sand-200 disabled:text-ink-300"
                  >
                    Start planning <ArrowUp className="size-4 rotate-45" />
                  </button>
                </div>
              </div>
            </form>

            <div className="animate-rise mt-5 flex flex-wrap justify-center gap-2 [animation-delay:160ms]">
              {EXAMPLES.map((ex) => (
                <button
                  key={ex}
                  onClick={() => {
                    setText(ex)
                    input.current?.focus()
                  }}
                  className="rounded-full border border-sand-300 bg-white/80 px-3.5 py-1.5 text-[13px] text-ink-700 shadow-card transition hover:-translate-y-px hover:border-ink-900"
                >
                  {ex}
                </button>
              ))}
            </div>

            {trips && trips.length > 0 && (
              <section className="animate-rise mt-16 [animation-delay:240ms]">
                <h2 className="mb-3 text-sm font-semibold text-ink-500">Continue planning</h2>
                <div className="grid grid-cols-2 gap-3">
                  {trips.slice(0, 6).map((trip) => (
                    <div
                      key={trip.id}
                      onClick={() => navigate(`/trip/${trip.id}`)}
                      className="group flex cursor-pointer items-center gap-3 rounded-2xl border border-sand-200 bg-white/80 p-3 shadow-card transition hover:-translate-y-px hover:shadow-lift"
                    >
                      <span className={`flex size-11 shrink-0 items-center justify-center rounded-xl bg-gradient-to-br ${tint(trip.id)} font-display text-lg font-bold text-white`}>
                        {(trip.destinations[0] ?? trip.name).charAt(0).toUpperCase()}
                      </span>
                      <span className="min-w-0 flex-1">
                        <CardTitle onOpen={() => navigate(`/trip/${trip.id}`)} className="block w-full truncate text-sm font-semibold text-ink-900">
                          {trip.name}
                        </CardTitle>
                        <span className="block truncate text-xs text-ink-500">
                          {[trip.destinations.join(' · '), trip.startDate ? formatDateRange(trip.startDate, trip.endDate) : ''].filter(Boolean).join(' · ') || 'Just started'}
                        </span>
                      </span>
                      <button
                        aria-label="Delete trip"
                        className="rounded-md p-1.5 text-ink-300 opacity-0 transition group-hover:opacity-100 focus-visible:opacity-100 hover:bg-sand-200 hover:text-coral-600"
                        onClick={(e) => {
                          e.stopPropagation()
                          void remove(trip)
                        }}
                      >
                        <Trash2 className="size-4" />
                      </button>
                    </div>
                  ))}
                </div>
              </section>
            )}

            <div className="mt-auto pt-12 text-center">
              <button onClick={onManual} className="inline-flex items-center gap-1.5 text-sm text-ink-500 transition hover:text-ink-900">
                <PenLine className="size-3.5" /> Prefer forms? Plan manually
              </button>
            </div>
          </div>
        </main>
      </div>
    </div>
  )
}
