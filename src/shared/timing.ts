import type { Item, Trip, TripOption } from './types'

/** Minutes to be at the airport before a flight leaves. */
export const CHECK_IN_MIN = { international: 180, domestic: 120 } as const
/** Minutes from landing to leaving the airport: immigration and bags, or just bags on a domestic flight. */
export const CLEARANCE_MIN = { international: 120, domestic: 30 } as const
/** Minutes for the ride between the airport and a town when no better estimate is known. */
export const AIRPORT_RUN_MIN = 60
/** Minutes to leave after a meal or activity before the next move. */
export const MOVE_BUFFER_MIN = 30

const AIRPORT = /airport|station|terminal/i
const TO_AIRPORT_TITLE = /\bto (the )?(airport|station|terminal)\b/i
const FROM_AIRPORT_TITLE = /\b(airport|station|terminal) to\b|\bfrom (the )?(airport|station|terminal)\b/i

export interface TimingIssue {
  id: string
  level: 'warn' | 'info'
  text: string
  ask: string
}

export interface Flight {
  start: number | null
  end: number | null
  international: boolean
}

export const hasTime = (s?: string | null): boolean => !!s && s.length > 10

/** Minutes since epoch on a timezone-free clock, so buffers can be added without DST shifts. */
export function clockMinutes(s: string): number {
  const [day, time = '00:00'] = s.split('T')
  const [y, m, d] = day.split('-').map(Number)
  const [hh, mm] = time.slice(0, 5).split(':').map(Number)
  return Date.UTC(y, m - 1, d, hh || 0, mm || 0) / 60000
}

export function clockString(minutes: number): string {
  const d = new Date(minutes * 60000)
  const p = (n: number): string => String(n).padStart(2, '0')
  return `${d.getUTCFullYear()}-${p(d.getUTCMonth() + 1)}-${p(d.getUTCDate())}T${p(d.getUTCHours())}:${p(d.getUTCMinutes())}`
}

export const pickOf = (options: TripOption[], itemId: string): TripOption | undefined =>
  options.find((o) => o.itemId === itemId && (o.selected || o.status === 'booked'))

const at = (s?: string | null): number | null => (hasTime(s) ? clockMinutes(s!) : null)

/** Which way an airport or station transfer runs, or null when it does not touch one. */
export function airportDirection(item: Pick<Item, 'from' | 'to' | 'title'>): 'to' | 'from' | null {
  const from = item.from ?? ''
  const to = item.to ?? ''
  if (from || to) {
    if (AIRPORT.test(to) && !AIRPORT.test(from)) return 'to'
    if (AIRPORT.test(from) && !AIRPORT.test(to)) return 'from'
    return null
  }
  if (TO_AIRPORT_TITLE.test(item.title)) return 'to'
  if (FROM_AIRPORT_TITLE.test(item.title)) return 'from'
  return null
}

/** A flight counts as international unless its details say otherwise, so the longer buffer is the default. */
export function isInternational(option?: Pick<TripOption, 'details'> | null): boolean {
  const entry = Object.entries(option?.details ?? {}).find(([k]) => k.trim().toLowerCase() === 'international')
  return !entry || !/^(no|false|domestic)/i.test(String(entry[1]).trim())
}

/** Every flight, train or other non-transfer leg with its chosen times, as minutes on the clock. */
export function flightsOf(items: Item[], options: TripOption[]): Flight[] {
  return items
    .filter((i) => i.kind === 'transport' && !i.transfer)
    .map((i) => {
      const pick = pickOf(options, i.id)
      return { start: at(pick?.startAt), end: at(pick?.endAt), international: isInternational(pick) }
    })
}

const dayOf = (item: Item, options: TripOption[]): string | null => item.startDate ?? pickOf(options, item.id)?.startAt?.slice(0, 10) ?? null

/** Dependencies and missing times for transfers, so the plan can ask for what a move waits on. */
export function timingIssues(trip: Pick<Trip, 'stops'>, items: Item[], options: TripOption[]): TimingIssue[] {
  const flights = flightsOf(items, options)
  const hasStart = flights.some((f) => f.start !== null)
  const hasEnd = flights.some((f) => f.end !== null)
  const issues = new Map<string, TimingIssue>()
  const add = (issue: TimingIssue): void => {
    if (!issues.has(issue.id)) issues.set(issue.id, issue)
  }
  for (const t of items) {
    if (t.kind !== 'transport' || !t.transfer || at(pickOf(options, t.id)?.startAt) !== null) continue
    const direction = airportDirection(t)
    if (direction === 'to') {
      if (hasStart)
        add({
          id: `time-${t.id}`,
          level: 'info',
          text: `${t.title} has no leave-by time yet`,
          ask: `Time ${t.title}: leave ${CHECK_IN_MIN.international / 60} hours before an international flight (${CHECK_IN_MIN.domestic / 60} for domestic) plus the travel time.`
        })
      else
        add({
          id: `wait-${t.id}`,
          level: 'warn',
          text: `${t.title} waits for its flight: no flight has a time yet`,
          ask: `Choose the flight that ${t.title} connects to, then time this transfer.`
        })
    } else if (direction === 'from') {
      if (hasEnd)
        add({
          id: `time-${t.id}`,
          level: 'info',
          text: `${t.title} has no time yet`,
          ask: `Time ${t.title} after landing, with ${CLEARANCE_MIN.international / 60} hours for immigration and bags on international arrivals (30-45 minutes domestic).`
        })
      else
        add({
          id: `wait-${t.id}`,
          level: 'warn',
          text: `${t.title} waits for the landing time: no arriving flight has a time yet`,
          ask: `Choose the arriving flight first, then time ${t.title} after immigration and bags.`
        })
    } else if (t.stopId) {
      const stop = (trip.stops ?? []).find((s) => s.id === t.stopId)
      const day = dayOf(t, options)
      if (!stop || !day) continue
      const timedBreakfast = items.some(
        (i) => i.kind === 'activity' && i.stopId === stop.id && /breakfast/i.test(i.title) && dayOf(i, options) === day && at(pickOf(options, i.id)?.startAt) !== null
      )
      if (!timedBreakfast)
        add({
          id: `breakfast-${stop.id}-${day}`,
          level: 'warn',
          text: `Breakfast at ${stop.name} on ${day} is not decided, so the moves after it cannot be timed`,
          ask: `Decide breakfast on ${day} at ${stop.name}: at the hotel or outside, with its time. Then time the moves after it.`
        })
    }
  }
  return [...issues.values()]
}
