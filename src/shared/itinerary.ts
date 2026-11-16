import { sortedStops } from './route'
import type { Item, Stop, Trip, TripOption } from './types'

export interface DayEvent {
  option: TripOption
  item: Item
  time: string | null
  kind: 'event' | 'checkin' | 'checkout'
}

export interface DayPlan {
  date: string
  index: number
  events: DayEvent[]
  stays: { option: TripOption; item: Item }[]
  notes: string
  /** Where the night is spent (the last day shows the final stop). */
  stop: Stop | null
  /** Set on the day the trip moves on from another stop. */
  movingFrom: Stop | null
}

export interface Itinerary {
  days: DayPlan[]
  unscheduled: { option: TripOption; item: Item }[]
}

const MAX_DAYS = 60

export function addDays(date: string, n: number): string {
  const d = new Date(`${date.slice(0, 10)}T00:00:00Z`)
  d.setUTCDate(d.getUTCDate() + n)
  return d.toISOString().slice(0, 10)
}

export function dayRange(start: string, end: string): string[] {
  const out: string[] = []
  for (let d = start.slice(0, 10); d <= end.slice(0, 10) && out.length < MAX_DAYS; d = addDays(d, 1)) out.push(d)
  return out
}

function timeOf(v: string | null): string | null {
  if (!v || v.length <= 10) return null
  const t = v.slice(11, 16)
  return t === '00:00' ? null : t
}

/** Places package options onto calendar days, following the stops when the trip has them. */
export function buildItinerary(trip: Trip, items: Item[], options: TripOption[]): Itinerary {
  const itemById = new Map(items.map((i) => [i.id, i]))
  const stops = sortedStops(trip)
  const stopById = new Map(stops.map((s) => [s.id, s]))
  const pairs = options.flatMap((o) => {
    const item = itemById.get(o.itemId)
    return item ? [{ option: o, item }] : []
  })

  let start = trip.startDate ?? stops.find((s) => s.startDate)?.startDate ?? null
  let end = trip.endDate ?? [...stops].reverse().find((s) => s.endDate)?.endDate ?? null
  if (!start || !end) {
    const dates = pairs
      .flatMap(({ option, item }) => [option.startAt, option.endAt, item.startDate, item.endDate])
      .filter((d): d is string => !!d)
      .map((d) => d.slice(0, 10))
      .sort()
    start ??= dates[0] ?? null
    end ??= dates[dates.length - 1] ?? start
  }

  const stopOn = (date: string): Stop | null => {
    const hit = stops.find((s) => s.startDate && s.endDate && s.startDate <= date && date < s.endDate)
    if (hit) return hit
    const last = stops[stops.length - 1]
    return last?.endDate === date ? last : null
  }

  const days: DayPlan[] = start && end
    ? dayRange(start, end).map((date, index) => {
        const stop = stopOn(date)
        const i = stop ? stops.indexOf(stop) : -1
        const movingFrom = stop && i > 0 && stop.startDate === date ? stops[i - 1] : null
        return { date, index, events: [], stays: [], notes: trip.dayNotes?.[date] ?? '', stop, movingFrom }
      })
    : []
  const byDate = new Map(days.map((d) => [d.date, d]))
  const unscheduled: Itinerary['unscheduled'] = []

  for (const pair of pairs) {
    const { option, item } = pair
    const stop = item.stopId ? stopById.get(item.stopId) : undefined
    if (item.kind === 'stay') {
      const checkIn = option.startAt?.slice(0, 10) ?? item.startDate ?? stop?.startDate ?? trip.startDate
      const checkOut = option.endAt?.slice(0, 10) ?? item.endDate ?? stop?.endDate ?? trip.endDate
      if (!checkIn || !byDate.has(checkIn)) {
        unscheduled.push(pair)
        continue
      }
      byDate.get(checkIn)!.events.push({ ...pair, time: timeOf(option.startAt), kind: 'checkin' })
      if (checkOut && byDate.has(checkOut) && checkOut !== checkIn)
        byDate.get(checkOut)!.events.push({ ...pair, time: timeOf(option.endAt), kind: 'checkout' })
      for (const day of days) if (day.date >= checkIn && (!checkOut || day.date < checkOut)) day.stays.push(pair)
    } else {
      const date = option.startAt?.slice(0, 10) ?? item.startDate
      if (!date || !byDate.has(date)) unscheduled.push(pair)
      else byDate.get(date)!.events.push({ ...pair, time: timeOf(option.startAt), kind: 'event' })
    }
  }

  const order = { checkout: 0, event: 1, checkin: 2 }
  for (const day of days)
    day.events.sort((a, b) => (a.time ?? '99').localeCompare(b.time ?? '99') || order[a.kind] - order[b.kind])

  return { days, unscheduled }
}

export function packageOptions(options: TripOption[], includeShortlist = false): TripOption[] {
  return options.filter((o) => o.selected || o.status === 'booked' || (includeShortlist && o.status === 'shortlist'))
}

export function formatDay(date: string): string {
  return new Date(`${date}T00:00:00`).toLocaleDateString('en-GB', { weekday: 'short', day: 'numeric', month: 'short' })
}
