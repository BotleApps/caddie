import { useMemo } from 'react'
import { MapPin, Ticket, RefreshCw, Sparkles } from 'lucide-react'
import { prepareSignature } from '@shared/package'
import { useMode } from '@/lib/settings'
import { useTrip, useUi } from '@/lib/store'
import { StaleBanner, timeAgo } from './TripSummary'

const GENERATE_PROMPT = 'Find passes and savings for this trip.'

export function TripPasses() {
  const { trip, items, options } = useTrip()
  const { askAssistant } = useUi()
  const { ai } = useMode()

  const stale = useMemo(() => {
    if (!trip || trip.passes.length === 0 || !trip.passesSig) return false
    return prepareSignature(trip, items, options) !== trip.passesSig
  }, [trip, items, options])

  if (!trip) return null
  const passes = trip.passes

  if (passes.length === 0) {
    return (
      <div className="animate-rise rounded-2xl bg-white px-5 py-5 shadow-card ring-1 ring-sand-200" aria-label="Passes and savings">
        <div className="flex items-start gap-3">
          <span className="flex size-10 shrink-0 items-center justify-center rounded-xl bg-ocean-50 text-ocean-600">
            <Ticket className="size-5" />
          </span>
          <div className="min-w-0 flex-1">
            <h2 className="font-display text-lg font-bold tracking-tight text-ink-900">Passes & savings</h2>
            <p className="mt-0.5 text-sm text-ink-500">City passes, day passes, and family or senior discounts for where you're going. {ai ? "I'll look them up from your stops, activities and who's travelling." : 'Turn on the AI assistant to find them.'}</p>
            {ai && (
              <button
                onClick={() => askAssistant(GENERATE_PROMPT)}
                className="mt-3 inline-flex items-center gap-1.5 rounded-full bg-ink-900 px-3.5 py-1.5 text-sm font-semibold text-white transition hover:-translate-y-px"
              >
                <Sparkles className="size-3.5" /> Find passes
              </button>
            )}
          </div>
        </div>
      </div>
    )
  }

  return (
    <div className="animate-rise rounded-2xl bg-white px-5 py-5 shadow-card ring-1 ring-sand-200" aria-label="Passes and savings">
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <h2 className="flex items-center gap-2 font-display text-lg font-bold tracking-tight text-ink-900">
            <Ticket className="size-5 text-ocean-600" /> Passes & savings
          </h2>
          {trip.passesAt && <p className="mt-0.5 text-xs text-ink-400">{timeAgo(trip.passesAt)}</p>}
        </div>
        {ai && (
          <button
            onClick={() => askAssistant(GENERATE_PROMPT)}
            className="inline-flex shrink-0 items-center gap-1.5 rounded-full bg-sand-100 px-3 py-1.5 text-xs font-semibold text-ink-700 transition hover:bg-sand-200"
          >
            <RefreshCw className="size-3.5" /> Regenerate
          </button>
        )}
      </div>

      {stale && ai && <StaleBanner onRegenerate={() => askAssistant(GENERATE_PROMPT)} />}

      <ul className="mt-4 space-y-3">
        {passes.map((p, i) => (
          <li key={i} className="rounded-xl bg-sand-50 px-4 py-3 ring-1 ring-sand-200">
            <div className="flex flex-wrap items-baseline justify-between gap-x-3 gap-y-1">
              <h3 className="font-semibold text-ink-900">{p.name}</h3>
              {p.cost && <span className="text-sm font-medium text-ocean-700">{p.cost}</span>}
            </div>
            {p.covers && <p className="mt-1 text-sm text-ink-800">{p.covers}</p>}
            {p.worthFor && (
              <p className="mt-1.5 text-xs text-ink-600">
                <span className="font-semibold text-ink-700">Worth it for: </span>
                {p.worthFor}
              </p>
            )}
            <div className="mt-1.5 flex flex-wrap gap-x-4 gap-y-1 text-xs text-ink-400">
              {p.where && (
                <span className="flex items-center gap-1">
                  <MapPin className="size-3" /> {p.where}
                </span>
              )}
              {p.validity && <span>{p.validity}</span>}
            </div>
          </li>
        ))}
      </ul>
    </div>
  )
}
