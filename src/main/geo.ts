import * as repo from './db'

// Nominatim usage policy: identify the app and stay at <= 1 request/second.
const UA = 'Wayfinder/0.1 (local-first vacation planner)'
let queue: Promise<unknown> = Promise.resolve()
let lastCall = 0

export function lookup(query: string): Promise<{ lat: number; lng: number } | null> {
  const q = query.trim().toLowerCase()
  if (!q) return Promise.resolve(null)
  const cached = repo.getGeocache(q)
  if (cached) return Promise.resolve(cached.lat != null && cached.lng != null ? { lat: cached.lat, lng: cached.lng } : null)

  const run = async (): Promise<{ lat: number; lng: number } | null> => {
    const wait = lastCall + 1100 - Date.now()
    if (wait > 0) await new Promise((r) => setTimeout(r, wait))
    lastCall = Date.now()
    const res = await fetch(`https://nominatim.openstreetmap.org/search?format=json&limit=1&q=${encodeURIComponent(query)}`, {
      headers: { 'User-Agent': UA, 'Accept-Language': 'en' },
      signal: AbortSignal.timeout(10_000)
    })
    if (!res.ok) throw new Error(`Geocoding failed (${res.status})`)
    const [hit] = (await res.json()) as { lat: string; lon: string }[]
    const result = hit ? { lat: Number(hit.lat), lng: Number(hit.lon) } : null
    repo.putGeocache(q, result?.lat ?? null, result?.lng ?? null)
    return result
  }
  const next = queue.then(run, run)
  queue = next.catch(() => undefined)
  return next
}

/** Geocodes options lacking coordinates; returns how many were located. */
export async function locateOptions(optionIds: string[]): Promise<number> {
  let found = 0
  for (const id of optionIds) {
    const o = repo.getOption(id)
    if (!o || (o.lat != null && o.lng != null)) continue
    const trip = repo.getTrip(o.tripId)
    const place = trip?.destinations[0] ?? ''
    const candidates = [o.location && `${o.location}, ${place}`, `${o.title}, ${place}`, o.location].filter(Boolean) as string[]
    for (const q of candidates) {
      const hit = await lookup(q).catch(() => null)
      if (hit) {
        repo.updateOption(id, { lat: hit.lat, lng: hit.lng })
        found++
        break
      }
    }
  }
  return found
}
