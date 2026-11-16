import { AlertTriangle, CheckCircle2, CircleDashed } from 'lucide-react'
import { formatMoney, KINDS, nightsBetween, optionTotal, travellerCount } from '@shared/domain'
import type { ItemKind } from '@shared/types'
import { useTrip, useUi } from '@/lib/store'
import { KIND_STYLE, KindIcon } from '@/components/kind'
import { Card } from '@/components/ui'
import { cn } from '@/lib/utils'

const BAR: Record<ItemKind, string> = { transport: 'bg-sky-500', stay: 'bg-ocean-500', activity: 'bg-coral-500' }

export default function BudgetPage() {
  const { trip, items, options } = useTrip()
  const { editOption } = useUi()
  if (!trip) return null

  const rows = items.map((item) => {
    const its = options.filter((o) => o.itemId === item.id && o.status !== 'rejected')
    const chosen = its.find((o) => o.selected) ?? its.find((o) => o.status === 'booked')
    const totals = its.map((o) => optionTotal(o, trip)).filter((v): v is number => v != null)
    return {
      item,
      chosen,
      chosenTotal: chosen ? optionTotal(chosen, trip) ?? 0 : null,
      low: totals.length ? Math.min(...totals) : null,
      high: totals.length ? Math.max(...totals) : null
    }
  })

  const committed = rows.reduce((s, r) => s + (r.chosenTotal ?? 0), 0)
  const projectedLow = rows.reduce((s, r) => s + (r.chosenTotal ?? r.low ?? 0), 0)
  const projectedHigh = rows.reduce((s, r) => s + (r.chosenTotal ?? r.high ?? 0), 0)
  const byKind = KINDS.map((k) => ({
    ...k,
    total: rows.filter((r) => r.item.kind === k.key).reduce((s, r) => s + (r.chosenTotal ?? 0), 0)
  }))
  const people = travellerCount(trip)
  const days = Math.max(1, (nightsBetween(trip.startDate, trip.endDate) ?? 0) + 1)
  const foreign = options.filter((o) => (o.selected || o.status === 'booked') && o.currency !== trip.currency)
  const over = trip.budget != null && committed > trip.budget

  const stat = (label: string, value: string, sub?: string, tone?: string) => (
    <Card className="p-5">
      <p className="text-xs font-medium tracking-wide text-ink-400 uppercase">{label}</p>
      <p className={cn('mt-1 font-display text-3xl font-semibold tabular-nums', tone)}>{value}</p>
      {sub && <p className="mt-0.5 text-xs text-ink-500">{sub}</p>}
    </Card>
  )

  return (
    <div className="mx-auto max-w-5xl px-8 py-8">
      <div className="grid grid-cols-4 gap-4">
        {stat('Package total', formatMoney(committed, trip.currency), `${rows.filter((r) => r.chosen).length}/${rows.length} needs chosen`)}
        {stat(
          over ? 'Over budget' : 'Remaining',
          trip.budget == null ? '—' : formatMoney(Math.abs(trip.budget - committed), trip.currency),
          trip.budget == null ? 'Set a budget in trip details' : `of ${formatMoney(trip.budget, trip.currency)}`,
          over ? 'text-coral-600' : 'text-ocean-700'
        )}
        {stat('Per person', formatMoney(committed / people, trip.currency), `${people} traveller${people === 1 ? '' : 's'}`)}
        {stat('Per day', formatMoney(committed / days, trip.currency), `${days} day${days === 1 ? '' : 's'}`)}
      </div>

      {foreign.length > 0 && (
        <div className="mt-4 flex items-center gap-2 rounded-xl border border-sun-100 bg-sun-50 px-4 py-2.5 text-sm text-sun-600">
          <AlertTriangle className="size-4" />
          {foreign.length} chosen option{foreign.length === 1 ? ' is' : 's are'} priced in another currency and summed as-is:{' '}
          {foreign.map((o) => o.title).join(', ')}
        </div>
      )}

      <Card className="mt-6 p-6">
        <div className="flex items-baseline justify-between">
          <h3 className="font-semibold">Where the money goes</h3>
          {projectedLow !== committed && (
            <p className="text-sm text-ink-500">
              Projected with undecided items:{' '}
              <span className="font-semibold text-ink-900">
                {formatMoney(projectedLow, trip.currency)} – {formatMoney(projectedHigh, trip.currency)}
              </span>
            </p>
          )}
        </div>
        <div className="relative mt-4 flex h-4 overflow-hidden rounded-full bg-sand-200">
          {byKind.map((k) =>
            k.total > 0 ? (
              <span
                key={k.key}
                className={cn('h-full transition-all', BAR[k.key])}
                style={{ width: `${(k.total / Math.max(committed, trip.budget ?? 0, 1)) * 100}%` }}
              />
            ) : null
          )}
        </div>
        <div className="mt-3 flex gap-6 text-sm">
          {byKind.map((k) => (
            <span key={k.key} className="flex items-center gap-2">
              <span className={cn('size-2.5 rounded-full', BAR[k.key])} />
              {k.plural}
              <span className="font-semibold tabular-nums">{formatMoney(k.total, trip.currency)}</span>
            </span>
          ))}
        </div>
      </Card>

      <Card className="mt-6 overflow-hidden">
        <table className="w-full text-sm">
          <thead className="bg-sand-100/60 text-left text-xs tracking-wide text-ink-400 uppercase">
            <tr>
              <th className="px-5 py-3 font-medium">Need</th>
              <th className="px-5 py-3 font-medium">Choice</th>
              <th className="px-5 py-3 text-right font-medium">Cost</th>
            </tr>
          </thead>
          <tbody>
            {rows.map((r) => (
              <tr key={r.item.id} className="border-t border-sand-200">
                <td className="px-5 py-3">
                  <span className="flex items-center gap-2.5">
                    <KindIcon kind={r.item.kind} />
                    <span>
                      <span className="block font-medium text-ink-900">{r.item.title}</span>
                      <span className="text-xs text-ink-400">{KIND_STYLE[r.item.kind].label}</span>
                    </span>
                  </span>
                </td>
                <td className="px-5 py-3">
                  {r.chosen ? (
                    <button className="flex items-center gap-1.5 text-ocean-700 hover:underline" onClick={() => editOption(r.chosen!.id)}>
                      <CheckCircle2 className="size-4" />
                      {r.chosen.title}
                      {r.chosen.status === 'booked' && <span className="text-xs text-ink-400">(booked)</span>}
                    </button>
                  ) : (
                    <span className="flex items-center gap-1.5 text-ink-400">
                      <CircleDashed className="size-4" /> Not decided
                    </span>
                  )}
                </td>
                <td className="px-5 py-3 text-right tabular-nums">
                  {r.chosen ? (
                    <span className="font-semibold">{formatMoney(r.chosenTotal, r.chosen.currency)}</span>
                  ) : r.low != null ? (
                    <span className="text-ink-500">
                      {formatMoney(r.low, trip.currency)}
                      {r.high !== r.low && <> – {formatMoney(r.high, trip.currency)}</>}
                    </span>
                  ) : (
                    <span className="text-ink-300">—</span>
                  )}
                </td>
              </tr>
            ))}
            {rows.length === 0 && (
              <tr>
                <td colSpan={3} className="px-5 py-10 text-center text-ink-400">
                  Nothing planned yet.
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </Card>
    </div>
  )
}
