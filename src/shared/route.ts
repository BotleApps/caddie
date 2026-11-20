import { formatMoney, formatRange, nightsBetween, optionTotal } from './domain'
import { timingIssues } from './timing'
import type { Item, ItemKind, Stop, Trip, TripOption } from './types'

const norm = (s: string): string =>
  s
    .toLowerCase()
    .replace(/[^\p{L}\p{N}]+/gu, ' ')
    .trim()

/** Loose place match: "North Goa (Candolim)" matches "Candolim" and "candolim beach". */
export function samePlace(a: string, b: string): boolean {
  const x = norm(a)
  const y = norm(b)
  return !!x && !!y && (x === y || x.includes(y) || y.includes(x))
}

export function sortedStops(trip: Pick<Trip, 'stops'>): Stop[] {
  return [...(trip.stops ?? [])].sort((a, b) => (a.startDate ?? '9999').localeCompare(b.startDate ?? '9999'))
}

export const stopNights = (s: Stop): number | null => nightsBetween(s.startDate, s.endDate)

export const chosenOption = (options: TripOption[], itemId: string): TripOption | undefined =>
  options.find((o) => o.itemId === itemId && (o.selected || o.status === 'booked'))

export interface Legs {
  arrival: Item[]
  /** One entry per consecutive pair of stops, even when nothing is planned yet. */
  between: { from: Stop; to: Stop; items: Item[] }[]
  departure: Item[]
  /** Local transfers (transfer flag) tied to a stop, e.g. airport to hotel or hotel to sights. */
  local: Item[]
  other: Item[]
}

/** Sorts transport needs into arrival, transfers between stops, departure and everything else. */
export function classifyTransport(trip: Pick<Trip, 'stops'> & Partial<Pick<Trip, 'destinations'>>, items: Item[], options: TripOption[] = []): Legs {
  const stops = sortedStops(trip)
  const legs: Legs = {
    arrival: [],
    between: stops.slice(1).map((to, i) => ({ from: stops[i], to, items: [] })),
    departure: [],
    local: [],
    other: []
  }
  const last = stops.length - 1
  const isDestination = (place: string): boolean => (trip.destinations ?? []).some((d) => samePlace(place, d))
  for (const t of items.filter((i) => i.kind === 'transport')) {
    if (!stops.length) {
      legs.other.push(t)
      continue
    }
    if (t.transfer && t.stopId && stops.some((s) => s.id === t.stopId)) {
      legs.local.push(t)
      continue
    }
    const ends = legEnds(t)
    let to = stops.findIndex((s) => ends.to && samePlace(ends.to, s.name))
    let from = stops.findIndex((s) => ends.from && samePlace(ends.from, s.name))
    // A leg to or from the trip's destination as a whole (e.g. "Greece") reaches the first stop or leaves the last.
    if (to === -1 && from === -1) {
      if (ends.to && isDestination(ends.to)) to = 0
      else if (ends.from && isDestination(ends.from)) from = last
    }
    if (from >= 0 && to === from + 1) legs.between[from].items.push(t)
    else if (to === 0 && from === -1) legs.arrival.push(t)
    else if (from === last && to === -1) legs.departure.push(t)
    else {
      const day = legDay(t, options)
      if (!day) legs.other.push(t)
      else {
        const boundary = stops.findIndex((s, i) => i < last && s.endDate === day)
        if (boundary >= 0) legs.between[boundary].items.push(t)
        else if (stops[0].startDate && day <= stops[0].startDate) legs.arrival.push(t)
        else if (stops[last].endDate && day >= stops[last].endDate) legs.departure.push(t)
        else legs.other.push(t)
      }
    }
  }
  return legs
}

const LEG_PREFIX = /^(?:flights?|trains?|buses|bus|ferry|cab|taxi|car|transfers?|drive|travel)\s+(?:from\s+)?/i

/** Where a leg starts and ends: its own fields, else read from a title like "Flight Bangalore → Greece". */
export function legEnds(item: Item): { from: string; to: string } {
  if (item.from || item.to) return { from: item.from, to: item.to }
  const m = item.title.replace(LEG_PREFIX, '').match(/^(.+?)\s*(?:→|->|=>|\sto\s)\s*(.+)$/iu)
  return m ? { from: m[1].trim(), to: m[2].trim() } : { from: '', to: '' }
}

/** The day a leg happens: its own date, else the chosen option's, else the earliest option's. */
function legDay(item: Item, options: TripOption[]): string | null {
  if (item.startDate) return item.startDate
  const mine = options.filter((o) => o.itemId === item.id && o.startAt && o.status !== 'rejected')
  const pick = mine.find((o) => o.selected || o.status === 'booked')
  const days = mine.map((o) => o.startAt!.slice(0, 10)).sort()
  return pick?.startAt?.slice(0, 10) ?? days[0] ?? null
}

export interface PlanIssue {
  id: string
  level: 'warn' | 'info'
  text: string
  /** A message the user can send to have the assistant fix it. */
  ask?: string
}

