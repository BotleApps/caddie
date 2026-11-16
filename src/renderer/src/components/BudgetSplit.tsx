import { useMemo } from 'react'
import { Pencil, PiggyBank } from 'lucide-react'
import { formatCompact, formatRange, rangeState } from '@shared/domain'
import { summarizePackage } from '@shared/package'
import type { ItemKind } from '@shared/types'
import { useTrip, useUi } from '@/lib/store'
import { cn } from '@/lib/utils'
import { Button } from './ui'
import { KindIcon } from './kind'

const LABEL: Record<ItemKind, string> = { transport: 'Travel', stay: 'Stay', activity: 'Activities' }

/** Where the budget is set aside, and how much of each part is already chosen. Nudges to set it when missing. */
export function BudgetSplit() {
  const { trip, items, options } = useTrip()
  const openBudgetDialog = useUi((s) => s.openBudgetDialog)
  const spent = useMemo(() => {
    const out: Record<ItemKind, number> = { transport: 0, stay: 0, activity: 0 }
    if (trip) for (const s of summarizePackage(trip, items, options).sections) out[s.kind] = s.total
    return out
  }, [trip, items, options])
  if (!trip) return null

  if (!trip.budgetPlan) {
    return (
      <div className="flex flex-wrap items-center gap-3 rounded-2xl border border-dashed border-sun-400/60 bg-sun-50/60 px-4 py-3">
        <PiggyBank className="size-5 shrink-0 text-sun-600" />
        <div className="min-w-0 flex-1">
          <p className="text-sm font-semibold text-ink-900">Set the budget aside first</p>
          <p className="text-xs text-ink-600">Give travel, stays and activities their own range, so finding options stays within what you want to spend.</p>
        </div>
        <Button variant="primary" size="sm" onClick={() => openBudgetDialog()}>
          Set budget split
        </Button>
      </div>
    )
  }

  const plan = trip.budgetPlan
  return (
    <section className="rounded-2xl bg-white px-4 py-3.5 shadow-card ring-1 ring-sand-200" aria-label="Budget split">
      <div className="flex items-center gap-2">
        <PiggyBank className="size-4 text-ocean-600" />
        <h3 className="text-sm font-semibold text-ink-900">Budget split</h3>
        <span className="text-xs text-ink-400">Food and shopping are planned separately</span>
        <Button variant="ghost" size="sm" className="ml-auto h-7 text-xs" onClick={() => openBudgetDialog()}>
          <Pencil /> Edit
        </Button>
      </div>
      <div className="mt-3 grid gap-4 sm:grid-cols-3">
        {(['transport', 'stay', 'activity'] as const).map((kind) => {
          const range = plan[kind]
          const state = rangeState(spent[kind], range)
          return (
            <div key={kind}>
              <div className="flex items-center gap-2">
                <KindIcon kind={kind} className="size-6 rounded-md" />
                <span className="text-sm font-medium text-ink-900">{LABEL[kind]}</span>
              </div>
              <p className="mt-1 text-xs font-medium whitespace-nowrap text-ink-600 tabular-nums">{formatRange(range, trip.currency)}</p>
              <div className="relative mt-2 h-1.5 rounded-full bg-sand-200" role="img" aria-label={`${LABEL[kind]}: ${formatCompact(spent[kind], trip.currency)} chosen of ${formatRange(range, trip.currency)}`}>
                <div className="absolute inset-y-0 rounded-full bg-ocean-100" style={{ left: `${(range.min / range.max) * 100}%`, right: 0 }} />
                <div
                  className={cn('absolute inset-y-0 left-0 rounded-full', state === 'over' ? 'bg-coral-500' : 'bg-ocean-500')}
                  style={{ width: `${Math.min(100, (spent[kind] / range.max) * 100)}%` }}
                />
              </div>
              <p className={cn('mt-1 text-[11px] whitespace-nowrap tabular-nums', state === 'over' ? 'text-coral-600' : 'text-ink-400')}>
                {spent[kind] > 0 ? `${formatCompact(spent[kind], trip.currency)} chosen${state === 'over' ? ' \u00b7 over' : ''}` : 'Nothing chosen yet'}
              </p>
            </div>
          )
        })}
      </div>
    </section>
  )
}
