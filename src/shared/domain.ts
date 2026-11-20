import type { BudgetPlan, BudgetRange, CriterionKey, Item, ItemKind, OptionStatus, PriceUnit, Trip, TripOption } from './types'

const FIND_PROMPT = /^Find (more )?(stays|transport options|activities) for /

/** True for the "Find options" button prompts, which depend on the budget split being set. */
export const isFindPrompt = (prompt: string): boolean => FIND_PROMPT.test(prompt)

/** What the "Find options" buttons ask the assistant, worded per kind so it stays within that one need. */
export function findPrompt(item: Pick<Item, 'kind' | 'title'>, more = false): string {
  const m = more ? 'more ' : ''
  if (item.kind === 'stay') return `Find ${m}stays for “${item.title}”.`
  if (item.kind === 'transport') return `Find ${m}transport options for “${item.title}”.`
  return `Find ${m}activities for “${item.title}”.`
}

export const KINDS: { key: ItemKind; label: string; plural: string }[] = [
  { key: 'transport', label: 'Transport', plural: 'Transport' },
  { key: 'stay', label: 'Stay', plural: 'Stays' },
  { key: 'activity', label: 'Activity', plural: 'Activities' }
]

export const STATUSES: { key: OptionStatus; label: string; hint: string }[] = [
  { key: 'idea', label: 'Ideas', hint: 'Everything worth a look' },
  { key: 'shortlist', label: 'Shortlist', hint: 'Serious contenders' },
  { key: 'booked', label: 'Booked', hint: 'Confirmed & paid' },
  { key: 'rejected', label: 'Passed', hint: 'Not for this trip' }
]

export const PRICE_UNITS: { key: PriceUnit; label: string }[] = [
  { key: 'total', label: 'Total' },
  { key: 'per_person', label: 'Per person' },
  { key: 'per_night', label: 'Per night' },
  { key: 'per_person_per_night', label: 'Per person / night' }
]

export const CRITERIA: { key: CriterionKey; label: string; auto: boolean; hint: string }[] = [
  { key: 'price', label: 'Price', auto: true, hint: 'Cheapest option scores 10' },
  { key: 'rating', label: 'Rating', auto: true, hint: 'Guest / review rating' },
  { key: 'location', label: 'Location', auto: false, hint: 'Convenience & surroundings' },
  { key: 'comfort', label: 'Comfort', auto: false, hint: 'Quality, amenities, experience' },
  { key: 'flexibility', label: 'Flexibility', auto: false, hint: 'Cancellation, timing, changes' }
]

export const TRIP_TYPES = [
  'Leisure',
  'Family',
  'Romantic',
  'Adventure',
  'Culture',
  'Beach',
  'Luxury',
  'Backpacking',
  'Workation',
  'Business'
]

export const CURRENCIES = ['INR', 'USD', 'EUR', 'GBP', 'AED', 'SGD', 'THB', 'JPY', 'AUD']

export const DEFAULT_WEIGHTS = { price: 3, rating: 3, location: 2, comfort: 2, flexibility: 1 }

export function nightsBetween(start?: string | null, end?: string | null): number | null {
  if (!start || !end) return null
  const a = Date.parse(start.slice(0, 10))
  const b = Date.parse(end.slice(0, 10))
  if (Number.isNaN(a) || Number.isNaN(b)) return null
  return Math.max(0, Math.round((b - a) / 86_400_000))
}

/** Everyone on the trip, for display and "how many people" context. */
export function travellerCount(trip: Trip): number {
  return Math.max(1, (trip.adults || 0) + (trip.children || 0) + (trip.infants || 0) + (trip.seniors || 0))
}

/** People who pay a per-person fare. Infants travel on a lap / free, so they are excluded; children and seniors are counted (child/senior fares are recorded on the option's price). */
export function billableCount(trip: Trip): number {
  return Math.max(1, (trip.adults || 0) + (trip.children || 0) + (trip.seniors || 0))
}

export function optionTotal(o: TripOption, trip: Trip): number | null {
  if (o.price == null) return null
  const people = billableCount(trip)
  const nights = Math.max(1, nightsBetween(o.startAt ?? trip.startDate, o.endAt ?? trip.endDate) ?? 1)
  switch (o.priceUnit) {
    case 'per_person':
      return o.price * people
    case 'per_night':
      return o.price * nights
    case 'per_person_per_night':
      return o.price * people * nights
    default:
      // A total that only covers some travellers (e.g. one fare) is scaled to the whole party.
      return o.pricedFor && o.pricedFor > 0 ? (o.price * people) / o.pricedFor : o.price
  }
}

/** "2 adults · 1 child" or "1 traveller". */
export function partyLabel(trip: Trip): string {
  const parts = [
    trip.adults ? `${trip.adults} adult${trip.adults === 1 ? '' : 's'}` : '',
    trip.children ? `${trip.children} child${trip.children === 1 ? '' : 'ren'}` : '',
    trip.infants ? `${trip.infants} infant${trip.infants === 1 ? '' : 's'}` : '',
    trip.seniors ? `${trip.seniors} senior${trip.seniors === 1 ? '' : 's'}` : ''
  ].filter(Boolean)
  return parts.length ? parts.join(' · ') : '1 traveller'
}

