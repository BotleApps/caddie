import type { Item, TripOption } from './types'

const DEFAULT_MINUTES = 60

/** Time window for an option with a set start; a missing or bad end defaults to one hour. */
export function windowOf(o: Pick<TripOption, 'startAt' | 'endAt'>): [number, number] | null {
  if (!o.startAt || o.startAt.length <= 10) return null
  const start = Date.parse(o.startAt)
  if (Number.isNaN(start)) return null
  const end = o.endAt && o.endAt.length > 10 ? Date.parse(o.endAt) : NaN
  return [start, Number.isNaN(end) || end <= start ? start + DEFAULT_MINUTES * 60000 : end]
}

/** First chosen or booked activity/transport option that overlaps this one in time, if any. Stays are ignored. */
export function clashFor(option: Pick<TripOption, 'id' | 'itemId' | 'startAt' | 'endAt'>, options: TripOption[], items: Item[]): TripOption | null {
  const win = windowOf(option)
  if (!win) return null
  const stays = new Set(items.filter((i) => i.kind === 'stay').map((i) => i.id))
  // A stay spans check-in to check-out, so it never clashes with activities or other stays.
  if (stays.has(option.itemId)) return null
  for (const o of options) {
    if (o.id === option.id || !(o.selected || o.status === 'booked') || stays.has(o.itemId)) continue
    const w = windowOf(o)
    if (w && w[0] < win[1] && win[0] < w[1]) return o
  }
  return null
}
