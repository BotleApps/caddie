import { nightsBetween, optionTotal } from './domain'
import { chosenOption, classifyTransport, sortedStops, stopNights } from './route'
import { AIRPORT_RUN_MIN, CHECK_IN_MIN, CLEARANCE_MIN, MOVE_BUFFER_MIN, airportDirection, clockMinutes, clockString, flightsOf, hasTime } from './timing'
import type { Item, ItemKind, Stop, Trip, TripOption } from './types'

export type LineStatus = 'booked' | 'chosen' | 'shortlisted' | 'open' | 'missing'

/** A leg, stay or activity the package should contain, even when nothing exists for it yet. */
export interface MissingSlot {
  label: string
  from?: string
  to?: string
  date?: string | null
  /** The stop a missing stay or local transfer belongs to. */
  stopId?: string
  /** Where in the trip the slot sits: arrival, departure, or local to a stop. */
  place?: 'arrival' | 'departure' | 'stop'
  /** Missing slot is a local transfer (sets the transfer flag when added). */
  transfer?: boolean
  /** What to ask the assistant to fill it. */
  ask: string
}

export interface PackageLine {
  itemId: string | null
  title: string
  /** YYYY-MM-DD, or '' when unknown. */
  when: string
  status: LineStatus
  option?: TripOption
  total: number
  nights?: number
  missing?: MissingSlot
}

export interface PackageSection {
  kind: ItemKind
  label: string
  unit: 'legs' | 'nights' | 'stays' | 'activities'
  done: number
  expected: number
  pct: number
  total: number
  booked: number
  lines: PackageLine[]
}

export interface PackageSummary {
  sections: PackageSection[]
  total: number
  /** Shortlisted options that are not part of the package yet. */
  shortlisted: number
}

/** Words that mark a leg as the way home. "Home to airport" is an outbound leg, so only "to home" counts. */
const RETURN_WORDS = /\b(return|back)\b|\bto (my )?home\b/i
const FAR_FUTURE = '9999-12-31'

/** Best known day for a need: the chosen option's day, then the need's own, then its stop's, then any option's. */
export function itemDate(item: Item, options: TripOption[], trip: Pick<Trip, 'stops' | 'startDate' | 'endDate'>): string {
  const stop = (trip.stops ?? []).find((s) => s.id === item.stopId)
  const pick = chosenOption(options, item.id)
  const own = options
    .filter((o) => o.itemId === item.id && o.startAt)
    .map((o) => o.startAt!.slice(0, 10))
    .sort()[0]
  const known = pick?.startAt?.slice(0, 10) ?? item.startDate ?? stop?.startDate ?? own
  if (known) return known
  // A leg without any date: returns go last, everything else first.
  if (item.kind === 'transport') return RETURN_WORDS.test(item.title) ? (trip.endDate ?? FAR_FUTURE) : (trip.startDate ?? '0000-01-01')
  return FAR_FUTURE
}

/**
 * Sort key for a need as YYYY-MM-DD or YYYY-MM-DDTHH:MM.
 * A timed option wins. An airport transfer is timed from its flight (leave-by for departures, landing plus clearance for arrivals).
 * A move at a stop waits for that day's breakfast plus a buffer. Anything else sorts by its day.
 * `all` is every need, so transfers can find their flights and breakfasts even when only a subset is being sorted.
 */
export function itemMoment(item: Item, options: TripOption[], all: Item[], trip: Pick<Trip, 'stops' | 'startDate' | 'endDate'>): string {
  const pick = chosenOption(options, item.id)
  if (pick?.startAt && hasTime(pick.startAt)) return pick.startAt.slice(0, 16)
  const day = itemDate(item, options, trip)
  if (item.kind !== 'transport' || !item.transfer || day === FAR_FUTURE || day === '0000-01-01') return day
  const dayStart = clockMinutes(day)
  const flights = flightsOf(all, options)
  const direction = airportDirection(item)
  if (direction === 'to') {
    const next = flights
      .filter((f) => f.start !== null && f.start >= dayStart)
      .sort((a, b) => (a.start ?? 0) - (b.start ?? 0))[0]
    if (next) return clockString((next.start ?? 0) - CHECK_IN_MIN[next.international ? 'international' : 'domestic'] - AIRPORT_RUN_MIN)
  } else if (direction === 'from') {
    const landed = flights
      .filter((f) => f.end !== null && f.end < dayStart + 24 * 60)
      .sort((a, b) => (a.end ?? 0) - (b.end ?? 0))
      .at(-1)
    if (landed) return clockString((landed.end ?? 0) + CLEARANCE_MIN[landed.international ? 'international' : 'domestic'])
  } else if (item.stopId) {
    const ends = all
      .filter((i) => i.kind === 'activity' && i.stopId === item.stopId && /breakfast/i.test(i.title) && itemDate(i, options, trip) === day)
      .map((b) => chosenOption(options, b.id))
      .filter((p): p is TripOption => !!p && hasTime(p.startAt))
      .map((p) => (hasTime(p.endAt) ? clockMinutes(p.endAt!) : clockMinutes(p.startAt!) + 90))
    if (ends.length) return clockString(Math.max(...ends) + MOVE_BUFFER_MIN)
  }
  return day
}