/** Warns when chosen options take the trip over its budget, or travel (transfers included) over its range. */
function budgetIssues(trip: Trip, items: Item[], options: TripOption[]): PlanIssue[] {
  const kinds = new Map(items.map((i) => [i.id, i.kind]))
  const spent: Record<ItemKind, number> = { transport: 0, stay: 0, activity: 0 }
  for (const o of options) {
    const kind = kinds.get(o.itemId)
    if (kind && (o.selected || o.status === 'booked')) spent[kind] += optionTotal(o, trip) ?? 0
  }
  const all = spent.transport + spent.stay + spent.activity
  const issues: PlanIssue[] = []
  if (trip.budget != null && all > trip.budget)
    issues.push({
      id: 'over-budget',
      level: 'warn',
      text: `Chosen options total ${formatMoney(all, trip.currency)}, over the ${formatMoney(trip.budget, trip.currency)} budget`,
      ask: 'Swap the most expensive chosen options for cheaper ones, or say which part of the budget to raise.'
    })
  const travel = trip.budgetPlan?.transport
  if (travel && spent.transport > travel.max)
    issues.push({
      id: 'over-travel',
      level: 'warn',
      text: `Travel, transfers included, is ${formatMoney(spent.transport, trip.currency)}, above its ${formatRange(travel, trip.currency)} range`,
      ask: 'Find cheaper travel, transfers included, or rebalance the budget split.'
    })
  return issues
}

/** Finds gaps in the stay and transfer plan: nights without a bed, missing transfers, mismatched dates. */
export function planIssues(trip: Trip, items: Item[], options: TripOption[]): PlanIssue[] {
  const issues: PlanIssue[] = []
  const stops = sortedStops(trip)
  const tripNights = nightsBetween(trip.startDate, trip.endDate)

  if (!stops.length) {
    if (tripNights && tripNights > 0)
      issues.push({
        id: 'no-route',
        level: 'warn',
        text: `${tripNights} night${tripNights === 1 ? '' : 's'} to cover and no stay plan yet`,
        ask: 'Plan where we should stay: decide the bases, nights per base and transfers.'
      })
    const legs = items.filter((i) => i.kind === 'transport')
    if (legs.length === 1)
      issues.push({
        id: 'one-way',
        level: 'warn',
        text: /\b(return|back|home)\b/i.test(legs[0].title) ? 'Only the way back is planned, nothing to get there' : 'Only the way there is planned, nothing to get back home',
        ask: /\b(return|back|home)\b/i.test(legs[0].title) ? 'Find ways to get there.' : 'Plan the way back home.'
      })
    return [...issues, ...budgetIssues(trip, items, options), ...timingIssues(trip, items, options)]
  }

  stops.forEach((stop, i) => {
    const nights = stopNights(stop)
    if (nights == null) {
      issues.push({ id: `dates-${stop.id}`, level: 'warn', text: `${stop.name} has no dates yet` })
      return
    }
    const stays = items.filter((it) => it.kind === 'stay' && it.stopId === stop.id)
    if (nights > 0 && !stays.length) {
      issues.push({
        id: `nostay-${stop.id}`,
        level: 'warn',
        text: `No stay planned for ${stop.name} (${nights} night${nights === 1 ? '' : 's'})`,
        ask: `Find stays for ${stop.name}.`
      })
    }
    for (const stay of stays) {
      const pick = chosenOption(options, stay.id)
      if (!pick) {
        issues.push({ id: `choose-${stay.id}`, level: 'info', text: `Choose where to stay in ${stop.name}` })
        continue
      }
      const cin = pick.startAt?.slice(0, 10)
      const cout = pick.endAt?.slice(0, 10)
      if ((cin && stop.startDate && cin !== stop.startDate) || (cout && stop.endDate && cout !== stop.endDate))
        issues.push({
          id: `mismatch-${pick.id}`,
          level: 'warn',
          text: `${pick.title} is booked ${cin ?? '?'} → ${cout ?? '?'} but ${stop.name} runs ${stop.startDate} → ${stop.endDate}`,
          ask: `Fix the dates of ${pick.title} to match the ${stop.name} stop.`
        })
    }
    const prev = stops[i - 1]
    if (prev?.endDate && stop.startDate) {
      if (stop.startDate > prev.endDate)
        issues.push({ id: `gap-${stop.id}`, level: 'warn', text: `Nights between ${prev.name} and ${stop.name} (${prev.endDate} → ${stop.startDate}) have no stay`, ask: `Fix the gap between ${prev.name} and ${stop.name}.` })
      else if (stop.startDate < prev.endDate)
        issues.push({ id: `overlap-${stop.id}`, level: 'warn', text: `${prev.name} and ${stop.name} overlap (${stop.startDate} → ${prev.endDate})`, ask: `Fix the overlap between ${prev.name} and ${stop.name}.` })
    }
  })

  const legs = classifyTransport(trip, items, options)
  for (const leg of legs.between) {
    if (!leg.items.length)
      issues.push({ id: `transfer-${leg.to.id}`, level: 'warn', text: `No transfer planned from ${leg.from.name} to ${leg.to.name}`, ask: `Plan the transfer from ${leg.from.name} to ${leg.to.name}.` })
  }
  if (!legs.arrival.length)
    issues.push({ id: 'arrival', level: 'info', text: `No transport planned to reach ${stops[0].name}`, ask: `Find ways to get to ${stops[0].name}.` })
  if (!legs.departure.length)
    issues.push({ id: 'departure', level: 'info', text: `No transport planned to head home from ${stops[stops.length - 1].name}`, ask: `Find ways to get home from ${stops[stops.length - 1].name}.` })

  const first = stops[0]
  const lastStop = stops[stops.length - 1]
  if (trip.startDate && first.startDate && first.startDate !== trip.startDate)
    issues.push({ id: 'start-mismatch', level: 'info', text: `Trip starts ${trip.startDate} but the first stop starts ${first.startDate}` })
  if (trip.endDate && lastStop.endDate && lastStop.endDate !== trip.endDate)
    issues.push({ id: 'end-mismatch', level: 'info', text: `Trip ends ${trip.endDate} but the last stop ends ${lastStop.endDate}` })

  return [...issues, ...budgetIssues(trip, items, options), ...timingIssues(trip, items, options)]
}
