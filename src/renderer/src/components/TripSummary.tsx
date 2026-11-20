import { useMemo } from 'react'
import { AlertTriangle, RefreshCw, Sparkles, Sun } from 'lucide-react'
import { prepareSignature } from '@shared/package'
import { useMode } from '@/lib/settings'
import { useTrip, useUi } from '@/lib/store'

const GENERATE_PROMPT = 'Write the trip summary.'

export function timeAgo(iso: string | null): string {
  if (!iso) return ''
  const d = new Date(iso)
  if (Number.isNaN(d.getTime())) return ''
  return `Updated ${d.toLocaleDateString('en-GB', { day: 'numeric', month: 'short' })} ${d.toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit' })}`
}

/** A strip shown when a generated section was built from a different set of legs than the plan now has. */
export function StaleBanner({ onRegenerate }: { onRegenerate: () => void }) {
  return (
    <div className="mt-3 flex items-center gap-2 rounded-xl bg-sun-50 px-3.5 py-2 text-sm text-sun-700 ring-1 ring-sun-100">
      <AlertTriangle className="size-4 shrink-0" />
      <span className="min-w-0 flex-1">The plan changed since this was written.</span>
      <button onClick={onRegenerate} className="shrink-0 rounded-full bg-white px-2.5 py-1 text-xs font-semibold text-ink-900 shadow-card transition hover:-translate-y-px">
        Regenerate
      </button>
    </div>
  )
}

export function TripSummary() {
  const { trip, items, options } = useTrip()
  const { askAssistant } = useUi()
  const { ai } = useMode()

  const stale = useMemo(() => {
    if (!trip || !trip.summary || !trip.summarySig) return false
    return prepareSignature(trip, items, options) !== trip.summarySig
  }, [trip, items, options])

  if (!trip) return null

  // Split into paragraphs; render "- " lines as bullets within a block.
  const blocks = trip.summary
    .split(/\n{2,}/)
    .map((b) => b.trim())
    .filter(Boolean)

  if (!trip.summary) {
    return (
      <div className="animate-rise rounded-2xl bg-white px-5 py-5 shadow-card ring-1 ring-sand-200" aria-label="Trip summary">
        <div className="flex items-start gap-3">
          <span className="flex size-10 shrink-0 items-center justify-center rounded-xl bg-coral-50 text-coral-600">
            <Sun className="size-5" />
          </span>
          <div className="min-w-0 flex-1">
            <h2 className="font-display text-lg font-bold tracking-tight text-ink-900">Trip summary</h2>
            <p className="mt-0.5 text-sm text-ink-500">An overview of your trip — what it's like, what to note, what not to miss, and the places you're heading to. {ai ? 'Built from your shortlisted and chosen legs.' : 'Turn on the AI assistant to generate it.'}</p>
            {ai && (
              <button
                onClick={() => askAssistant(GENERATE_PROMPT)}
                className="mt-3 inline-flex items-center gap-1.5 rounded-full bg-ink-900 px-3.5 py-1.5 text-sm font-semibold text-white transition hover:-translate-y-px"
              >
                <Sparkles className="size-3.5" /> Generate summary
              </button>
            )}
          </div>
        </div>
      </div>
    )
  }

  return (
    <div className="animate-rise rounded-2xl bg-white px-5 py-5 shadow-card ring-1 ring-sand-200" aria-label="Trip summary">
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <h2 className="flex items-center gap-2 font-display text-lg font-bold tracking-tight text-ink-900">
            <Sun className="size-5 text-coral-500" /> Trip summary
          </h2>
          {trip.summaryAt && <p className="mt-0.5 text-xs text-ink-400">{timeAgo(trip.summaryAt)}</p>}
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

      <div className="mt-4 space-y-3 text-sm leading-relaxed text-ink-800">
        {blocks.map((block, i) => {
          const lines = block.split('\n').map((l) => l.trim()).filter(Boolean)
          const bullets = lines.every((l) => l.startsWith('- ') || l.startsWith('• '))
          if (bullets)
            return (
              <ul key={i} className="space-y-1">
                {lines.map((l, j) => (
                  <li key={j} className="flex gap-2">
                    <span className="text-coral-500">•</span>
                    <span>{l.replace(/^[-•]\s*/, '')}</span>
                  </li>
                ))}
              </ul>
            )
          return (
            <p key={i}>
              {lines.map((l, j) => (
                <span key={j}>
                  {l.replace(/^[-•]\s*/, '')}
                  {j < lines.length - 1 && <br />}
                </span>
              ))}
            </p>
          )
        })}
      </div>
    </div>
  )
}