export function sortItemsChrono(items: Item[], options: TripOption[], trip: Pick<Trip, 'stops' | 'startDate' | 'endDate'>, all: Item[] = items): Item[] {
  return items
    .map((item) => ({ item, key: itemMoment(item, options, all, trip) }))
    .sort((a, b) => a.key.localeCompare(b.key) || a.item.createdAt.localeCompare(b.item.createdAt))
    .map((x) => x.item)
}

function lineFor(item: Item, options: TripOption[], date: string): PackageLine {
  const mine = options.filter((o) => o.itemId === item.id && o.status !== 'rejected')
  const pick = chosenOption(options, item.id)
  const status: LineStatus = pick ? (pick.status === 'booked' ? 'booked' : 'chosen') : mine.some((o) => o.status === 'shortlist') ? 'shortlisted' : 'open'
  return { itemId: item.id, title: item.title, when: date === FAR_FUTURE || date === '0000-01-01' ? '' : date, status, option: pick, total: 0 }
}

const missingLine = (slot: MissingSlot): PackageLine => ({ itemId: null, title: slot.label, when: slot.date ?? '', status: 'missing', total: 0, missing: slot })

function finish(section: Omit<PackageSection, 'pct' | 'total' | 'booked'>, trip: Trip): PackageSection {
  const total = section.lines.reduce((s, l) => s + (l.option ? (optionTotal(l.option, trip) ?? 0) : 0), 0)
  for (const l of section.lines) l.total = l.option ? (optionTotal(l.option, trip) ?? 0) : 0
  return {
    ...section,
    total,
    booked: section.lines.filter((l) => l.status === 'booked').length,
    pct: section.expected > 0 ? Math.min(100, Math.round((section.done / section.expected) * 100)) : 0
  }
}

const sameName = (a: string | null | undefined, b: string): boolean => !!a && a.trim().toLowerCase() === b.trim().toLowerCase()

/**
 * Local transfers the trip should have when transfers are on: home to airport and airport to the first stop on arrival,
 * the last stop to airport and airport to home on departure, and getting around each stop that has activities.
 */
export function missingTransfers(trip: Trip, items: Item[], options: TripOption[] = []): MissingSlot[] {
  if (trip.transfers !== true) return []
  const stops = sortedStops(trip)
  if (!stops.length) return []
  const first = stops[0]
  const last = stops[stops.length - 1]
  const isStop = (place: string | null | undefined): boolean => stops.some((s) => sameName(place, s.name))
  const stopIds = new Set(stops.map((s) => s.id))
  const sides = items.filter((i) => i.kind === 'transport' && i.transfer && !(i.stopId && stopIds.has(i.stopId)))
  const arrival: Item[] = []
  const departure: Item[] = []
  for (const t of sides) {
    if (sameName(t.to, first.name)) arrival.push(t)
    else if (sameName(t.from, last.name)) departure.push(t)
    else if (isStop(t.from) || isStop(t.to)) continue
    else if ((t.startDate ?? itemDate(t, options, trip)) >= (last.endDate ?? FAR_FUTURE)) departure.push(t)
    else arrival.push(t)
  }
  const slots: MissingSlot[] = []
  const arrivalFromHome = arrival.some((t) => !sameName(t.to, first.name))
  const arrivalToStop = arrival.some((t) => sameName(t.to, first.name))
  const departureFromStop = departure.some((t) => sameName(t.from, last.name))
  const departureToHome = departure.some((t) => !sameName(t.from, last.name))
  if (!arrivalFromHome)
    slots.push({ label: 'Home \u2192 Airport', to: 'Airport', date: first.startDate, place: 'arrival', transfer: true, ask: 'Plan the transfer from home to the airport for the arrival.' })
  if (!arrivalToStop)
    slots.push({ label: `Airport \u2192 ${first.name}`, from: 'Airport', to: first.name, date: first.startDate, place: 'arrival', transfer: true, ask: `Plan the transfer from the airport to ${first.name}.` })
  if (!departureFromStop)
    slots.push({ label: `${last.name} \u2192 Airport`, from: last.name, to: 'Airport', date: last.endDate, place: 'departure', transfer: true, ask: `Plan the transfer from ${last.name} to the airport.` })
  if (!departureToHome)
    slots.push({ label: 'Airport \u2192 Home', from: 'Airport', date: last.endDate, place: 'departure', transfer: true, ask: 'Plan the transfer from the airport home.' })
  for (const stop of stops) {
    const hasActivities = items.some((i) => i.kind === 'activity' && i.stopId === stop.id)
    const hasLocal = items.some((i) => i.kind === 'transport' && i.transfer && i.stopId === stop.id)
    if (hasActivities && !hasLocal)
      slots.push({ label: `Getting around ${stop.name}`, to: stop.name, date: stop.startDate, stopId: stop.id, place: 'stop', transfer: true, ask: `Plan the local transfers in ${stop.name}: between the stay, the airport or station, and the activities.` })
  }
  return slots
}

