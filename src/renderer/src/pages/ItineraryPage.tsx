import { useState } from 'react'
import { ArrowRight, BedDouble, CalendarClock, CalendarPlus, ListChecks, LogIn, LogOut, Plus, Sparkles } from 'lucide-react'
import { formatMoney, optionTotal } from '@shared/domain'
import { buildItinerary, formatDay, packageOptions, type DayPlan } from '@shared/itinerary'
import { clashFor } from '@shared/overlap'
import { MEAL_SLOTS, mealOf, mealTiming } from '@shared/meals'
import type { TripOption } from '@shared/types'
import { useTrip, useUi } from '@/lib/store'
import { toast } from '@/lib/toast'
import { useMode } from '@/lib/settings'
import { KindIcon } from '@/components/kind'
import { ActivityRow } from '@/components/ActivityRow'
import { DayNotes } from '@/components/DayNotes'
import { AddActivity, type ActivityPreset } from '@/components/AddActivity'
import { Button, Card, Segmented, Select } from '@/components/ui'
import { cn } from '@/lib/utils'

export default function ItineraryPage() {
  const { trip, items, options } = useTrip()
  const { editOption, askAssistant } = useUi()
  const { ai } = useMode()
  const [scope, setScope] = useState<'package' | 'shortlist'>('package')
  const [bookNote, setBookNote] = useState<Record<string, string>>({})
  const [adding, setAdding] = useState<string | null>(null)
  const [preset, setPreset] = useState<ActivityPreset | null>(null)
  if (!trip) return null

  const included = packageOptions(options, scope === 'shortlist')
  const { days, unscheduled } = buildItinerary(trip, items, included)

  /** Books the day's chosen activities in order, skipping any that overlap one already booked. */
  function bookDay(day: DayPlan): void {
    let pool: TripOption[] = options
    const booked: string[] = []
    const skipped: string[] = []
    for (const e of day.events) {
      if (e.kind !== 'event' || !e.option.selected || e.option.status === 'booked') continue
      const clash = clashFor(e.option, pool, items)
      if (clash) {
        skipped.push(`${e.option.title} (overlaps ${clash.title})`)
        continue
      }
      pool = pool.map((o): TripOption => (o.id === e.option.id ? { ...o, status: 'booked' } : o))
      booked.push(e.option.id)
    }
    booked.forEach((id) => void window.api.options.update(id, { status: 'booked' }))
    if (booked.length) toast.success(`Booked ${booked.length} option${booked.length === 1 ? '' : 's'}`)
    const parts = [`Booked ${booked.length}`]
    if (skipped.length) parts.push(`skipped ${skipped.length}: ${skipped.join('; ')}`)
    setBookNote((n) => ({ ...n, [day.date]: parts.join(', ') }))
  }

  const pendingOf = (day: DayPlan): number =>
    day.events.filter((e) => e.kind === 'event' && e.option.selected && e.option.status !== 'booked').length

  function schedule(optionId: string, date: string): void {
    const o = options.find((x) => x.id === optionId)
    const item = items.find((i) => i.id === o?.itemId)
    if (!o || !date) return
    const time = o.startAt && o.startAt.length > 10 ? o.startAt.slice(10) : ''
    void window.api.options.update(o.id, {
      startAt: `${date}${time}`,
      ...(item?.kind === 'stay' && !o.endAt && trip?.endDate ? { endAt: trip.endDate } : {})
    })
  }

  return (
    <div className="mx-auto flex max-w-6xl gap-8 px-8 py-8">
      <div className="min-w-0 flex-1">
        <div className="mb-6 flex items-center gap-3">
          <h2 className="font-display text-2xl font-semibold">Day by day</h2>
          <Segmented
            value={scope}
            onChange={setScope}
            options={[
              { value: 'package', label: 'Package' },
              { value: 'shortlist', label: '+ Shortlist' }
            ]}
          />
          <Button
            variant="primary"
            size="sm"
            className="ml-auto"
            disabled={!ai}
            title={ai ? undefined : 'Connect an AI model in Settings to plan with AI'}
            onClick={() => askAssistant('Plan the days.')}
          >
            <Sparkles /> Plan days with AI
          </Button>
        </div>

        {days.length === 0 ? (
          <Card className="flex flex-col items-center py-16 text-center">
            <CalendarPlus className="size-8 text-ink-300" />
            <p className="mt-3 font-medium">Set trip dates to see the day-by-day plan</p>
            <p className="text-sm text-ink-500">Use “Edit trip” above, or schedule options with dates.</p>
          </Card>
        ) : (
          <ol className="relative space-y-5 before:absolute before:top-2 before:bottom-2 before:left-[19px] before:w-px before:bg-sand-300">
            {days.map((day) => (
              <li key={day.date} className="relative pl-14">
                <span className="absolute top-0 left-0 flex size-10 flex-col items-center justify-center rounded-xl bg-ink-900 text-sand-50 shadow-card">
                  <span className="text-[9px] leading-none tracking-wider uppercase opacity-70">Day</span>
                  <span className="text-sm leading-tight font-semibold">{day.index + 1}</span>
                </span>
                <Card className="p-4">
                  <div className="mb-2 flex items-baseline justify-between gap-3">
                    <h3 className="font-semibold text-ink-900">{formatDay(day.date)}</h3>
                    {day.stays.length > 0 ? (
                      <span className="flex min-w-0 items-center gap-1.5 text-xs text-ocean-700">
                        <BedDouble className="size-3.5 shrink-0" /> <span className="truncate">{day.stays.map((s) => s.option.title).join(', ')}</span>
                      </span>
                    ) : (
                      day.stop &&
                      day.stop.endDate !== day.date && (
                        <span className="flex items-center gap-1.5 text-xs text-coral-600">
                          <BedDouble className="size-3.5" /> No stay chosen in {day.stop.name}
                        </span>
                      )
                    )}
                  </div>
                  {day.movingFrom && day.stop && (
                    <div className="mb-2 flex items-center gap-2 rounded-xl bg-sky-50 px-3 py-1.5 text-xs font-medium text-sky-600">
                      <ArrowRight className="size-3.5" /> Moving day: {day.movingFrom.name} → {day.stop.name}
                    </div>
                  )}
                  {day.stop && !day.movingFrom && day.index === 0 && (
                    <p className="mb-2 text-xs text-ink-400">Arrive in {day.stop.name}</p>
                  )}
                  {(pendingOf(day) > 0 || bookNote[day.date]) && (
                    <div className="mb-1 flex items-center justify-end gap-3">
                      {bookNote[day.date] && <span className="text-xs text-ink-500">{bookNote[day.date]}</span>}
                      {pendingOf(day) > 0 && (
                        <Button variant="outline" size="sm" onClick={() => bookDay(day)}>
                          <ListChecks /> Book all ({pendingOf(day)})
                        </Button>
                      )}
                    </div>
                  )}
                  <div className="mb-2 flex items-center justify-end gap-2">
                    <Button
                      variant="outline"
                      size="sm"
                      onClick={() => {
                        setPreset(null)
                        setAdding(adding === day.date ? null : day.date)
                      }}
                    >
                      <Plus /> Add activity
                    </Button>
                    <Button
                      variant="ghost"
                      size="sm"
                      disabled={!ai}
                      title={ai ? undefined : 'Connect an AI model in Settings to plan with AI'}
                      onClick={() => askAssistant(`Plan the activities for ${day.date}.`)}
                    >
                      <Sparkles /> Suggest with AI
                    </Button>
                  </div>
                  <div className="mb-3 grid grid-cols-2 gap-1.5 sm:grid-cols-5">
                    {MEAL_SLOTS.map(({ kind, label, at }) => {
                      const hit = day.events.find((e) => e.kind === 'event' && mealOf(e.option.title) === kind)
                      if (!hit)
                        return (
                          <button
                            key={kind}
                            type="button"
                            onClick={() => {
                              setPreset({ title: label, start: at[0], end: at[1] })
                              setAdding(day.date)
                            }}
                            className="rounded-xl border border-dashed border-coral-500/50 px-2.5 py-2 text-left text-xs text-coral-600 transition hover:bg-coral-50"
                          >
                            No {label.toLowerCase()} · add
                          </button>
                        )
                      const note = mealTiming(kind, hit.time)
                      return (
                        <div
                          key={kind}
                          className={cn('rounded-xl px-2.5 py-2 text-xs ring-1', note ? 'bg-sun-50 ring-sun-100' : 'bg-ocean-50/60 ring-ocean-100')}
                        >
                          <p className="font-semibold text-ink-900">
                            {label}
                            {hit.time && <span className="ml-1 font-normal text-ink-500 tabular-nums">{hit.time}</span>}
                          </p>
                          <p className={cn('truncate', note ? 'font-semibold text-sun-600' : 'text-ink-500')}>{note ?? hit.option.title}</p>
                        </div>
                      )
                    })}
                  </div>
                  {adding === day.date && (
                    <AddActivity key={`${day.date}-${preset?.title ?? 'new'}`} trip={trip} day={day} preset={preset ?? undefined} onDone={() => setAdding(null)} />
                  )}
                  {day.events.length > 0 && (
                    <ul className="mb-3 space-y-1.5">
                      {day.events.map((e) => (
                        <li key={`${e.option.id}-${e.kind}`}>
                          {e.kind === 'event' ? (
                            <ActivityRow event={e} date={day.date} trip={trip} />
                          ) : (
                          <button
                            onClick={() => editOption(e.option.id)}
                            className={cn(
                              'flex w-full items-center gap-3 rounded-lg px-2 py-1.5 text-left transition hover:bg-sand-100',
                              !e.option.selected && e.option.status !== 'booked' && 'opacity-60'
                            )}
                          >
                            <span className="w-11 shrink-0 text-xs text-ink-400 tabular-nums">{e.time ?? ''}</span>
                            <KindIcon kind={e.item.kind} />
                            <span className="min-w-0 flex-1">
                              <span className="flex items-center gap-1.5 text-sm font-medium text-ink-900">
                                {e.kind === 'checkin' && <LogIn className="size-3.5 text-ocean-600" />}
                                {e.kind === 'checkout' && <LogOut className="size-3.5 text-ink-400" />}
                                {e.kind === 'checkin' ? 'Check in · ' : e.kind === 'checkout' ? 'Check out · ' : ''}
                                <span className="truncate">{e.option.title}</span>
                              </span>
                              {(e.item.kind === 'transport' && (e.item.from || e.item.to)) ? (
                                <span className="block truncate text-xs text-ink-400">{e.item.from || e.option.details.From} → {e.item.to || e.option.details.To}</span>
                              ) : (
                                e.option.location && <span className="block truncate text-xs text-ink-400">{e.option.location}</span>
                              )}
                            </span>
                            {e.kind !== 'checkout' && (
                              <span className="text-xs text-ink-500 tabular-nums">{formatMoney(optionTotal(e.option, trip), e.option.currency)}</span>
                            )}
                          </button>
                          )}
                        </li>
                      ))}
                    </ul>
                  )}
                  <DayNotes trip={trip} day={day} />
                </Card>
              </li>
            ))}
          </ol>
        )}
      </div>

      <aside className="w-72 shrink-0">
        <div className="sticky top-0">
          <h3 className="flex items-center gap-2 text-sm font-semibold text-ink-700">
            <CalendarClock className="size-4" /> Not scheduled yet
          </h3>
          <p className="text-xs text-ink-400">Chosen options without a date in the trip.</p>
          <div className="mt-3 space-y-2">
            {unscheduled.length === 0 && (
              <p className="rounded-xl border border-dashed border-sand-300 px-3 py-5 text-center text-xs text-ink-400">Everything is on the calendar.</p>
            )}
            {unscheduled.map(({ option, item }) => (
              <Card key={option.id} className="p-3">
                <button className="flex w-full items-start gap-2 text-left" onClick={() => editOption(option.id)}>
                  <KindIcon kind={item.kind} />
                  <span className="min-w-0">
                    <span className="block truncate text-sm font-medium">{option.title}</span>
                    <span className="block truncate text-xs text-ink-400">{item.title}</span>
                  </span>
                </button>
                {days.length > 0 && (
                  <Select className="mt-2 h-8 text-xs" value="" onChange={(e) => schedule(option.id, e.target.value)}>
                    <option value="">Schedule on…</option>
                    {days.map((d) => (
                      <option key={d.date} value={d.date}>
                        Day {d.index + 1} · {formatDay(d.date)}
                      </option>
                    ))}
                  </Select>
                )}
              </Card>
            ))}
          </div>
        </div>
      </aside>
    </div>
  )
}
