import { useMemo } from 'react'
import { MapPin, Ticket, RefreshCw, Sparkles, Tag } from 'lucide-react'
import { prepareSignature } from '@shared/package'
import type { ItemKind, TripOption } from '@shared/types'
import { useMode } from '@/lib/settings'
import { useTrip, useUi } from '@/lib/store'
import { KindIcon } from './kind'
import { StaleBanner, timeAgo } from './TripSummary'
import { cn } from '@/lib/utils'

const GENERATE_PROMPT = 'Find passes and savings for this trip.'

const KIND_LABEL: Record<ItemKind, string> = { transport: 'Travel', stay: 'Stays', activity: 'Activities' }
const KIND_ORDER: ItemKind[] = ['transport', 'stay', 'activity']

/** A deal found on one option, carried with its option so we can show where it came from. */
interface OptionDeal {
  kind: ItemKind
  option: TripOption
  deal: string
}

export function TripPasses() {
  const { trip, items, options } = useTrip()
  const { askAssistant, editOption } = useUi()
  const { ai } = useMode()

  const stale = useMemo(() => {
    if (!trip || trip.passes.length === 0 || !trip.passesSig) return false
    return prepareSignature(trip, items, options) !== trip.passesSig
  }, [trip, items, options])

  // Per-option deals captured during research, grouped by the kind of need they belong to.
  const dealsByKind = useMemo(() => {
    const kindOf = new Map(items.map((i) => [i.id, i.kind]))
    const out: Record<ItemKind, OptionDeal[]> = { transport: [], stay: [], activity: [] }
    for (const o of options) {
      if (o.status === 'rejected' || !o.deals?.length) continue
      const kind = kindOf.get(o.itemId)
      if (!kind) continue
      for (const deal of o.deals) out[kind].push({ kind, option: o, deal })
    }
    return out
  }, [items, options])
  const dealCount = KIND_ORDER.reduce((n, k) => n + dealsByKind[k].length, 0)

  if (!trip) return null
  const passes = trip.passes
  const nothing = passes.length === 0 && dealCount === 0

  const header = (
    <div className="flex items-start justify-between gap-3">
      <div className="min-w-0">
        <h2 className="flex items-center gap-2 font-display text-lg font-bold tracking-tight text-ink-900">
          <Ticket className="size-5 text-ocean-600" /> Offers &amp; savings
        </h2>
        <p className="mt-0.5 text-xs text-ink-400">
          {dealCount > 0 && `${dealCount} deal${dealCount === 1 ? '' : 's'} on your options`}
          {dealCount > 0 && passes.length > 0 && ' · '}
          {passes.length > 0 && `${passes.length} pass${passes.length === 1 ? '' : 'es'}`}
          {trip.passesAt ? `${dealCount || passes.length ? ' · ' : ''}${timeAgo(trip.passesAt)}` : ''}
        </p>
      </div>
      {ai && (
        <button
          onClick={() => askAssistant(GENERATE_PROMPT)}
          className="inline-flex shrink-0 items-center gap-1.5 rounded-full bg-sand-100 px-3 py-1.5 text-xs font-semibold text-ink-700 transition hover:bg-sand-200"
        >
          {passes.length ? <RefreshCw className="size-3.5" /> : <Sparkles className="size-3.5" />} {passes.length ? 'Refresh passes' : 'Find passes'}
        </button>
      )}
    </div>
  )

  if (nothing) {
    return (
      <div className="animate-rise rounded-2xl bg-white px-5 py-5 shadow-card ring-1 ring-sand-200" aria-label="Offers and savings">
        <div className="flex items-start gap-3">
          <span className="flex size-10 shrink-0 items-center justify-center rounded-xl bg-ocean-50 text-ocean-600">
            <Ticket className="size-5" />
          </span>
          <div className="min-w-0 flex-1">
            <h2 className="font-display text-lg font-bold tracking-tight text-ink-900">Offers &amp; savings</h2>
            <p className="mt-0.5 text-sm text-ink-500">
              Deals spotted on your travel, stays and activities while researching, plus city passes and family or senior discounts for where you're going.{' '}
              {ai ? "I'll gather them from your plan and who's travelling." : 'Turn on the AI assistant to find them.'}
            </p>
            {ai && (
              <button
                onClick={() => askAssistant(GENERATE_PROMPT)}
                className="mt-3 inline-flex items-center gap-1.5 rounded-full bg-ink-900 px-3.5 py-1.5 text-sm font-semibold text-white transition hover:-translate-y-px"
              >
                <Sparkles className="size-3.5" /> Find offers
              </button>
            )}
          </div>
        </div>
      </div>
    )
  }

  return (
    <div className="animate-rise space-y-6">
      <div className="rounded-2xl bg-white px-5 py-5 shadow-card ring-1 ring-sand-200" aria-label="Offers and savings">
        {header}
        {stale && ai && <StaleBanner onRegenerate={() => askAssistant(GENERATE_PROMPT)} />}

        {/* Deals on specific options, grouped per leg kind */}
        {dealCount > 0 && (
          <div className="mt-4 space-y-5">
            {KIND_ORDER.filter((k) => dealsByKind[k].length > 0).map((kind) => (
              <section key={kind}>
                <div className="flex items-center gap-2">
                  <KindIcon kind={kind} className="size-6 rounded-lg" />
                  <h3 className="text-sm font-semibold text-ink-900">{KIND_LABEL[kind]}</h3>
                  <span className="text-xs text-ink-400">
                    {dealsByKind[kind].length} offer{dealsByKind[kind].length === 1 ? '' : 's'}
                  </span>
                </div>
                <ul className="mt-2 space-y-2">
                  {dealsByKind[kind].map(({ option, deal }, i) => (
                    <li key={`${option.id}-${i}`}>
                      <button
                        onClick={() => editOption(option.id)}
                        className={cn('flex w-full items-start gap-3 rounded-xl px-3 py-2.5 text-left ring-1 transition hover:-translate-y-px', 'bg-sun-50/60 ring-sun-100 hover:ring-sun-400/50')}
                      >
                        <Tag className="mt-0.5 size-4 shrink-0 text-sun-600" />
                        <span className="min-w-0 flex-1">
                          <span className="block text-sm text-ink-900">{deal}</span>
                          <span className="mt-0.5 block truncate text-xs text-ink-400">{option.title}</span>
                        </span>
                      </button>
                    </li>
                  ))}
                </ul>
              </section>
            ))}
          </div>
        )}
      </div>

      {/* Trip-wide passes */}
      {passes.length > 0 && (
        <div className="rounded-2xl bg-white px-5 py-5 shadow-card ring-1 ring-sand-200" aria-label="Passes">
          <h3 className="flex items-center gap-2 font-display text-base font-bold tracking-tight text-ink-900">
            <Ticket className="size-4 text-ocean-600" /> Passes for the destination
          </h3>
          <ul className="mt-3 grid gap-3 @2xl:grid-cols-2">
            {passes.map((p, i) => (
              <li key={i} className="rounded-xl bg-sand-50 px-4 py-3 ring-1 ring-sand-200">
                <div className="flex flex-wrap items-baseline justify-between gap-x-3 gap-y-1">
                  <h4 className="font-semibold text-ink-900">{p.name}</h4>
                  {p.cost && <span className="rounded-full bg-ocean-100 px-2 py-0.5 text-xs font-semibold text-ocean-700">{p.cost}</span>}
                </div>
                {p.covers && <p className="mt-1 text-sm text-ink-800">{p.covers}</p>}
                {p.worthFor && (
                  <p className="mt-1.5 text-xs text-ink-600">
                    <span className="font-semibold text-ink-700">Worth it for: </span>
                    {p.worthFor}
                  </p>
                )}
                {(p.where || p.validity) && (
                  <div className="mt-1.5 flex flex-wrap gap-x-4 gap-y-1 text-xs text-ink-400">
                    {p.where && (
                      <span className="flex items-center gap-1">
                        <MapPin className="size-3" /> {p.where}
                      </span>
                    )}
                    {p.validity && <span>{p.validity}</span>}
                  </div>
                )}
              </li>
            ))}
          </ul>
        </div>
      )}
    </div>
  )
}