const nightsOf = (o: TripOption, item: Item, stop: Stop | undefined): number | null =>
  nightsBetween(o.startAt ?? item.startDate ?? stop?.startDate ?? null, o.endAt ?? item.endDate ?? stop?.endDate ?? null)

/** What the package contains and how complete each part is: legs travelled, nights covered, activities chosen. */
export function summarizePackage(trip: Trip, items: Item[], options: TripOption[]): PackageSummary {
  const stops = sortedStops(trip)
  const sorted = sortItemsChrono(items, options, trip)

  // Travel: arrival, transfers, departure. Without stops: an outbound and a return.
  const transport = sorted.filter((i) => i.kind === 'transport')
  const travelLines = transport.map((i) => lineFor(i, options, itemDate(i, options, trip)))
  const missingTravel: MissingSlot[] = []
  if (stops.length) {
    const legs = classifyTransport(trip, items, options)
    const first = stops[0]
    const last = stops[stops.length - 1]
    if (!legs.arrival.length) missingTravel.push({ label: `Getting to ${first.name}`, to: first.name, date: first.startDate, ask: `Find ways to get to ${first.name}.` })
    for (const leg of legs.between)
      if (!leg.items.length)
        missingTravel.push({ label: `${leg.from.name} \u2192 ${leg.to.name}`, from: leg.from.name, to: leg.to.name, date: leg.to.startDate, ask: `Plan the transfer from ${leg.from.name} to ${leg.to.name}.` })
    if (!legs.departure.length) missingTravel.push({ label: `Heading home from ${last.name}`, from: last.name, date: last.endDate, ask: `Find ways to get home from ${last.name}.` })
  } else if (transport.length === 0) {
    const place = trip.destinations[0] ?? 'the destination'
    missingTravel.push({ label: `Getting to ${place}`, to: place, date: trip.startDate, ask: `Find ways to get to ${place}.` })
    missingTravel.push({ label: 'Return home', from: place, date: trip.endDate, ask: 'Plan the way back home.' })
  } else if (transport.length === 1) {
    const only = transport[0]
    const isReturn = RETURN_WORDS.test(only.title) || (!!only.startDate && !!trip.endDate && only.startDate >= trip.endDate)
    if (isReturn) missingTravel.push({ label: 'Getting there', to: trip.destinations[0], date: trip.startDate, ask: 'Find ways to get there.' })
    else missingTravel.push({ label: 'Return home', from: only.to || trip.destinations[0], to: only.from, date: trip.endDate, ask: 'Plan the way back home.' })
  }
  missingTravel.push(...missingTransfers(trip, items, options))
  const travel = finish(
    {
      kind: 'transport',
      label: 'Travel',
      unit: 'legs',
      done: travelLines.filter((l) => l.option).length,
      expected: travelLines.length + missingTravel.length,
      lines: [...travelLines, ...missingTravel.map(missingLine)].sort((a, b) => (a.when || FAR_FUTURE).localeCompare(b.when || FAR_FUTURE))
    },
    trip
  )

  // Stay: nights covered out of the nights to sleep somewhere.
  const stays = sorted.filter((i) => i.kind === 'stay')
  const stopNightsTotal = stops.reduce((s, st) => s + (stopNights(st) ?? 0), 0)
  const intended = stops.length && stopNightsTotal > 0 ? stopNightsTotal : nightsBetween(trip.startDate, trip.endDate)
  const stayLines = stays.map((i) => {
    const line = lineFor(i, options, itemDate(i, options, trip))
    const stop = stops.find((s) => s.id === i.stopId)
    const planned = stop ? stopNights(stop) : nightsBetween(i.startDate, i.endDate)
    const fallback = stays.length === 1 ? intended : null
    line.nights = (line.option ? (nightsOf(line.option, i, stop) ?? fallback ?? planned) : planned) ?? undefined
    return line
  })
  const missingStay: MissingSlot[] = stops
    .filter((s) => (stopNights(s) ?? 0) > 0 && !stays.some((i) => i.stopId === s.id))
    .map((s) => ({ label: `Stay in ${s.name}`, to: s.name, date: s.startDate, stopId: s.id, ask: `Find stays for ${s.name}.` }))
  if (!stops.length && !stays.length && intended) missingStay.push({ label: 'Where to stay', date: trip.startDate, ask: 'Plan where we should stay: decide the bases, nights per base and transfers.' })
  const coveredNights = stayLines.reduce((s, l) => s + (l.option ? (l.nights ?? 0) : 0), 0)
  const stay = finish(
    intended
      ? {
          kind: 'stay',
          label: 'Stay',
          unit: 'nights',
          done: Math.min(coveredNights, intended),
          expected: intended,
          lines: [...stayLines, ...missingStay.map(missingLine)].sort((a, b) => (a.when || FAR_FUTURE).localeCompare(b.when || FAR_FUTURE))
        }
      : {
          kind: 'stay',
          label: 'Stay',
          unit: 'stays',
          done: stayLines.filter((l) => l.option).length,
          expected: stayLines.length + missingStay.length,
          lines: [...stayLines, ...missingStay.map(missingLine)]
        },
    trip
  )

  // Activities: each activity need that has a pick.
  const activities = sorted.filter((i) => i.kind === 'activity').map((i) => lineFor(i, options, itemDate(i, options, trip)))
  const activity = finish({ kind: 'activity', label: 'Activities', unit: 'activities', done: activities.filter((l) => l.option).length, expected: activities.length, lines: activities }, trip)

  const sections = [travel, stay, activity]
  return {
    sections,
    total: sections.reduce((s, x) => s + x.total, 0),
    shortlisted: options.filter((o) => o.status === 'shortlist' && !o.selected).length
  }
}

