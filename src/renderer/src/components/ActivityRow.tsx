import { useState, type ReactNode } from 'react'
import { Link } from 'react-router-dom'
import { ChevronRight, Compass, Landmark, Leaf, Mountain, Shirt, ShoppingBag, Ticket, Utensils, Waves, type LucideIcon } from 'lucide-react'
import { formatMoney, optionTotal } from '@shared/domain'
import type { DayEvent } from '@shared/itinerary'
import { mealLabel, mealOf, mealTiming } from '@shared/meals'
import { clashFor } from '@shared/overlap'
import type { Trip, TripOption } from '@shared/types'
import { useTrip, useUi } from '@/lib/store'
import { cn } from '@/lib/utils'
import { Button, Input } from './ui'
import { KindIcon } from './kind'
import { BookingControl } from './BookingControl'

const CATEGORIES: [RegExp, LucideIcon][] = [
  [/snorkel|dive|beach|sea|boat|sail|surf|swim|ferry|cruise|kayak|lagoon|reef/i, Waves],
  [/hike|trek|mountain|peak|climb|trail|waterfall|volcano|canyon|park/i, Mountain],
  [/food|dinner|lunch|breakfast|cook|restaurant|market|cafe|caf|tasting|brunch|meal/i, Utensils],
  [/spa|massage|yoga|wellness|hot spring|onsen/i, Leaf],
  [/show|concert|theatre|theater|cinema|movie|ticket|festival|performance/i, Ticket],
  [/shop|mall|souvenir/i, ShoppingBag],
  [/museum|temple|church|fort|palace|monument|heritage|castle|tour|cathedral|gallery|ruin/i, Landmark]
]

/** Picks a category icon from the activity's name, location or provider. */
export function activityIcon(o: TripOption): LucideIcon {
  const text = `${o.title} ${o.location} ${o.provider}`
  return CATEGORIES.find(([re]) => re.test(text))?.[1] ?? Compass
}

const hm = (v?: string | null): string => (v && v.length > 10 ? v.slice(11, 16) : '')
const dayShort = (v: string): string => new Date(`${v.slice(0, 10)}T00:00:00`).toLocaleDateString('en-GB', { day: 'numeric', month: 'short' })

