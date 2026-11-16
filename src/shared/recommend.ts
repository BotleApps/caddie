import type { TripOption } from './types'

export interface Recommendation {
  /** 1 = top pick. */
  rank: number
  /** How many picks this need shows. */
  of: number
  /** How many options the need has. */
  options: number
  reason: string
}

/** One pick for up to 3 options, two for 4-6, three beyond that. */
export const recommendLimit = (optionCount: number): number => (optionCount <= 3 ? 1 : optionCount <= 6 ? 2 : 3)

/** The assistant's picks, capped by how many options each need has; passed options do not count. */
export function recommendationsFor(options: TripOption[]): Map<string, Recommendation> {
  const byItem = new Map<string, TripOption[]>()
  for (const o of options) if (o.status !== 'rejected') byItem.set(o.itemId, [...(byItem.get(o.itemId) ?? []), o])

  const out = new Map<string, Recommendation>()
  for (const group of byItem.values()) {
    if (group.length < 2) continue
    const of = recommendLimit(group.length)
    group
      .filter((o) => (o.recommendRank ?? 0) >= 1)
      .sort((a, b) => a.recommendRank! - b.recommendRank! || a.updatedAt.localeCompare(b.updatedAt))
      .slice(0, of)
      .forEach((o, i) => out.set(o.id, { rank: i + 1, of, options: group.length, reason: o.recommendReason }))
  }
  return out
}