/** The guided planning steps, in order. 'prepare' is the trip-wide checklist, not an item kind. */
export type StepKind = ItemKind | 'prepare'
export const STEP_ORDER: StepKind[] = ['transport', 'stay', 'activity', 'prepare']

/**
 * How far along one step is:
 * - 'empty'   — nothing started yet (no options / no checklist). Shown grey; does NOT satisfy the step.
 * - 'options' — options have been found but none is chosen yet. Shown amber (in progress).
 * - 'done'    — a pick is made (chosen/booked option, or a generated checklist). Shown green.
 */
export type StepState = 'empty' | 'options' | 'done'

/** The state of every planning step, derived from the real items/options/checklist (not the section counts). */
export function stepStates(trip: Trip, items: Item[], options: TripOption[]): Record<StepKind, StepState> {
  const live = options.filter((o) => o.status !== 'rejected')
  const stateFor = (kind: ItemKind): StepState => {
    const ids = new Set(items.filter((i) => i.kind === kind).map((i) => i.id))
    const mine = live.filter((o) => ids.has(o.itemId))
    if (mine.some((o) => o.selected || o.status === 'booked')) return 'done'
    if (mine.length > 0) return 'options'
    return 'empty'
  }
  return {
    transport: stateFor('transport'),
    stay: stateFor('stay'),
    activity: stateFor('activity'),
    prepare: trip.prepareChecklist.length > 0 ? 'done' : 'empty'
  }
}

/**
 * The first step (travel → stay → activity → prepare) not yet done, for the guided banner.
 * An empty step counts as not-done (so it is guided to, not skipped). Returns null when all are done.
 */
export function nextStep(trip: Trip, items: Item[], options: TripOption[]): StepKind | null {
  const states = stepStates(trip, items, options)
  return STEP_ORDER.find((k) => states[k] !== 'done') ?? null
}

/**
 * A stable signature of the legs the Prepare sections (summary + checklist) are built from:
 * every shortlisted or chosen/booked option, plus the stops. When this changes, a generated
 * section is out of date and the UI prompts a regenerate. Option notes/details are intentionally
 * excluded — only structural changes (which legs, their dates, price, status) flip it.
 */
export function prepareSignature(trip: Trip, items: Item[], options: TripOption[]): string {
  const kindOf = new Map(items.map((i) => [i.id, i.kind]))
  const legs = options
    .filter((o) => o.status === 'shortlist' || o.selected || o.status === 'booked')
    .map((o) => [kindOf.get(o.itemId) ?? '?', o.id, o.status, o.selected ? 1 : 0, o.title, o.startAt ?? '', o.endAt ?? '', o.price ?? ''].join('|'))
    .sort()
  const stops = sortedStops(trip).map((s) => [s.id, s.startDate ?? '', s.endDate ?? ''].join('|'))
  return JSON.stringify({ legs, stops })
}
