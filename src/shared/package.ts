import { nightsBetween, optionTotal } from './domain'
import { chosenOption, classifyTransport, sortedStops, stopNights } from './route'
import type { Item, ItemKind, Stop, Trip, TripOption } from './types'

export type LineStatus = 'booked' | 'chosen' | 'shortlisted' | 'open' | 'missing'

/** A leg, stay or activity the package should contain, even when nothing exists for it yet. */
export interface MissingSlot {
  label: string
  from?: string
  to?: string
  date?: string | null
  /** The stop a missing stay belongs to. */
  stopId?: string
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

const RETURN_WORDS = /\b(return|back|home)\b/i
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

export function sortItemsChrono(items: Item[], options: TripOption[], trip: Pick<Trip, 'stops' | 'startDate' | 'endDate'>): Item[] {
  return items
    .map((item) => ({ item, key: itemDate(item, options, trip) }))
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
