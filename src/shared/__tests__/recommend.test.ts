import { describe, it, expect } from 'vitest'
import { recommendLimit, recommendationsFor } from '../recommend'
import { makeOption } from './_factory'

describe('recommendLimit', () => {
  it('shows 1 pick up to 3 options, 2 for 4-6, 3 beyond', () => {
    expect(recommendLimit(1)).toBe(1)
    expect(recommendLimit(3)).toBe(1)
    expect(recommendLimit(4)).toBe(2)
    expect(recommendLimit(6)).toBe(2)
    expect(recommendLimit(7)).toBe(3)
  })
})

describe('recommendationsFor', () => {
  it('ignores a need with a single option', () => {
    const only = makeOption({ itemId: 'i', recommendRank: 1, recommendReason: 'best' })
    expect(recommendationsFor([only]).size).toBe(0)
  })

  it('caps picks to the limit and ranks them in order', () => {
    const item = 'i'
    const opts = [1, 2, 3].map((rank) => makeOption({ itemId: item, recommendRank: rank, recommendReason: `r${rank}`, updatedAt: `2026-11-0${rank}T00:00:00.000Z` }))
    const recs = recommendationsFor(opts)
    // 3 options → limit 1 → only the rank-1 pick is surfaced
    expect(recs.size).toBe(1)
    const top = recs.get(opts[0].id)!
    expect(top.rank).toBe(1)
    expect(top.of).toBe(1)
    expect(top.options).toBe(3)
  })

  it('surfaces two picks when a need has 4+ options', () => {
    const item = 'i'
    const opts = [1, 2, 3, 4].map((rank) => makeOption({ itemId: item, recommendRank: rank, recommendReason: `r${rank}` }))
    const recs = recommendationsFor(opts)
    expect(recs.size).toBe(2)
  })
})
