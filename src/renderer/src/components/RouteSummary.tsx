import { useState } from 'react'
import { AlertTriangle, ArrowDown, MapPin, Pencil, Plus } from 'lucide-react'
import { formatDay } from '@shared/itinerary'
import { planIssues, sortedStops, stopNights } from '@shared/route'
import type { Stop } from '@shared/types'
import { useTrip } from '@/lib/store'
import { StopDialog } from './StopDialog'
import { Button, Card } from './ui'

/** Classic-view list of the trip's stops with the plan checks underneath. */
export function RouteSummary() {
  const { trip, items, options } = useTrip()
  const [dialog, setDialog] = useState<{ stop?: Stop } | null>(null)
  if (!trip) return null
  const stops = sortedStops(trip)
  const issues = planIssues(trip, items, options)

  return (
    <Card className="mt-6 p-5">
      <div className="flex items-center justify-between">
        <h3 className="flex items-center gap-2 font-display text-xl font-semibold">
          <MapPin className="size-5 text-ink-400" /> Route &amp; stays
        </h3>
        <Button variant="ghost" size="sm" onClick={() => setDialog({})}>
          <Plus /> Add stop
        </Button>
      </div>
      {stops.length === 0 ? (
        <p className="mt-2 text-sm text-ink-500">No stops yet. Add a stop for each place you will sleep, with its dates, then add the stay and the transfer between stops.</p>
      ) : (
        <ol className="mt-3 space-y-1">
          {stops.map((s, i) => {
            const n = stopNights(s)
            return (
              <li key={s.id}>
                {i > 0 && (
                  <div className="ml-3 flex items-center gap-2 py-0.5 text-xs text-ink-400">
                    <ArrowDown className="size-3.5" /> transfer
                  </div>
                )}
                <div className="flex items-center gap-3 rounded-xl bg-sand-100 px-3 py-2">
                  <span className="flex size-6 items-center justify-center rounded-full bg-ink-900 text-xs font-semibold text-white">{i + 1}</span>
                  <span className="min-w-0 flex-1">
                    <span className="block truncate font-medium text-ink-900">{s.name}</span>
                    <span className="block text-xs text-ink-500">
                      {s.startDate ? formatDay(s.startDate) : '?'} → {s.endDate ? formatDay(s.endDate) : '?'}
                      {n != null && ` · ${n} night${n === 1 ? '' : 's'}`}
                    </span>
                  </span>
                  <Button variant="ghost" size="icon-sm" aria-label={`Edit ${s.name}`} onClick={() => setDialog({ stop: s })}>
                    <Pencil />
                  </Button>
                </div>
              </li>
            )
          })}
        </ol>
      )}
      {issues.length > 0 && (
        <ul className="mt-4 space-y-1 rounded-xl bg-sun-50 p-3 text-sm text-ink-800">
          {issues.map((i) => (
            <li key={i.id} className="flex items-start gap-2">
              <AlertTriangle className="mt-0.5 size-3.5 shrink-0 text-sun-600" /> {i.text}
            </li>
          ))}
        </ul>
      )}
      <StopDialog open={!!dialog} onOpenChange={(o) => !o && setDialog(null)} tripId={trip.id} stops={trip.stops} stop={dialog?.stop} tripEnd={trip.endDate} />
    </Card>
  )
}