/** One timed event in a day. Shows one line; expands for route, times, booking, compare and prep. */
export function ActivityRow({ event, date, trip }: { event: DayEvent; date: string; trip: Trip }): ReactNode {
  const options = useTrip((s) => s.options)
  const items = useTrip((s) => s.items)
  const editOption = useUi((s) => s.editOption)
  const [open, setOpen] = useState(false)
  // Times changed to an overlap, waiting for a second click to save.
  const [draft, setDraft] = useState<{ start: string; end: string; clash: TripOption } | null>(null)
  const { option: o, item } = event
  const Icon = item.kind === 'activity' ? activityIcon(o) : null
  const startHM = hm(o.startAt)
  const endHM = hm(o.endAt)
  const shownStart = draft?.start ?? startHM
  const shownEnd = draft?.end ?? endHM
  const prep = o.prepare.split('\n').map((s) => s.trim()).filter(Boolean)
  const route = item.kind === 'transport' && (item.from || item.to) ? `${item.from || o.details.From} → ${item.to || o.details.To}` : o.location

  function timePatch(nextStart: string, nextEnd: string): { startAt: string; endAt: string | null } {
    const startDate = (o.startAt || date).slice(0, 10)
    const endDate = (o.endAt || startDate).slice(0, 10)
    return {
      startAt: nextStart ? `${startDate}T${nextStart}` : startDate,
      endAt: nextEnd ? `${endDate}T${nextEnd}` : o.endAt ? endDate : null
    }
  }

  function setTime(which: 'start' | 'end', value: string): void {
    const nextStart = which === 'start' ? value : shownStart
    const nextEnd = which === 'end' ? value : shownEnd
    const patch = timePatch(nextStart, nextEnd)
    // Chosen or booked activities may overlap, but the first change only shows the warning.
    const active = o.selected || o.status === 'booked'
    const clash = active ? clashFor({ ...o, ...patch }, options, items) : null
    if (clash) {
      setDraft({ start: nextStart, end: nextEnd, clash })
      return
    }
    setDraft(null)
    void window.api.options.update(o.id, patch)
  }

  function saveDraft(): void {
    if (!draft) return
    void window.api.options.update(o.id, timePatch(draft.start, draft.end))
    setDraft(null)
  }

  const endDay = o.endAt ? o.endAt.slice(0, 10) : null
  const multiDay = !!endDay && endDay !== date.slice(0, 10)
  const meal = mealOf(o.title)
  const mealNote = meal ? mealTiming(meal, startHM || null) : null
  const span = [startHM, endHM].filter(Boolean).join(' – ')

  return (
    <div className="rounded-lg transition hover:bg-sand-100/70">
      <button
        type="button"
        aria-expanded={open}
        onClick={() => setOpen(!open)}
        className="flex w-full items-center gap-2.5 px-2 py-1.5 text-left"
      >
        <ChevronRight className={cn('size-3.5 shrink-0 text-ink-400 transition', open && 'rotate-90')} />
        <span className="w-[108px] shrink-0 text-xs text-ink-600 tabular-nums">
          {span || 'No time'}
          {multiDay && <span className="block text-[10px] text-ink-400">until {dayShort(o.endAt!)}</span>}
        </span>
        {Icon ? (
          <span className="grid size-6 shrink-0 place-items-center rounded-md bg-ocean-50 text-ocean-700">
            <Icon className="size-3.5" />
          </span>
        ) : (
          <KindIcon kind={item.kind} transfer={item.transfer} />
        )}
        <span className="min-w-0 flex-1 truncate text-sm font-medium text-ink-900">{o.title}</span>
        {meal && (
          <span
            className={cn(
              'shrink-0 rounded-full px-2 py-0.5 text-[11px] font-semibold',
              mealNote ? 'bg-sun-50 text-sun-600 ring-1 ring-sun-100' : 'bg-sand-100 text-ink-600'
            )}
          >
            {mealNote ?? mealLabel(meal)}
          </span>
        )}
        <span className="shrink-0 text-xs text-ink-500 tabular-nums">{formatMoney(optionTotal(o, trip), o.currency)}</span>
      </button>

      {open && (
        <div className="space-y-2 pr-2 pb-2.5 pl-[38px] text-xs text-ink-600">
          {route && <p className="truncate text-ink-400">{route}</p>}
          {o.notes && <p className="text-ink-500">{o.notes}</p>}
          {multiDay && (
            <p>
              Runs from {dayShort(o.startAt || date)} to {dayShort(o.endAt!)}
            </p>
          )}
          <div className="flex flex-wrap items-center gap-1.5">
            <Input
              type="time"
              aria-label="Start time"
              value={shownStart}
              onChange={(e) => setTime('start', e.target.value)}
              className="h-7 w-[92px] px-2 text-xs"
            />
            <span className="text-ink-400">–</span>
            <Input
              type="time"
              aria-label="End time"
              value={shownEnd}
              onChange={(e) => setTime('end', e.target.value)}
              className="h-7 w-[92px] px-2 text-xs"
            />
          </div>
          <div className="flex flex-wrap items-center gap-3">
            <BookingControl option={o} className="min-w-0" />
            <Link to={`/trip/${trip.id}/compare?item=${item.id}`} className="font-medium text-ocean-700 hover:underline">
              Compare options
            </Link>
            <button type="button" onClick={() => editOption(o.id)} className="font-medium text-ink-700 hover:underline">
              Edit details
            </button>
          </div>
          {o.highlight && (
            <div className="flex items-start gap-2 rounded-lg bg-coral-50 px-2.5 py-2 text-coral-700 ring-1 ring-coral-100">
              <Shirt className="mt-0.5 size-3.5 shrink-0" />
              <p className="font-medium">{o.highlight}</p>
            </div>
          )}
          {prep.length > 0 && (
            <div>
              <p className="font-medium text-ink-700">What to prepare ({prep.length})</p>
              <ul className="mt-1 list-disc space-y-0.5 pl-4">
                {prep.map((p, i) => (
                  <li key={i}>{p}</li>
                ))}
              </ul>
            </div>
          )}
          {draft && (
            <div className="flex flex-wrap items-center gap-2 text-coral-600">
              <p>Overlaps "{draft.clash.title}". Change the times, or save anyway.</p>
              <Button size="sm" variant="outline" onClick={saveDraft}>
                Save anyway
              </Button>
              <Button size="sm" variant="ghost" onClick={() => setDraft(null)}>
                Cancel
              </Button>
            </div>
          )}
        </div>
      )}
    </div>
  )
}