/** How the shown price was reached, e.g. "₹2,400 per person × 3". */
export function priceBasis(o: TripOption, trip: Trip): string {
  if (o.price == null) return ''
  const people = billableCount(trip)
  const nights = Math.max(1, nightsBetween(o.startAt ?? trip.startDate, o.endAt ?? trip.endDate) ?? 1)
  const money = formatMoney(o.price, o.currency)
  switch (o.priceUnit) {
    case 'per_person':
      return `${money} per person × ${people}`
    case 'per_night':
      return `${money} per night × ${nights} night${nights === 1 ? '' : 's'}`
    case 'per_person_per_night':
      return `${money} per person per night × ${people} × ${nights}`
    default:
      if (o.pricedFor && o.pricedFor > 0 && o.pricedFor !== people) return `${money} for ${o.pricedFor} scaled to ${people}`
      return ''
  }
}

export interface ScoreResult {
  criteria: Record<CriterionKey, number | null>
  overall: number | null
}

/** Weighted 0–10 score per option, relative to the other options passed in. */
export function scoreOptions(options: TripOption[], trip: Trip): Map<string, ScoreResult> {
  const totals = new Map(options.map((o) => [o.id, optionTotal(o, trip)]))
  const priced = [...totals.values()].filter((v): v is number => v != null && v > 0)
  const minPrice = priced.length ? Math.min(...priced) : null
  const result = new Map<string, ScoreResult>()

  for (const o of options) {
    const total = totals.get(o.id)
    const criteria: Record<CriterionKey, number | null> = {
      price: total != null && total > 0 && minPrice != null ? (minPrice / total) * 10 : null,
      rating: o.rating != null ? Math.min(10, (o.rating / 5) * 10) : null,
      location: o.scores.location ?? null,
      comfort: o.scores.comfort ?? null,
      flexibility: o.scores.flexibility ?? null
    }
    let sum = 0
    let weight = 0
    for (const c of CRITERIA) {
      const v = criteria[c.key]
      const w = trip.weights?.[c.key] ?? 0
      if (v == null || w <= 0) continue
      sum += v * w
      weight += w
    }
    result.set(o.id, { criteria, overall: weight ? sum / weight : null })
  }
  return result
}

export function formatMoney(amount: number | null | undefined, currency = 'INR'): string {
  if (amount == null || Number.isNaN(amount)) return '—'
  try {
    return new Intl.NumberFormat(currency === 'INR' ? 'en-IN' : 'en-US', {
      style: 'currency',
      currency,
      maximumFractionDigits: 0
    }).format(amount)
  } catch {
    return `${currency} ${Math.round(amount).toLocaleString()}`
  }
}

export function formatDateRange(start?: string | null, end?: string | null): string {
  const fmt = (s: string, withYear: boolean): string =>
    new Date(s.length <= 10 ? `${s}T00:00:00` : s).toLocaleDateString('en-GB', {
      day: 'numeric',
      month: 'short',
      ...(withYear ? { year: 'numeric' } : {})
    })
  if (start && end) return `${fmt(start, false)} – ${fmt(end, true)}`
  if (start) return `From ${fmt(start, true)}`
  return 'Dates flexible'
}

/** Short money for ranges, e.g. ₹1.2L or $4.5K. */
export function formatCompact(amount: number, currency = 'INR'): string {
  try {
    return new Intl.NumberFormat(currency === 'INR' ? 'en-IN' : 'en-US', {
      style: 'currency',
      currency,
      notation: 'compact',
      minimumFractionDigits: 0,
      maximumFractionDigits: 1
    }).format(amount)
  } catch {
    return formatMoney(amount, currency)
  }
}

export const formatRange = (range: BudgetRange, currency = 'INR'): string =>
  `${formatCompact(range.min, currency)} – ${formatCompact(range.max, currency)}`

const BUDGET_SHARES: Record<ItemKind, number> = { transport: 0.3, stay: 0.5, activity: 0.2 }

/** A starting split: each part gets its usual share, as a range of about ±20%. */
export function defaultBudgetPlan(budget: number): BudgetPlan {
  const step = budget >= 100_000 ? 5_000 : budget >= 10_000 ? 1_000 : 100
  const snap = (n: number): number => Math.max(step, Math.round(n / step) * step)
  const make = (share: number): BudgetRange => ({ min: snap(budget * share * 0.8), max: snap(budget * share * 1.2) })
  return { transport: make(BUDGET_SHARES.transport), stay: make(BUDGET_SHARES.stay), activity: make(BUDGET_SHARES.activity) }
}

/** Where spending sits against a range: under it, inside it, or past the top. */
export function rangeState(spent: number, range: BudgetRange): 'under' | 'within' | 'over' {
  return spent > range.max ? 'over' : spent < range.min ? 'under' : 'within'
}
